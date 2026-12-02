/**
 * register-sync.e2e-spec.ts
 * Alta de usuarios: Supabase Auth → public.users mediante POST /api/v1/auth/sync.
 * Antes no existía ningún alta, por lo que toda cuenta nueva recibía 403
 * "Usuario no registrado en PETLINK" en los endpoints protegidos.
 */
process.env.NODE_ENV = 'test';

import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AuthController } from '../../src/auth/auth.controller';
import { AuthService } from '../../src/auth/auth.service';
import { SupabaseTokenGuard } from '../../src/auth/supabase-token.guard';
import {
  TEST_USERS,
  authTestProviders,
  createPrismaMock,
} from '../helpers/app-test.module';
import {
  generateDemoToken,
  generateExpiredToken,
  generateSupabaseToken,
  generateWrongSignatureToken,
} from '../helpers/jwt-test.helper';

const SYNC = '/api/v1/auth/sync';
const ME = '/api/v1/auth/me';
const NEW_UID = '22222222-2222-4222-8222-222222222201';

describe('Registro: POST /api/v1/auth/sync', () => {
  let app: INestApplication;
  let prisma: ReturnType<typeof createPrismaMock>;
  const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });
  const tokenFor = (sub: string, claims: Record<string, unknown> = {}) =>
    generateSupabaseToken(sub, { claims });

  beforeEach(async () => {
    prisma = createPrismaMock();
    const moduleRef = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        ...authTestProviders(prisma),
        SupabaseTokenGuard,
        AuthService,
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    // Igual que main.ts (createGlobalValidationPipe)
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

  it('REG-01: cuenta nueva → se crea con rol USUARIO y luego accede a endpoints protegidos', async () => {
    const token = tokenFor(NEW_UID, {
      email: 'Nueva@Petlink.Test',
      user_metadata: { nombre: 'Ana María López', telefono: '4431234567' },
    });

    // Antes del alta: 403 (el problema reportado)
    await request(app.getHttpServer()).get(ME).set(bearer(token)).expect(403);

    const res = await request(app.getHttpServer())
      .post(SYNC)
      .set(bearer(token))
      .send({})
      .expect(200);
    expect(res.body).toMatchObject({
      created: true,
      user: {
        supabaseUid: NEW_UID,
        email: 'nueva@petlink.test',
        role: 'USUARIO',
        isActive: true,
      },
    });
    expect(prisma.profiles[0]).toMatchObject({
      firstName: 'Ana',
      lastName: 'María López',
      phone: '4431234567',
    });

    // Después del alta: 200
    const me = await request(app.getHttpServer())
      .get(ME)
      .set(bearer(token))
      .expect(200);
    expect(me.body.user).toMatchObject({ sub: NEW_UID, role: 'USUARIO' });
  });

  it('REG-02: idempotente — repetir el alta no duplica ni falla', async () => {
    const token = tokenFor(NEW_UID);
    await request(app.getHttpServer())
      .post(SYNC)
      .set(bearer(token))
      .expect(200);
    const res = await request(app.getHttpServer())
      .post(SYNC)
      .set(bearer(token))
      .expect(200);
    expect(res.body.created).toBe(false);
    expect(prisma.user.create).toHaveBeenCalledTimes(1);
  });

  it('REG-03: el cliente no puede asignarse rol privilegiado (body rechazado con 400 y metadata ignorada)', async () => {
    const token = tokenFor(NEW_UID, {
      user_metadata: { rol: 'ADMINISTRADOR', rol_solicitado: 'RESCATISTA' },
      app_role: 'ADMINISTRADOR',
    });
    await request(app.getHttpServer())
      .post(SYNC)
      .set(bearer(token))
      .send({ role: 'ADMINISTRADOR', isActive: true, firstName: 'Eve' })
      .expect(400);
    expect(prisma.user.create).not.toHaveBeenCalled();

    const res = await request(app.getHttpServer())
      .post(SYNC)
      .set(bearer(token))
      .send({ firstName: 'Eve' })
      .expect(200);
    expect(res.body.user.role).toBe('USUARIO');
    const createArgs = prisma.user.create.mock.calls[0][0];
    expect(createArgs.data).not.toHaveProperty('role');
    expect(createArgs.data).not.toHaveProperty('isActive');
  });

  it('REG-04: usuario existente conserva su rol (no se sobrescribe)', async () => {
    const res = await request(app.getHttpServer())
      .post(SYNC)
      .set(bearer(tokenFor(TEST_USERS.administrador.supabaseUid)))
      .send({ firstName: 'Otro' })
      .expect(200);
    expect(res.body).toMatchObject({
      created: false,
      user: { role: 'ADMINISTRADOR' },
    });
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('REG-05: usuario inactivo → 403', async () => {
    await request(app.getHttpServer())
      .post(SYNC)
      .set(bearer(tokenFor(TEST_USERS.inactivo.supabaseUid)))
      .expect(403);
  });

  it('REG-06: correo ya usado por otra cuenta → 409', async () => {
    await request(app.getHttpServer())
      .post(SYNC)
      .set(bearer(tokenFor(NEW_UID, { email: TEST_USERS.usuario.email })))
      .expect(409);
  });

  it('REG-07: sesión anónima → 403', async () => {
    await request(app.getHttpServer())
      .post(SYNC)
      .set(bearer(tokenFor(NEW_UID, { is_anonymous: true })))
      .expect(403);
  });

  it('REG-08: token sin email → 400', async () => {
    await request(app.getHttpServer())
      .post(SYNC)
      .set(bearer(tokenFor(NEW_UID, { email: undefined })))
      .expect(400);
  });

  it.each([
    ['sin token', undefined],
    ['token demo', generateDemoToken()],
    ['expirado', generateExpiredToken(NEW_UID)],
    ['firma ajena', generateWrongSignatureToken(NEW_UID)],
  ])('REG-09: %s → 401 y no crea nada', async (_l, token) => {
    const req = request(app.getHttpServer()).post(SYNC);
    if (token) req.set(bearer(token));
    await req.expect(401);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('REG-10: campos demasiado largos → 400', async () => {
    await request(app.getHttpServer())
      .post(SYNC)
      .set(bearer(tokenFor(NEW_UID)))
      .send({ phone: '1'.repeat(21) })
      .expect(400);
  });

  it('REG-11: error de PostgreSQL → 503', async () => {
    prisma.user.create.mockRejectedValueOnce(new Error('connection lost'));
    await request(app.getHttpServer())
      .post(SYNC)
      .set(bearer(tokenFor(NEW_UID)))
      .expect(503);
  });
});
