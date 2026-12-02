/**
 * jwt-test.helper.ts
 * ─────────────────────────────────────────────────────────────
 * Generadores de JWT de prueba con la MISMA forma que los access tokens
 * de Supabase Auth (ES256 + JWKS, iss/aud/role/sub/exp).
 *
 * El par de claves EC P-256 se genera en memoria en cada ejecución de Jest;
 * no existe ninguna clave fija ni secreto compartido. El backend recibe la
 * clave pública mediante SUPABASE_JWT_KEY_RESOLVER (JWKS local) en lugar del
 * JWKS remoto, por lo que las pruebas no contactan Supabase.
 * ─────────────────────────────────────────────────────────────
 */

import * as crypto from 'crypto';
import { createLocalJWKSet, type JWK } from 'jose';

/** URL sintética del proyecto Supabase usada en pruebas. */
export const TEST_SUPABASE_URL = 'https://petlinktestprojectref.supabase.co';
export const TEST_ISSUER = `${TEST_SUPABASE_URL}/auth/v1`;
const TEST_KID = 'petlink-test-kid';

/** Roles globales del ERS RF-01. */
export type TestRole = 'USUARIO' | 'RESCATISTA' | 'ADMINISTRADOR';

const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', {
  namedCurve: 'P-256',
});
// Clave de un "atacante": misma estructura, distinta clave privada.
const { privateKey: foreignPrivateKey } = crypto.generateKeyPairSync('ec', {
  namedCurve: 'P-256',
});

const publicJwk = {
  ...(publicKey.export({ format: 'jwk' }) as JWK),
  kid: TEST_KID,
  alg: 'ES256',
  use: 'sig',
};

/** Resolvedor de claves para inyectar en SupabaseJwtVerifier durante las pruebas. */
export const testKeyResolver = createLocalJWKSet({ keys: [publicJwk] });

// ─── Codificación ──────────────────────────────────────────────────────────

function base64url(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input) : input;
  return buf.toString('base64url');
}

function encodeJson(obj: object): string {
  return base64url(JSON.stringify(obj));
}

function signES256(data: string, key: crypto.KeyObject): string {
  return base64url(
    crypto.sign('sha256', Buffer.from(data), {
      key,
      dsaEncoding: 'ieee-p1363',
    }),
  );
}

export interface TokenOptions {
  /** Sobrescribe o añade claims del payload. */
  claims?: Record<string, unknown>;
  /** Segundos de vida (negativo = expirado). */
  expiresIn?: number;
  /** Firma con una clave privada ajena al JWKS. */
  foreignKey?: boolean;
}

/**
 * Genera un `session_id` UUID determinista para un `sub` dado en pruebas,
 * de modo que coincida con `activeSessionId` inicializado en `createPrismaMock()`
 * salvo que la prueba especifique explícitamente otro `session_id`.
 */
export function defaultTestSessionIdForSub(sub: string): string {
  const hash = crypto
    .createHash('sha256')
    .update(`petlink-test-session:${sub}`)
    .digest('hex');
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

/** Genera un access token con la forma de Supabase firmado en ES256. */
export function generateSupabaseToken(
  sub: string,
  { claims = {}, expiresIn = 3600, foreignKey = false }: TokenOptions = {},
): string {
  const now = Math.floor(Date.now() / 1000);
  const header = encodeJson({ alg: 'ES256', typ: 'JWT', kid: TEST_KID });
  const payload = encodeJson({
    iss: TEST_ISSUER,
    aud: 'authenticated',
    role: 'authenticated',
    sub,
    email: `${sub.slice(0, 8)}@petlink.test`,
    session_id: defaultTestSessionIdForSub(sub),
    is_anonymous: false,
    iat: now - 10,
    exp: now + expiresIn,
    ...claims,
  });
  const signature = signES256(
    `${header}.${payload}`,
    foreignKey ? foreignPrivateKey : privateKey,
  );
  return `${header}.${payload}.${signature}`;
}

/**
 * Compatibilidad con suites anteriores. El parámetro `role` se incluye en el
 * token como `app_role` solo para comprobar que el backend lo IGNORA: el rol
 * efectivo siempre se obtiene de PostgreSQL.
 */
export function generateValidToken(userId: string, role?: TestRole): string {
  return generateSupabaseToken(
    userId,
    role ? { claims: { app_role: role } } : {},
  );
}

/** Token con `exp` en el pasado (expirado hace 1 hora). */
export function generateExpiredToken(userId: string): string {
  return generateSupabaseToken(userId, { expiresIn: -3600 });
}

/** Cadena que no sigue el formato JWT. */
export function generateMalformedToken(): string {
  return 'esto.no.es.un.jwt.valido.en.absoluto';
}

/** JWT bien formado pero firmado con una clave que no está en el JWKS. */
export function generateWrongSignatureToken(userId: string): string {
  return generateSupabaseToken(userId, { foreignKey: true });
}

/** Token válido cuyo payload se altera después de firmar (escalada de rol). */
export function generateTamperedToken(userId: string): string {
  const [header, , signature] = generateSupabaseToken(userId).split('.');
  const now = Math.floor(Date.now() / 1000);
  const forgedPayload = encodeJson({
    iss: TEST_ISSUER,
    aud: 'authenticated',
    role: 'authenticated',
    sub: userId,
    app_role: 'ADMINISTRADOR',
    iat: now,
    exp: now + 3600,
  });
  return `${header}.${forgedPayload}.${signature}`;
}

/** Ataque de confusión de algoritmo: HS256 firmado con un secreto arbitrario. */
export function generateHs256Token(userId: string, secret: string): string {
  const now = Math.floor(Date.now() / 1000);
  const header = encodeJson({ alg: 'HS256', typ: 'JWT' });
  const payload = encodeJson({
    iss: TEST_ISSUER,
    aud: 'authenticated',
    role: 'authenticated',
    sub: userId,
    iat: now,
    exp: now + 3600,
  });
  const sig = base64url(
    crypto.createHmac('sha256', secret).update(`${header}.${payload}`).digest(),
  );
  return `${header}.${payload}.${sig}`;
}

/** Token sin firma (`alg: none`). */
export function generateUnsignedToken(userId: string): string {
  const now = Math.floor(Date.now() / 1000);
  return `${encodeJson({ alg: 'none', typ: 'JWT' })}.${encodeJson({
    iss: TEST_ISSUER,
    aud: 'authenticated',
    role: 'authenticated',
    sub: userId,
    iat: now,
    exp: now + 3600,
  })}.`;
}

/** Cadena equivalente a la que generaba el modo demo del frontend. */
export function generateDemoToken(): string {
  return `demo-jwt-token-petlink-${Date.now()}`;
}
