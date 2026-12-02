/**
 * roles-guard.e2e-spec.ts
 * ─────────────────────────────────────────────────────────────
 * Suite de pruebas de integración: Verificación de roles (403)
 * TAREA-S2-13 | ACT-F16-02 | INT-4 (QA)
 * ─────────────────────────────────────────────────────────────
 *
 * Verifica que el Guard de roles rechaza con HTTP 403 las
 * solicitudes de usuarios autenticados que no poseen el rol
 * requerido por la ruta, y permite el acceso cuando sí lo tienen.
 *
 * Roles globales del ERS RF-01:
 *   USUARIO | RESCATISTA | ADMINISTRADOR
 *
 * Casos de prueba:
 *   TC-ROLE-01 — USUARIO accede a ruta de ADMINISTRADOR → 403
 *   TC-ROLE-02 — RESCATISTA accede a ruta de ADMINISTRADOR → 403
 *   TC-ROLE-03 — USUARIO accede a ruta autenticada (sin restricción de rol) → 200
 *   TC-ROLE-04 — ADMINISTRADOR accede a su ruta protegida → 200
 *   TC-ROLE-05 — USUARIO accede a ruta de RESCATISTA → 403
 * ─────────────────────────────────────────────────────────────
 */

// Establece NODE_ENV antes de importar cualquier módulo NestJS
process.env.NODE_ENV = 'test';
process.env.PORT = '0';

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppTestModule, TEST_USERS } from '../helpers/app-test.module';
import { generateValidToken } from '../helpers/jwt-test.helper';

// ─── Endpoints bajo prueba ─────────────────────────────────────────────────
const ENDPOINT_ME = '/api/v1/test/me';        // JwtAuthGuard, sin restricción de rol
const ENDPOINT_ADMIN = '/api/v1/test/admin';  // JwtAuthGuard + @Roles(ADMINISTRADOR)
const ENDPOINT_RESCUER = '/api/v1/test/rescuer'; // JwtAuthGuard + @Roles(RESCATISTA)

// ─── Suite principal ───────────────────────────────────────────────────────

describe('TC-ROLE — Verificación de roles y Guard de autorización (403) [TAREA-S2-13]', () => {
  let app: INestApplication;

  // Tokens válidos pre-generados por rol (datos sintéticos, no reales)
  let tokenUsuario: string;
  let tokenRescatista: string;
  let tokenAdministrador: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppTestModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    // Generar tokens con IDs sintéticos de prueba
    tokenUsuario = generateValidToken(TEST_USERS.usuario.supabaseUid, 'USUARIO');
    tokenRescatista = generateValidToken(TEST_USERS.rescatista.supabaseUid, 'RESCATISTA');
    tokenAdministrador = generateValidToken(TEST_USERS.administrador.supabaseUid, 'ADMINISTRADOR');
  });

  afterAll(async () => {
    await app.close();
  });

  // ─── TC-ROLE-01 ──────────────────────────────────────────────────────────
  it(
    'TC-ROLE-01: USUARIO no debe acceder a ruta exclusiva de ADMINISTRADOR → 403',
    async () => {
      const response = await request(app.getHttpServer())
        .get(ENDPOINT_ADMIN)
        .set('Authorization', `Bearer ${tokenUsuario}`)
        .expect(403);

      expect(response.body).toMatchObject({
        statusCode: 403,
      });
    },
  );

  // ─── TC-ROLE-02 ──────────────────────────────────────────────────────────
  it(
    'TC-ROLE-02: RESCATISTA no debe acceder a ruta exclusiva de ADMINISTRADOR → 403',
    async () => {
      const response = await request(app.getHttpServer())
        .get(ENDPOINT_ADMIN)
        .set('Authorization', `Bearer ${tokenRescatista}`)
        .expect(403);

      expect(response.body).toMatchObject({
        statusCode: 403,
      });
    },
  );

  // ─── TC-ROLE-03 ──────────────────────────────────────────────────────────
  it(
    'TC-ROLE-03: USUARIO debe poder acceder a ruta autenticada sin restricción de rol → 200',
    async () => {
      const response = await request(app.getHttpServer())
        .get(ENDPOINT_ME)
        .set('Authorization', `Bearer ${tokenUsuario}`)
        .expect(200);

      // Verificar que el payload del usuario fue decodificado correctamente
      expect(response.body).toMatchObject({
        status: 'ok',
        user: {
          sub: TEST_USERS.usuario.supabaseUid,
          userId: TEST_USERS.usuario.id,
          role: 'USUARIO',
        },
      });
    },
  );

  // ─── TC-ROLE-04 ──────────────────────────────────────────────────────────
  it(
    'TC-ROLE-04: ADMINISTRADOR debe poder acceder a su ruta protegida → 200',
    async () => {
      const response = await request(app.getHttpServer())
        .get(ENDPOINT_ADMIN)
        .set('Authorization', `Bearer ${tokenAdministrador}`)
        .expect(200);

      expect(response.body).toMatchObject({
        status: 'ok',
      });
    },
  );

  // ─── TC-ROLE-05 ──────────────────────────────────────────────────────────
  it(
    'TC-ROLE-05: USUARIO no debe acceder a ruta exclusiva de RESCATISTA → 403',
    async () => {
      const response = await request(app.getHttpServer())
        .get(ENDPOINT_RESCUER)
        .set('Authorization', `Bearer ${tokenUsuario}`)
        .expect(403);

      expect(response.body).toMatchObject({
        statusCode: 403,
      });
    },
  );

  // ─── Verificación cruzada: RESCATISTA accede a su propia ruta ────────────
  it(
    'CTRL-ROLE: RESCATISTA debe poder acceder a ruta de RESCATISTA → 200',
    async () => {
      const response = await request(app.getHttpServer())
        .get(ENDPOINT_RESCUER)
        .set('Authorization', `Bearer ${tokenRescatista}`)
        .expect(200);

      expect(response.body).toMatchObject({
        status: 'ok',
      });
    },
  );
});
