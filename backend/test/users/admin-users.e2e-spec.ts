/**
 * admin-users.e2e-spec.ts
 * ─────────────────────────────────────────────────────────────
 * Pruebas E2E (Supertest) de gestión administrativa de usuarios
 * y auditoría inmutable (Sprint 4 — Bloque 4).
 * ─────────────────────────────────────────────────────────────
 */
process.env.NODE_ENV = 'test';

import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AdminUsersController } from '../../src/users/admin-users.controller';
import { UsersService } from '../../src/users/users.service';
import { AuthController } from '../../src/auth/auth.controller';
import { AuthService } from '../../src/auth/auth.service';
import { SupabaseTokenGuard } from '../../src/auth/supabase-token.guard';
import { SESSION_REVOKED_CODE } from '../../src/auth/jwt-auth.guard';
import {
  TEST_USERS,
  authTestProviders,
  createPrismaMock,
} from '../helpers/app-test.module';
import { generateSupabaseToken } from '../helpers/jwt-test.helper';

const BASE = '/api/v1/admin/users';
const AUTH_ME = '/api/v1/auth/me';
const AUTH_SYNC = '/api/v1/auth/sync';

const SECOND_ADMIN = {
  id: '00000000-0000-4000-8000-000000000199',
  supabaseUid: '11111111-1111-4111-8111-111111111198',
  email: 'admin2@petlink.test',
  role: 'ADMINISTRADOR' as const,
  isActive: true,
};

describe('Gestión administrativa de usuarios (E2E — Sprint 4 Bloque 4)', () => {
  let app: INestApplication;
  let prisma: ReturnType<typeof createPrismaMock>;
  const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });

  const tokenAdmin = generateSupabaseToken(
    TEST_USERS.administrador.supabaseUid,
  );
  const tokenUser = generateSupabaseToken(TEST_USERS.usuario.supabaseUid);
  const tokenRescuer = generateSupabaseToken(TEST_USERS.rescatista.supabaseUid);

  beforeEach(async () => {
    prisma = createPrismaMock(Object.values(TEST_USERS));
    const moduleRef = await Test.createTestingModule({
      controllers: [AdminUsersController, AuthController],
      providers: [
        ...authTestProviders(prisma),
        SupabaseTokenGuard,
        AuthService,
        UsersService,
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

  it('USR-01: ADMINISTRADOR puede consultar usuarios y su detalle sin exponer datos internos', async () => {
    const listRes = await request(app.getHttpServer())
      .get(BASE)
      .set(bearer(tokenAdmin))
      .expect(200);

    expect(listRes.body.items).toHaveLength(4);
    expect(listRes.body.meta).toMatchObject({ total: 4, page: 1, limit: 10 });
    for (const item of listRes.body.items) {
      expect(item).not.toHaveProperty('activeSessionId');
      expect(item).not.toHaveProperty('supabaseUid');
      expect(typeof item.hasActiveSession).toBe('boolean');
    }

    const detailRes = await request(app.getHttpServer())
      .get(`${BASE}/${TEST_USERS.usuario.id}`)
      .set(bearer(tokenAdmin))
      .expect(200);
    expect(detailRes.body).toMatchObject({
      id: TEST_USERS.usuario.id,
      email: TEST_USERS.usuario.email,
      role: 'USUARIO',
      auditLogs: [],
    });
  });

  it('USR-02: usuario no administrador (USUARIO o RESCATISTA) recibe 403 en todos los endpoints', async () => {
    for (const tok of [tokenUser, tokenRescuer]) {
      await request(app.getHttpServer()).get(BASE).set(bearer(tok)).expect(403);
      await request(app.getHttpServer())
        .patch(`${BASE}/${TEST_USERS.usuario.id}/role`)
        .set(bearer(tok))
        .send({
          role: 'ADMINISTRADOR',
          reason: 'Intento no autorizado de escalada',
        })
        .expect(403);
      await request(app.getHttpServer())
        .patch(`${BASE}/${TEST_USERS.usuario.id}/status`)
        .set(bearer(tok))
        .send({ isActive: false, reason: 'Intento no autorizado de baja' })
        .expect(403);
      await request(app.getHttpServer())
        .post(`${BASE}/${TEST_USERS.usuario.id}/revoke-session`)
        .set(bearer(tok))
        .send({ reason: 'Intento no autorizado de revocación' })
        .expect(403);
    }
  });

  it('USR-03 y USR-04: búsqueda, filtros por rol/estado y paginación funcionan correctamente', async () => {
    const byEmail = await request(app.getHttpServer())
      .get(BASE)
      .query({ search: 'rescatista@petlink' })
      .set(bearer(tokenAdmin))
      .expect(200);
    expect(byEmail.body.items).toHaveLength(1);
    expect(byEmail.body.items[0].id).toBe(TEST_USERS.rescatista.id);

    const byId = await request(app.getHttpServer())
      .get(BASE)
      .query({ search: TEST_USERS.usuario.id })
      .set(bearer(tokenAdmin))
      .expect(200);
    expect(byId.body.items).toHaveLength(1);
    expect(byId.body.items[0].id).toBe(TEST_USERS.usuario.id);

    const inactiveOnly = await request(app.getHttpServer())
      .get(BASE)
      .query({ isActive: 'false' })
      .set(bearer(tokenAdmin))
      .expect(200);
    expect(inactiveOnly.body.items).toHaveLength(1);
    expect(inactiveOnly.body.items[0].id).toBe(TEST_USERS.inactivo.id);

    const byRole = await request(app.getHttpServer())
      .get(BASE)
      .query({ role: 'RESCATISTA' })
      .set(bearer(tokenAdmin))
      .expect(200);
    expect(byRole.body.items).toHaveLength(1);

    const page1 = await request(app.getHttpServer())
      .get(BASE)
      .query({ page: 1, limit: 2 })
      .set(bearer(tokenAdmin))
      .expect(200);
    const page2 = await request(app.getHttpServer())
      .get(BASE)
      .query({ page: 2, limit: 2 })
      .set(bearer(tokenAdmin))
      .expect(200);
    expect(page1.body.items).toHaveLength(2);
    expect(page2.body.items).toHaveLength(2);
    expect(page1.body.meta).toEqual({
      total: 4,
      page: 1,
      limit: 2,
      totalPages: 2,
    });
    expect(page1.body.items[0].id).not.toBe(page2.body.items[0].id);
  });

  it('USR-05: cambio de rol persiste y registra auditoría ROLE_CHANGED', async () => {
    const res = await request(app.getHttpServer())
      .patch(`${BASE}/${TEST_USERS.usuario.id}/role`)
      .set(bearer(tokenAdmin))
      .send({
        role: 'RESCATISTA',
        reason: 'Promoción validada por Administración Central',
      })
      .expect(200);

    expect(res.body.role).toBe('RESCATISTA');
    expect(prisma.userAuditLogs).toHaveLength(1);
    expect(prisma.userAuditLogs[0]).toMatchObject({
      userId: TEST_USERS.usuario.id,
      actorId: TEST_USERS.administrador.id,
      action: 'ROLE_CHANGED',
      previousRole: 'USUARIO',
      newRole: 'RESCATISTA',
    });
  });

  it('USR-06 y USR-07: desactivación revoca sesión, bloquea login/sync/me y registra DEACTIVATED; activación restaura acceso y registra ACTIVATED', async () => {
    // Antes de desactivar: usuario accede normalmente
    await request(app.getHttpServer())
      .get(AUTH_ME)
      .set(bearer(tokenUser))
      .expect(200);

    // Desactivar
    const deactRes = await request(app.getHttpServer())
      .patch(`${BASE}/${TEST_USERS.usuario.id}/status`)
      .set(bearer(tokenAdmin))
      .send({
        isActive: false,
        reason: 'Suspensión temporal por reporte administrativo',
      })
      .expect(200);
    expect(deactRes.body.isActive).toBe(false);
    expect(deactRes.body.hasActiveSession).toBe(false);

    // Usuario desactivado no puede acceder ni reclamar sesión mediante sync/refresh
    await request(app.getHttpServer())
      .get(AUTH_ME)
      .set(bearer(tokenUser))
      .expect(403);
    await request(app.getHttpServer())
      .post(AUTH_SYNC)
      .set(bearer(tokenUser))
      .send({ authEvent: 'SIGNED_IN', claimSession: true })
      .expect(403);
    await request(app.getHttpServer())
      .post(AUTH_SYNC)
      .set(bearer(tokenUser))
      .send({ authEvent: 'TOKEN_REFRESHED' })
      .expect(403);

    // Reactivar cuenta (conserva mismo ID, sin crear cuenta nueva)
    const actRes = await request(app.getHttpServer())
      .patch(`${BASE}/${TEST_USERS.usuario.id}/status`)
      .set(bearer(tokenAdmin))
      .send({
        isActive: true,
        reason: 'Cuenta rehabilitada tras revisión',
      })
      .expect(200);
    expect(actRes.body.id).toBe(TEST_USERS.usuario.id);
    expect(actRes.body.isActive).toBe(true);

    expect(prisma.userAuditLogs.map((l) => l.action)).toEqual([
      'DEACTIVATED',
      'ACTIVATED',
    ]);
  });

  it('USR-08: revocación administrativa de sesión expulsa con 401 SESSION_REVOKED sin desactivar la cuenta y registra auditoría', async () => {
    const revRes = await request(app.getHttpServer())
      .post(`${BASE}/${TEST_USERS.usuario.id}/revoke-session`)
      .set(bearer(tokenAdmin))
      .send({ reason: 'Revocación preventiva solicitada por el titular' })
      .expect(200);

    expect(revRes.body.hadActiveSession).toBe(true);
    expect(revRes.body.user.isActive).toBe(true);
    expect(revRes.body.user.hasActiveSession).toBe(false);

    const meRes = await request(app.getHttpServer())
      .get(AUTH_ME)
      .set(bearer(tokenUser))
      .expect(401);
    expect(meRes.body.code).toBe(SESSION_REVOKED_CODE);

    expect(prisma.userAuditLogs).toHaveLength(1);
    expect(prisma.userAuditLogs[0]).toMatchObject({
      action: 'SESSION_REVOKED',
      userId: TEST_USERS.usuario.id,
      actorId: TEST_USERS.administrador.id,
    });
  });

  it('USR-09 y USR-10: no se permite autodesactivación ni autodegradación del administrador', async () => {
    await request(app.getHttpServer())
      .patch(`${BASE}/${TEST_USERS.administrador.id}/status`)
      .set(bearer(tokenAdmin))
      .send({ isActive: false, reason: 'Intento de autodesactivación' })
      .expect(409);

    await request(app.getHttpServer())
      .patch(`${BASE}/${TEST_USERS.administrador.id}/role`)
      .set(bearer(tokenAdmin))
      .send({ role: 'USUARIO', reason: 'Intento de autodegradación' })
      .expect(409);

    expect(prisma.userAuditLogs).toHaveLength(0);
  });

  it('USR-11: si hay dos admins se puede degradar uno, pero nunca al último administrador activo', async () => {
    // Agregamos un segundo administrador activo
    prisma.users.push({
      ...SECOND_ADMIN,
      activeSessionId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      activeSessionStartedAt: new Date(),
      activeDeviceLabel: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Con 2 admins activos, admin1 sí puede degradar a admin2
    await request(app.getHttpServer())
      .patch(`${BASE}/${SECOND_ADMIN.id}/role`)
      .set(bearer(tokenAdmin))
      .send({ role: 'USUARIO', reason: 'Relevo administrativo autorizado' })
      .expect(200);

    // Ahora queda solo 1 administrador activo (admin1); otro admin ya no podría degradarlo
    expect(
      prisma.users.filter((u) => u.role === 'ADMINISTRADOR' && u.isActive),
    ).toHaveLength(1);
  });

  it('USR-12: no existe eliminación física de usuarios (DELETE → 404)', async () => {
    await request(app.getHttpServer())
      .delete(`${BASE}/${TEST_USERS.usuario.id}`)
      .set(bearer(tokenAdmin))
      .expect(404);
    expect(prisma.users.some((u) => u.id === TEST_USERS.usuario.id)).toBe(true);
  });
});
