/**
 * single-session.e2e-spec.ts
 * ─────────────────────────────────────────────────────────────
 * Pruebas E2E (Supertest) del control de sesión única por usuario
 * en Sprint 4 — Bloque 2.
 * ─────────────────────────────────────────────────────────────
 */
process.env.NODE_ENV = 'test';

import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AuthController } from '../../src/auth/auth.controller';
import { AuthService } from '../../src/auth/auth.service';
import { SupabaseTokenGuard } from '../../src/auth/supabase-token.guard';
import {
  SESSION_REQUIRED_CODE,
  SESSION_REVOKED_CODE,
} from '../../src/auth/jwt-auth.guard';
import {
  TEST_USERS,
  TestController,
  authTestProviders,
  createPrismaMock,
} from '../helpers/app-test.module';
import { generateSupabaseToken } from '../helpers/jwt-test.helper';

const SYNC = '/api/v1/auth/sync';
const ME = '/api/v1/auth/me';
const LOGOUT = '/api/v1/auth/logout';
const ADMIN_ROUTE = '/api/v1/test/admin';
const RESCUER_ROUTE = '/api/v1/test/rescuer';

const SESSION_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SESSION_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

describe('Control de sesión única por usuario (E2E — Sprint 4 Bloque 2)', () => {
  let app: INestApplication;
  let prisma: ReturnType<typeof createPrismaMock>;
  const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });

  beforeEach(async () => {
    prisma = createPrismaMock(
      Object.values(TEST_USERS).map((u) => ({
        ...u,
        activeSessionId: null,
      })),
    );
    const moduleRef = await Test.createTestingModule({
      controllers: [AuthController, TestController],
      providers: [
        ...authTestProviders(prisma),
        SupabaseTokenGuard,
        AuthService,
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('SS-01: una sesión válida puede reclamar la sesión de un usuario y se rechaza sessionId inyectado en el body', async () => {
    const tokenA = generateSupabaseToken(TEST_USERS.usuario.supabaseUid, {
      claims: { session_id: SESSION_A },
    });

    await request(app.getHttpServer())
      .post(SYNC)
      .set(bearer(tokenA))
      .send({
        authEvent: 'SIGNED_IN',
        deviceLabel: 'Chrome 131 · Windows',
        sessionId: SESSION_B,
      })
      .expect(400);

    const syncRes = await request(app.getHttpServer())
      .post(SYNC)
      .set(bearer(tokenA))
      .send({
        authEvent: 'SIGNED_IN',
        deviceLabel: 'Chrome 131 · Windows',
      })
      .expect(200);

    expect(syncRes.body).toMatchObject({
      created: false,
      sessionClaimed: true,
      user: { id: TEST_USERS.usuario.id, role: 'USUARIO' },
    });
    expect(prisma.users[0].activeSessionId).toBe(SESSION_A);
    expect(prisma.users[0].activeDeviceLabel).toBe('Chrome 131 · Windows');

    await request(app.getHttpServer()).get(ME).set(bearer(tokenA)).expect(200);
  });

  it('SS-02/03/04: segunda sesión invalida la primera con 401 SESSION_REVOKED y la nueva sigue funcionando', async () => {
    const tokenA = generateSupabaseToken(TEST_USERS.usuario.supabaseUid, {
      claims: { session_id: SESSION_A },
    });
    const tokenB = generateSupabaseToken(TEST_USERS.usuario.supabaseUid, {
      claims: { session_id: SESSION_B },
    });

    await request(app.getHttpServer())
      .post(SYNC)
      .set(bearer(tokenA))
      .send({ authEvent: 'SIGNED_IN' })
      .expect(200);

    await request(app.getHttpServer())
      .post(SYNC)
      .set(bearer(tokenB))
      .send({ authEvent: 'SIGNED_IN', deviceLabel: 'Android Chrome' })
      .expect(200);

    const oldRes = await request(app.getHttpServer())
      .get(ME)
      .set(bearer(tokenA))
      .expect(401);
    expect(oldRes.body).toMatchObject({
      statusCode: 401,
      code: SESSION_REVOKED_CODE,
    });

    await request(app.getHttpServer()).get(ME).set(bearer(tokenB)).expect(200);
  });

  it('SS-05: TOKEN_REFRESHED e INITIAL_SESSION de la sesión anterior no recuperan el control', async () => {
    const tokenA = generateSupabaseToken(TEST_USERS.usuario.supabaseUid, {
      claims: { session_id: SESSION_A },
    });
    const tokenB = generateSupabaseToken(TEST_USERS.usuario.supabaseUid, {
      claims: { session_id: SESSION_B },
    });

    await request(app.getHttpServer())
      .post(SYNC)
      .set(bearer(tokenA))
      .send({ authEvent: 'SIGNED_IN' })
      .expect(200);

    await request(app.getHttpServer())
      .post(SYNC)
      .set(bearer(tokenB))
      .send({ authEvent: 'SIGNED_IN' })
      .expect(200);

    const refreshRes = await request(app.getHttpServer())
      .post(SYNC)
      .set(bearer(tokenA))
      .send({ authEvent: 'TOKEN_REFRESHED', claimSession: true })
      .expect(401);
    expect(refreshRes.body.code).toBe(SESSION_REVOKED_CODE);

    const reloadRes = await request(app.getHttpServer())
      .post(SYNC)
      .set(bearer(tokenA))
      .send({ authEvent: 'INITIAL_SESSION', claimSession: true })
      .expect(401);
    expect(reloadRes.body.code).toBe(SESSION_REVOKED_CODE);

    await request(app.getHttpServer()).get(ME).set(bearer(tokenB)).expect(200);
  });

  it('SS-06: logout de la sesión actual libera el control correctamente', async () => {
    const tokenA = generateSupabaseToken(TEST_USERS.usuario.supabaseUid, {
      claims: { session_id: SESSION_A },
    });

    await request(app.getHttpServer())
      .post(SYNC)
      .set(bearer(tokenA))
      .send({ authEvent: 'SIGNED_IN' })
      .expect(200);

    const logoutRes = await request(app.getHttpServer())
      .post(LOGOUT)
      .set(bearer(tokenA))
      .expect(200);
    expect(logoutRes.body).toEqual({ loggedOut: true, released: true });

    const meRes = await request(app.getHttpServer())
      .get(ME)
      .set(bearer(tokenA))
      .expect(401);
    expect(meRes.body.code).toBe(SESSION_REVOKED_CODE);
  });

  it('SS-07: logout de una sesión vieja no elimina la sesión nueva', async () => {
    const tokenA = generateSupabaseToken(TEST_USERS.usuario.supabaseUid, {
      claims: { session_id: SESSION_A },
    });
    const tokenB = generateSupabaseToken(TEST_USERS.usuario.supabaseUid, {
      claims: { session_id: SESSION_B },
    });

    await request(app.getHttpServer())
      .post(SYNC)
      .set(bearer(tokenA))
      .send({ authEvent: 'SIGNED_IN' })
      .expect(200);
    await request(app.getHttpServer())
      .post(SYNC)
      .set(bearer(tokenB))
      .send({ authEvent: 'SIGNED_IN' })
      .expect(200);

    const logoutOld = await request(app.getHttpServer())
      .post(LOGOUT)
      .set(bearer(tokenA))
      .expect(200);
    expect(logoutOld.body).toEqual({ loggedOut: true, released: false });

    await request(app.getHttpServer()).get(ME).set(bearer(tokenB)).expect(200);
  });

  it('SS-08: usuario desactivado no puede reclamar sesión → 403', async () => {
    const tokenInactive = generateSupabaseToken(
      TEST_USERS.inactivo.supabaseUid,
      { claims: { session_id: SESSION_A } },
    );

    await request(app.getHttpServer())
      .post(SYNC)
      .set(bearer(tokenInactive))
      .send({ authEvent: 'SIGNED_IN', claimSession: true })
      .expect(403);

    const inactiveRow = prisma.users.find(
      (u) => u.id === TEST_USERS.inactivo.id,
    );
    expect(inactiveRow?.activeSessionId).toBeNull();
  });

  it('SS-09: usuarios sin sesión válida no acceden a endpoints protegidos → 401', async () => {
    const noSessionToken = generateSupabaseToken(
      TEST_USERS.usuario.supabaseUid,
      { claims: { session_id: undefined } },
    );
    const res1 = await request(app.getHttpServer())
      .get(ME)
      .set(bearer(noSessionToken))
      .expect(401);
    expect(res1.body.code).toBe(SESSION_REQUIRED_CODE);

    const unclaimedToken = generateSupabaseToken(
      TEST_USERS.usuario.supabaseUid,
      { claims: { session_id: SESSION_A } },
    );
    const res2 = await request(app.getHttpServer())
      .get(ME)
      .set(bearer(unclaimedToken))
      .expect(401);
    expect(res2.body.code).toBe(SESSION_REVOKED_CODE);
  });

  it('SS-10: roles y autorizaciones actuales siguen funcionando', async () => {
    const tokenUser = generateSupabaseToken(TEST_USERS.usuario.supabaseUid, {
      claims: { session_id: SESSION_A },
    });
    const tokenAdmin = generateSupabaseToken(
      TEST_USERS.administrador.supabaseUid,
      { claims: { session_id: SESSION_B } },
    );

    await request(app.getHttpServer())
      .post(SYNC)
      .set(bearer(tokenUser))
      .send({ authEvent: 'SIGNED_IN' })
      .expect(200);
    await request(app.getHttpServer())
      .post(SYNC)
      .set(bearer(tokenAdmin))
      .send({ authEvent: 'SIGNED_IN' })
      .expect(200);

    await request(app.getHttpServer())
      .get(ADMIN_ROUTE)
      .set(bearer(tokenUser))
      .expect(403);
    await request(app.getHttpServer())
      .get(RESCUER_ROUTE)
      .set(bearer(tokenUser))
      .expect(403);
    await request(app.getHttpServer())
      .get(ADMIN_ROUTE)
      .set(bearer(tokenAdmin))
      .expect(200);
  });
});
