import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  SignJWT,
  type KeyLike,
} from 'jose';
import { SupabaseJwtVerifier } from './supabase-jwt.verifier';

const SUPABASE_URL = 'https://abcdefghijklmnopqrst.supabase.co';
const ISSUER = `${SUPABASE_URL}/auth/v1`;
const SUB = '6f1c2b8e-3a4d-4e5f-9a0b-1c2d3e4f5a6b';

const config = (values: Record<string, unknown>) =>
  ({ get: (key: string) => values[key] }) as unknown as ConfigService;

describe('SupabaseJwtVerifier (unit)', () => {
  let privateKey: KeyLike;
  let resolver: ReturnType<typeof createLocalJWKSet>;

  const sign = (
    claims: Record<string, unknown> = {},
    exp: string | number = '1h',
  ) =>
    new SignJWT({ role: 'authenticated', ...claims })
      .setProtectedHeader({ alg: 'ES256', kid: 'k1' })
      .setIssuer(ISSUER)
      .setAudience('authenticated')
      .setSubject(SUB)
      .setIssuedAt()
      .setExpirationTime(exp)
      .sign(privateKey);

  beforeAll(async () => {
    const pair = await generateKeyPair('ES256');
    privateKey = pair.privateKey;
    resolver = createLocalJWKSet({
      keys: [{ ...(await exportJWK(pair.publicKey)), kid: 'k1', alg: 'ES256' }],
    });
  });

  describe('resolveIssuer()', () => {
    it.each([
      [SUPABASE_URL, ISSUER],
      [`${SUPABASE_URL}/`, ISSUER],
      ['http://localhost:54321', 'http://localhost:54321/auth/v1'],
    ])('acepta %s', (input, expected) => {
      expect(SupabaseJwtVerifier.resolveIssuer(input)).toBe(expected);
    });

    it.each([
      [undefined],
      [''],
      ['https://[PROJECT_REF].supabase.co'],
      ['https:https://abcdefghijklmnopqrst.supabase.co'],
      ['http://abcdefghijklmnopqrst.supabase.co'],
      ['no-es-url'],
    ])('rechaza %p', (input) => {
      expect(SupabaseJwtVerifier.resolveIssuer(input)).toBeUndefined();
    });
  });

  it('acepta un JWT ES256 válido y devuelve sus claims', async () => {
    const verifier = new SupabaseJwtVerifier(
      config({ SUPABASE_URL }),
      resolver,
    );
    const claims = await verifier.verify(await sign({ email: 'a@b.mx' }));
    expect(claims.sub).toBe(SUB);
    expect(claims.email).toBe('a@b.mx');
  });

  it('rechaza un JWT expirado con 401 "Token expirado"', async () => {
    const verifier = new SupabaseJwtVerifier(
      config({ SUPABASE_URL }),
      resolver,
    );
    const token = await sign({}, Math.floor(Date.now() / 1000) - 120);
    await expect(verifier.verify(token)).rejects.toThrow(
      new UnauthorizedException('Token expirado'),
    );
  });

  it('no usa SUPABASE_JWT_SECRET ni ningún secreto de respaldo: sin SUPABASE_URL → 503', async () => {
    const verifier = new SupabaseJwtVerifier(
      config({ SUPABASE_JWT_SECRET: 'cualquier-secreto-de-32-caracteres!!' }),
      resolver,
    );
    await expect(verifier.verify(await sign())).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('JWKS remoto inalcanzable → 503 (no 200 ni 401)', async () => {
    const verifier = new SupabaseJwtVerifier(
      config({ SUPABASE_URL: 'http://127.0.0.1:9' }),
    );
    const token = await new SignJWT({ role: 'authenticated' })
      .setProtectedHeader({ alg: 'ES256', kid: 'k1' })
      .setIssuer('http://127.0.0.1:9/auth/v1')
      .setAudience('authenticated')
      .setSubject(SUB)
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(privateKey);
    await expect(verifier.verify(token)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
