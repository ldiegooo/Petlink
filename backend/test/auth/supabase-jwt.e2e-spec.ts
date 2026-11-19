/**
 * supabase-jwt.e2e-spec.ts
 * ─────────────────────────────────────────────────────────────
 * Autenticación Supabase (ES256/JWKS) + autorización por rol en PostgreSQL,
 * ejercitando los guards REALES de src/auth vía HTTP (Supertest).
 *
 *   SB-01  JWT válido de Supabase → 200 (identidad y rol desde BD)
 *   SB-02  JWT expirado → 401
 *   SB-03  Firma alterada (payload modificado) → 401
 *   SB-04  JWT malformado → 401
 *   SB-05  Token demo del frontend → 401
 *   SB-06  Usuario inactivo → 403
 *   SB-07  Usuario sin permisos → 403 (aunque el token "declare" ADMINISTRADOR)
 *   SB-08  Usuario autorizado → 200
 *   SB-09  Sin configuración (SUPABASE_URL ausente o marcador) → 503, nunca 200
 *   + ataques de algoritmo (HS256, none), issuer/audiencia ajenos, usuario no registrado
 * ─────────────────────────────────────────────────────────────
 */

process.env.NODE_ENV = 'test';

import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AuthController } from '../../src/auth/auth.controller';
import { AuthService } from '../../src/auth/auth.service';
import { SupabaseTokenGuard } from '../../src/auth/supabase-token.guard';
import {
  AppTestModule,
  TestController,
  TEST_USERS,
  UNREGISTERED_SUPABASE_UID,
  authTestProviders,
  createConfigMock,
  createPrismaMock,
} from '../helpers/app-test.module';
import {
  generateDemoToken,
  generateExpiredToken,
  generateHs256Token,
  generateMalformedToken,
  generateSupabaseToken,
  generateTamperedToken,
  generateUnsignedToken,
  generateWrongSignatureToken,
} from '../helpers/jwt-test.helper';

const ME = '/api/v1/test/me';
const ADMIN = '/api/v1/test/admin';
const RESCUER = '/api/v1/test/rescuer';

async function createApp(module: any): Promise<INestApplication> {
  const app = (
    await Test.createTestingModule(module).compile()
  ).createNestApplication();
  app.setGlobalPrefix('api/v1');
  await app.init();
  return app;
}

describe('Supabase JWT (ES256/JWKS) + roles desde PostgreSQL', () => {
  let app: INestApplication;
  const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });

  beforeAll(async () => {
    app = await createApp({ imports: [AppTestModule] });
  });

  afterAll(async () => {
    await app.close();
  });

  it('SB-01: JWT válido de Supabase → 200 con identidad y rol de la BD', async () => {
    const res = await request(app.getHttpServer())
      .get(ME)
      .set(bearer(generateSupabaseToken(TEST_USERS.usuario.supabaseUid)))
      .expect(200);

    expect(res.body.user).toEqual({
      sub: TEST_USERS.usuario.supabaseUid,
      userId: TEST_USERS.usuario.id,
      email: TEST_USERS.usuario.email,
      role: 'USUARIO',
    });
  });

  it('SB-02: JWT expirado → 401', async () => {
    const res = await request(app.getHttpServer())
      .get(ME)
      .set(bearer(generateExpiredToken(TEST_USERS.usuario.supabaseUid)))
      .expect(401);
    expect(res.body.message).toBe('Token expirado');
  });

  it('SB-03: firma alterada (payload modificado tras firmar) → 401', async () => {
    await request(app.getHttpServer())
      .get(ADMIN)
      .set(bearer(generateTamperedToken(TEST_USERS.usuario.supabaseUid)))
      .expect(401);
  });

  it('SB-03b: firmado con una clave ajena al JWKS → 401', async () => {
    await request(app.getHttpServer())
      .get(ME)
      .set(bearer(generateWrongSignatureToken(TEST_USERS.usuario.supabaseUid)))
      .expect(401);
  });

  it.each([
    ['más de 3 segmentos', generateMalformedToken()],
    ['basura base64', 'aaa.bbb.ccc'],
    ['vacío', ''],
  ])('SB-04: JWT malformado (%s) → 401', async (_label, token) => {
    await request(app.getHttpServer()).get(ME).set(bearer(token)).expect(401);
  });

  it('SB-05: token demo del frontend → 401 en endpoint protegido', async () => {
    await request(app.getHttpServer())
      .get(ME)
      .set(bearer(generateDemoToken()))
      .expect(401);
  });

  it('SB-06: usuario inactivo (aunque sea ADMINISTRADOR) → 403', async () => {
    const token = generateSupabaseToken(TEST_USERS.inactivo.supabaseUid);
    const res = await request(app.getHttpServer())
      .get(ME)
      .set(bearer(token))
      .expect(403);
    expect(res.body.message).toBe('Usuario inactivo');
    await request(app.getHttpServer())
      .get(ADMIN)
      .set(bearer(token))
      .expect(403);
  });

  it('SB-06b: UID válido sin registro en public.users → 403', async () => {
    const res = await request(app.getHttpServer())
      .get(ME)
      .set(bearer(generateSupabaseToken(UNREGISTERED_SUPABASE_UID)))
      .expect(403);
    expect(res.body.message).toBe('Usuario no registrado en PETLINK');
  });

  it('SB-07: USUARIO cuyo token declara ADMINISTRADOR/RESCATISTA en claims → 403', async () => {
    const token = generateSupabaseToken(TEST_USERS.usuario.supabaseUid, {
      claims: {
        app_role: 'ADMINISTRADOR',
        user_metadata: { rol: 'ADMINISTRADOR' },
        app_metadata: { rol: 'RESCATISTA' },
      },
    });
    await request(app.getHttpServer())
      .get(ADMIN)
      .set(bearer(token))
      .expect(403);
    await request(app.getHttpServer())
      .get(RESCUER)
      .set(bearer(token))
      .expect(403);
    const me = await request(app.getHttpServer())
      .get(ME)
      .set(bearer(token))
      .expect(200);
    expect(me.body.user.role).toBe('USUARIO');
  });

  it('SB-07b: query/headers manipulados no otorgan rol → 403', async () => {
    await request(app.getHttpServer())
      .get(`${ADMIN}?role=ADMINISTRADOR`)
      .set(bearer(generateSupabaseToken(TEST_USERS.rescatista.supabaseUid)))
      .set('X-User-Role', 'ADMINISTRADOR')
      .expect(403);
  });

  it('SB-08: usuarios autorizados según su rol en BD → 200', async () => {
    await request(app.getHttpServer())
      .get(ADMIN)
      .set(bearer(generateSupabaseToken(TEST_USERS.administrador.supabaseUid)))
      .expect(200);
    await request(app.getHttpServer())
      .get(RESCUER)
      .set(bearer(generateSupabaseToken(TEST_USERS.rescatista.supabaseUid)))
      .expect(200);
  });

  it('ALG-01: HS256 firmado con el antiguo secreto de prueba → 401', async () => {
    await request(app.getHttpServer())
      .get(ME)
      .set(
        bearer(
          generateHs256Token(
            TEST_USERS.administrador.supabaseUid,
            'petlink-test-secret-key-32chars!!',
          ),
        ),
      )
      .expect(401);
  });

  it('ALG-02: token sin firma (alg: none) → 401', async () => {
    await request(app.getHttpServer())
      .get(ME)
      .set(bearer(generateUnsignedToken(TEST_USERS.administrador.supabaseUid)))
      .expect(401);
  });

  it.each([
    [
      'issuer de otro proyecto',
      { iss: 'https://otroproyecto0000000.supabase.co/auth/v1' },
    ],
    ['audiencia anon', { aud: 'anon' }],
    ['rol de BD anon', { role: 'anon' }],
    ['rol de BD service_role', { role: 'service_role' }],
    ['sub no UUID', { sub: 'usr-test-001' }],
    ['sin exp', { exp: undefined }],
  ])('CLM: rechaza claims inválidos (%s) → 401', async (_label, claims) => {
    const token = generateSupabaseToken(TEST_USERS.administrador.supabaseUid, {
      claims,
    });
    await request(app.getHttpServer()).get(ME).set(bearer(token)).expect(401);
  });

  it('GET /auth/me devuelve la identidad resuelta por el backend', async () => {
    const meApp = await createApp({
      controllers: [AuthController],
      providers: [...authTestProviders(), AuthService, SupabaseTokenGuard],
    });
    try {
      await request(meApp.getHttpServer()).get('/api/v1/auth/me').expect(401);
      const res = await request(meApp.getHttpServer())
        .get('/api/v1/auth/me')
        .set(bearer(generateSupabaseToken(TEST_USERS.rescatista.supabaseUid)))
        .expect(200);
      expect(res.body.user).toMatchObject({
        sub: TEST_USERS.rescatista.supabaseUid,
        role: 'RESCATISTA',
      });
    } finally {
      await meApp.close();
    }
  });

  it('endpoint público sigue respondiendo sin token → 200', async () => {
    await request(app.getHttpServer()).get('/api/v1/test/public').expect(200);
  });
});

describe('SB-09: fallo seguro sin configuración de Supabase', () => {
  it.each([
    ['SUPABASE_URL ausente', undefined],
    [
      'SUPABASE_URL con marcador [PROJECT_REF]',
      'https://[PROJECT_REF].supabase.co',
    ],
    ['SUPABASE_URL sin https', 'http://petlinktestprojectref.supabase.co'],
  ])(
    '%s → 503 y nunca acceso, incluso con token bien firmado',
    async (_label, url) => {
      const prisma = createPrismaMock();
      const app = await createApp({
        controllers: [TestController],
        providers: authTestProviders(
          prisma,
          createConfigMock({ SUPABASE_URL: url }),
        ),
      });
      try {
        await request(app.getHttpServer())
          .get(ADMIN)
          .set(
            'Authorization',
            `Bearer ${generateSupabaseToken(TEST_USERS.administrador.supabaseUid)}`,
          )
          .expect(503);
        expect(prisma.user.findUnique).not.toHaveBeenCalled();
      } finally {
        await app.close();
      }
    },
  );

  it('error de PostgreSQL al buscar el usuario → 503 (no 200)', async () => {
    const prisma = createPrismaMock();
    prisma.user.findUnique.mockRejectedValueOnce(
      new Error('connection refused'),
    );
    const app = await createApp({
      controllers: [TestController],
      providers: authTestProviders(prisma),
    });
    try {
      await request(app.getHttpServer())
        .get(ME)
        .set(
          'Authorization',
          `Bearer ${generateSupabaseToken(TEST_USERS.usuario.supabaseUid)}`,
        )
        .expect(503);
    } finally {
      await app.close();
    }
  });
});
