/**
 * jwt-rejection.e2e-spec.ts
 * ─────────────────────────────────────────────────────────────
 * Suite de pruebas de integración: Rechazo de tokens inválidos
 * TAREA-S2-13 | ACT-F16-01 | INT-4 (QA)
 * ─────────────────────────────────────────────────────────────
 *
 * Verifica que el Guard de autenticación JWT rechaza con HTTP 401
 * cualquier solicitud que no presente un token válido y vigente.
 *
 * Requisitos cubiertos:
 *   RNF-01 — Autenticación y autorización obligatoria en endpoints protegidos.
 *
 * Casos de prueba:
 *   TC-AUTH-01 — Sin header Authorization → 401
 *   TC-AUTH-02 — Token con formato incorrecto (no es JWT) → 401
 *   TC-AUTH-03 — Token firmado con clave incorrecta → 401
 *   TC-AUTH-04 — Token expirado → 401
 *   TC-AUTH-05 — Header mal formado (sin "Bearer ") → 401
 * ─────────────────────────────────────────────────────────────
 */

// Establece NODE_ENV antes de importar cualquier módulo NestJS
process.env.NODE_ENV = 'test';
process.env.PORT = '0'; // Puerto aleatorio para evitar conflictos

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppTestModule, TEST_USERS } from '../helpers/app-test.module';
import {
  generateExpiredToken,
  generateMalformedToken,
  generateWrongSignatureToken,
} from '../helpers/jwt-test.helper';

// ─── Constante del endpoint protegido bajo prueba ──────────────────────────
const PROTECTED_ENDPOINT = '/api/v1/test/me';

// ─── Suite principal ───────────────────────────────────────────────────────

describe('TC-AUTH — Rechazo de tokens inválidos (401) [TAREA-S2-13]', () => {
  let app: INestApplication;

  /**
   * beforeAll: se crea una sola instancia de la aplicación de prueba
   * para toda la suite (más eficiente que beforeEach para pruebas e2e).
   */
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
  });

  afterAll(async () => {
    await app.close();
  });

  // ─── TC-AUTH-01 ─────────────────────────────────────────────────────────
  it('TC-AUTH-01: debe rechazar petición sin header Authorization → 401', async () => {
    // Enviamos la petición completamente sin el header Authorization
    const response = await request(app.getHttpServer())
      .get(PROTECTED_ENDPOINT)
      .expect(401);

    expect(response.body).toMatchObject({
      statusCode: 401,
    });
  });

  // ─── TC-AUTH-02 ─────────────────────────────────────────────────────────
  it('TC-AUTH-02: debe rechazar token con formato incorrecto (no es JWT) → 401', async () => {
    // generateMalformedToken devuelve una cadena con más de 3 segmentos
    const malformed = generateMalformedToken();

    const response = await request(app.getHttpServer())
      .get(PROTECTED_ENDPOINT)
      .set('Authorization', `Bearer ${malformed}`)
      .expect(401);

    expect(response.body).toMatchObject({
      statusCode: 401,
    });
  });

  // ─── TC-AUTH-03 ─────────────────────────────────────────────────────────
  it('TC-AUTH-03: debe rechazar token firmado con clave incorrecta → 401', async () => {
    // JWT válido en estructura pero con firma generada con una clave distinta
    const wrongSigToken = generateWrongSignatureToken(TEST_USERS.usuario.supabaseUid);

    const response = await request(app.getHttpServer())
      .get(PROTECTED_ENDPOINT)
      .set('Authorization', `Bearer ${wrongSigToken}`)
      .expect(401);

    expect(response.body).toMatchObject({
      statusCode: 401,
    });
  });

  // ─── TC-AUTH-04 ─────────────────────────────────────────────────────────
  it('TC-AUTH-04: debe rechazar token expirado → 401', async () => {
    // JWT cuyo campo exp está en el pasado (hace 1 hora)
    const expiredToken = generateExpiredToken(TEST_USERS.usuario.supabaseUid);

    const response = await request(app.getHttpServer())
      .get(PROTECTED_ENDPOINT)
      .set('Authorization', `Bearer ${expiredToken}`)
      .expect(401);

    expect(response.body).toMatchObject({
      statusCode: 401,
    });
  });

  // ─── TC-AUTH-05 ─────────────────────────────────────────────────────────
  it('TC-AUTH-05: debe rechazar header sin prefijo "Bearer " → 401', async () => {
    // Enviamos el token directamente sin el prefijo requerido
    const tokenSinBearer = 'eyJhbGciOiJIUzI1NiJ9.test.test';

    const response = await request(app.getHttpServer())
      .get(PROTECTED_ENDPOINT)
      .set('Authorization', tokenSinBearer) // sin "Bearer "
      .expect(401);

    expect(response.body).toMatchObject({
      statusCode: 401,
    });
  });

  // ─── Verificación de endpoint público (control positivo) ────────────────
  it('CTRL-POS: endpoint público debe responder 200 sin token', async () => {
    // Verifica que la suite no es restrictiva por error general de red/configuración
    await request(app.getHttpServer())
      .get('/api/v1/test/public')
      .expect(200);
  });
});
