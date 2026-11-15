/**
 * jwt-test.helper.ts
 * ─────────────────────────────────────────────────────────────
 * Funciones de utilidad para generar tokens JWT de prueba.
 * Usadas exclusivamente en entornos de test; nunca en producción.
 *
 * Clave: 'petlink-test-secret-key-32chars!!'
 * Esta clave es sintética, pública y aceptada únicamente por el
 * módulo de testing. No es la clave JWT de Supabase real.
 * ─────────────────────────────────────────────────────────────
 */

import * as crypto from 'crypto';

/** Clave secreta FIJA exclusiva del entorno de pruebas (mín. 32 chars). */
export const TEST_JWT_SECRET = 'petlink-test-secret-key-32chars!!';

/** Roles globales del ERS RF-01. */
export type TestRole = 'USUARIO' | 'RESCATISTA' | 'ADMINISTRADOR';

// ─── Codificadores base64url ───────────────────────────────────────────────

function base64url(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input) : input;
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

function encodeJson(obj: object): string {
  return base64url(JSON.stringify(obj));
}

// ─── Firma HMAC-SHA256 ──────────────────────────────────────────────────────

function sign(header: string, payload: string, secret: string): string {
  const data = `${header}.${payload}`;
  const sig = crypto.createHmac('sha256', secret).update(data).digest();
  return base64url(sig);
}

// ─── Generadores públicos ──────────────────────────────────────────────────

/**
 * Genera un JWT válido con userId y role, firmado con TEST_JWT_SECRET.
 * exp = now + 1 hora.
 */
export function generateValidToken(
  userId: string,
  role: TestRole,
  secret: string = TEST_JWT_SECRET,
): string {
  const header = encodeJson({ alg: 'HS256', typ: 'JWT' });
  const now = Math.floor(Date.now() / 1000);
  const payload = encodeJson({
    sub: userId,
    role,
    iat: now,
    exp: now + 3600,
  });
  const signature = sign(header, payload, secret);
  return `${header}.${payload}.${signature}`;
}

/**
 * Genera un JWT cuyo campo `exp` está en el pasado (token expirado).
 */
export function generateExpiredToken(userId: string): string {
  const header = encodeJson({ alg: 'HS256', typ: 'JWT' });
  const now = Math.floor(Date.now() / 1000);
  const payload = encodeJson({
    sub: userId,
    role: 'USUARIO',
    iat: now - 7200,
    exp: now - 3600, // expirado hace 1 hora
  });
  const signature = sign(header, payload, TEST_JWT_SECRET);
  return `${header}.${payload}.${signature}`;
}

/**
 * Devuelve una cadena que no sigue el formato JWT (tres segmentos b64url).
 */
export function generateMalformedToken(): string {
  return 'esto.no.es.un.jwt.valido.en.absoluto';
}

/**
 * Genera un JWT correctamente estructurado pero firmado con una clave
 * distinta a TEST_JWT_SECRET, por lo que la verificación fallará.
 */
export function generateWrongSignatureToken(userId: string): string {
  return generateValidToken(userId, 'USUARIO', 'clave-incorrecta-diferente!!32ch');
}
