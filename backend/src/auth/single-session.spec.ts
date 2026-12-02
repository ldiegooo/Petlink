import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  SignJWT,
  type KeyLike,
} from 'jose';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';
import { AuthSyncEvent } from './dto/sync-user.dto';
import {
  JwtAuthGuard,
  SESSION_REQUIRED_CODE,
  SESSION_REVOKED_CODE,
  type AuthenticatedUser,
} from './jwt-auth.guard';
import { RolesGuard, ROLES_KEY } from './roles.guard';
import { SupabaseJwtVerifier } from './supabase-jwt.verifier';
import { SupabaseTokenGuard } from './supabase-token.guard';
import type { GlobalRole } from '../generated/prisma/enums';

const SUPABASE_URL = 'https://petlinksessiontest.supabase.co';
const ISSUER = `${SUPABASE_URL}/auth/v1`;

const USER_ID = '00000000-0000-4000-8000-000000000201';
const USER_SUB = '11111111-1111-4111-8111-111111111201';
const ADMIN_ID = '00000000-0000-4000-8000-000000000202';
const ADMIN_SUB = '11111111-1111-4111-8111-111111111202';
const INACTIVE_ID = '00000000-0000-4000-8000-000000000203';
const INACTIVE_SUB = '11111111-1111-4111-8111-111111111203';

const SESSION_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SESSION_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const SESSION_FORGED = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

interface FakeUserRow {
  id: string;
  supabaseUid: string;
  email: string;
  role: GlobalRole;
  isActive: boolean;
  activeSessionId: string | null;
  activeSessionStartedAt: Date | null;
  activeDeviceLabel: string | null;
}

function buildPrismaStub(initialUsers: FakeUserRow[]) {
  const users = initialUsers.map((u) => ({ ...u }));
  const lockCalls: string[] = [];

  const stub = {
    users,
    lockCalls,
    $queryRaw: jest.fn(async (_strings: TemplateStringsArray, id: string) => {
      lockCalls.push(`LOCK_USER:${id}`);
      return [{ id }];
    }),
    user: {
      findUnique: jest.fn(
        async ({ where }: { where: { supabaseUid?: string; id?: string } }) => {
          const found = users.find(
            (u) =>
              (where.supabaseUid !== undefined &&
                u.supabaseUid === where.supabaseUid) ||
              (where.id !== undefined && u.id === where.id),
          );
          return found ? { ...found } : null;
        },
      ),
      create: jest.fn(
        async ({
          data,
        }: {
          data: {
            supabaseUid: string;
            email: string;
            activeSessionId?: string | null;
            activeSessionStartedAt?: Date | null;
            activeDeviceLabel?: string | null;
          };
        }) => {
          const created: FakeUserRow = {
            id: '00000000-0000-4000-8000-000000000299',
            supabaseUid: data.supabaseUid,
            email: data.email,
            role: 'USUARIO',
            isActive: true,
            activeSessionId: data.activeSessionId ?? null,
            activeSessionStartedAt: data.activeSessionStartedAt ?? null,
            activeDeviceLabel: data.activeDeviceLabel ?? null,
          };
          users.push(created);
          return { ...created };
        },
      ),
      update: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Partial<FakeUserRow>;
        }) => {
          const found = users.find((u) => u.id === where.id);
          if (!found) throw new Error('User not found');
          Object.assign(found, data);
          return { ...found };
        },
      ),
    },
  };

  return {
    ...stub,
    $transaction: jest.fn(
      async <T>(cb: (tx: typeof stub) => Promise<T>): Promise<T> => cb(stub),
    ),
  };
}

function makeExecutionContext(
  req: Record<string, unknown>,
  roles?: GlobalRole[],
): ExecutionContext {
  const handler = () => undefined;
  class DummyController {}
  if (roles) {
    Reflect.defineMetadata(ROLES_KEY, roles, handler);
  }
  return {
    switchToHttp: () => ({
      getRequest: () => req,
    }),
    getHandler: () => handler,
    getClass: () => DummyController,
  } as unknown as ExecutionContext;
}

describe('Control de sesión única en Backend (Sprint 4 Bloque 2)', () => {
  let privateKey: KeyLike;
  let verifier: SupabaseJwtVerifier;
  let prisma: ReturnType<typeof buildPrismaStub>;
  let authService: AuthService;
  let jwtGuard: JwtAuthGuard;
  let supabaseTokenGuard: SupabaseTokenGuard;
  let rolesGuard: RolesGuard;

  const signToken = (
    sub: string,
    extraClaims: Record<string, unknown> = {},
    exp: string | number = '1h',
  ) =>
    new SignJWT({
      role: 'authenticated',
      email: `${sub.slice(0, 8)}@petlink.test`,
      ...extraClaims,
    })
      .setProtectedHeader({ alg: 'ES256', kid: 'k-session' })
      .setIssuer(ISSUER)
      .setAudience('authenticated')
      .setSubject(sub)
      .setIssuedAt()
      .setExpirationTime(exp)
      .sign(privateKey);

  beforeAll(async () => {
    const pair = await generateKeyPair('ES256');
    privateKey = pair.privateKey;
    const resolver = createLocalJWKSet({
      keys: [
        {
          ...(await exportJWK(pair.publicKey)),
          kid: 'k-session',
          alg: 'ES256',
        },
      ],
    });
    const configService = {
      get: (key: string) => (key === 'SUPABASE_URL' ? SUPABASE_URL : undefined),
    } as unknown as ConfigService;
    verifier = new SupabaseJwtVerifier(configService, resolver);
  });

  beforeEach(() => {
    prisma = buildPrismaStub([
      {
        id: USER_ID,
        supabaseUid: USER_SUB,
        email: 'usuario@petlink.test',
        role: 'USUARIO',
        isActive: true,
        activeSessionId: null,
        activeSessionStartedAt: null,
        activeDeviceLabel: null,
      },
      {
        id: ADMIN_ID,
        supabaseUid: ADMIN_SUB,
        email: 'admin@petlink.test',
        role: 'ADMINISTRADOR',
        isActive: true,
        activeSessionId: null,
        activeSessionStartedAt: null,
        activeDeviceLabel: null,
      },
      {
        id: INACTIVE_ID,
        supabaseUid: INACTIVE_SUB,
        email: 'inactivo@petlink.test',
        role: 'USUARIO',
        isActive: false,
        activeSessionId: null,
        activeSessionStartedAt: null,
        activeDeviceLabel: null,
      },
    ]);
    authService = new AuthService(prisma as unknown as PrismaService);
    jwtGuard = new JwtAuthGuard(verifier, prisma as unknown as PrismaService);
    supabaseTokenGuard = new SupabaseTokenGuard(verifier);
    rolesGuard = new RolesGuard(new Reflector());
  });

  it('1. una sesión válida puede reclamar la sesión del usuario con bloqueo de fila y sanitizando deviceLabel', async () => {
    const tokenA = await signToken(USER_SUB, { session_id: SESSION_A });
    const claimsA = await verifier.verify(tokenA);

    const result = await authService.syncUser(claimsA, {
      authEvent: AuthSyncEvent.SIGNED_IN,
      deviceLabel: '  Chrome\n131\tWindows  ',
      // Intento de inyección ignorado por el servicio (session_id siempre viene del JWT)
      ...({ sessionId: SESSION_FORGED } as Record<string, unknown>),
    });

    expect(result).toMatchObject({
      created: false,
      sessionClaimed: true,
      user: { id: USER_ID, role: 'USUARIO', isActive: true },
    });
    expect(prisma.lockCalls).toContain(`LOCK_USER:${USER_ID}`);
    expect(prisma.users[0].activeSessionId).toBe(SESSION_A);
    expect(prisma.users[0].activeSessionStartedAt).toBeInstanceOf(Date);
    expect(prisma.users[0].activeDeviceLabel).toBe('Chrome 131 Windows');

    const req: { headers: Record<string, string>; user?: AuthenticatedUser } = {
      headers: { authorization: `Bearer ${tokenA}` },
    };
    await expect(jwtGuard.canActivate(makeExecutionContext(req))).resolves.toBe(
      true,
    );
    expect(req.user).toEqual({
      sub: USER_SUB,
      userId: USER_ID,
      email: 'usuario@petlink.test',
      role: 'USUARIO',
    });
  });

  it('2, 3 y 4. una segunda sesión invalida la primera (401 SESSION_REVOKED) mientras la nueva sigue funcionando', async () => {
    const tokenA = await signToken(USER_SUB, { session_id: SESSION_A });
    const tokenB = await signToken(USER_SUB, { session_id: SESSION_B });

    await authService.syncUser(await verifier.verify(tokenA), {
      authEvent: AuthSyncEvent.SIGNED_IN,
      deviceLabel: 'Laptop Chrome',
    });
    await authService.syncUser(await verifier.verify(tokenB), {
      authEvent: AuthSyncEvent.SIGNED_IN,
      deviceLabel: 'Móvil Safari',
    });

    expect(prisma.users[0].activeSessionId).toBe(SESSION_B);
    expect(prisma.users[0].activeDeviceLabel).toBe('Móvil Safari');

    // Sesión anterior A → 401 SESSION_REVOKED
    const reqA = { headers: { authorization: `Bearer ${tokenA}` } };
    try {
      await jwtGuard.canActivate(makeExecutionContext(reqA));
      fail('Se esperaba rechazo 401 SESSION_REVOKED para la sesión anterior');
    } catch (err) {
      expect(err).toBeInstanceOf(UnauthorizedException);
      expect((err as UnauthorizedException).getResponse()).toMatchObject({
        statusCode: 401,
        code: SESSION_REVOKED_CODE,
      });
    }

    // Sesión nueva B → 200 (autorizada)
    const reqB = { headers: { authorization: `Bearer ${tokenB}` } };
    await expect(
      jwtGuard.canActivate(makeExecutionContext(reqB)),
    ).resolves.toBe(true);
  });

  it('5. un TOKEN_REFRESHED o INITIAL_SESSION de la sesión anterior NO recupera el control', async () => {
    const tokenA = await signToken(USER_SUB, { session_id: SESSION_A });
    const tokenB = await signToken(USER_SUB, { session_id: SESSION_B });

    await authService.syncUser(await verifier.verify(tokenA), {
      authEvent: AuthSyncEvent.SIGNED_IN,
    });
    await authService.syncUser(await verifier.verify(tokenB), {
      authEvent: AuthSyncEvent.SIGNED_IN,
    });

    // Incluso si el cliente intenta mandar claimSession: true junto con TOKEN_REFRESHED o INITIAL_SESSION
    for (const passiveEvent of [
      AuthSyncEvent.TOKEN_REFRESHED,
      AuthSyncEvent.INITIAL_SESSION,
    ]) {
      try {
        await authService.syncUser(await verifier.verify(tokenA), {
          authEvent: passiveEvent,
          claimSession: true,
        });
        fail(`Se esperaba SESSION_REVOKED para ${passiveEvent}`);
      } catch (err) {
        expect(err).toBeInstanceOf(UnauthorizedException);
        expect((err as UnauthorizedException).getResponse()).toMatchObject({
          statusCode: 401,
          code: SESSION_REVOKED_CODE,
        });
      }
    }

    // La sesión B permanece intacta
    expect(prisma.users[0].activeSessionId).toBe(SESSION_B);
    const reqB = { headers: { authorization: `Bearer ${tokenB}` } };
    await expect(
      jwtGuard.canActivate(makeExecutionContext(reqB)),
    ).resolves.toBe(true);
  });

  it('6. logout de la sesión actual libera el control correctamente e invalida su token', async () => {
    const tokenA = await signToken(USER_SUB, { session_id: SESSION_A });
    const claimsA = await verifier.verify(tokenA);

    await authService.syncUser(claimsA, {
      authEvent: AuthSyncEvent.SIGNED_IN,
      deviceLabel: 'PC Oficina',
    });

    const logoutRes = await authService.logout(claimsA);
    expect(logoutRes).toEqual({ loggedOut: true, released: true });
    expect(prisma.users[0].activeSessionId).toBeNull();
    expect(prisma.users[0].activeSessionStartedAt).toBeNull();
    expect(prisma.users[0].activeDeviceLabel).toBeNull();

    const reqA = { headers: { authorization: `Bearer ${tokenA}` } };
    await expect(
      jwtGuard.canActivate(makeExecutionContext(reqA)),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('7. logout de una sesión vieja NO elimina la sesión nueva', async () => {
    const tokenA = await signToken(USER_SUB, { session_id: SESSION_A });
    const tokenB = await signToken(USER_SUB, { session_id: SESSION_B });

    await authService.syncUser(await verifier.verify(tokenA), {
      authEvent: AuthSyncEvent.SIGNED_IN,
    });
    await authService.syncUser(await verifier.verify(tokenB), {
      authEvent: AuthSyncEvent.SIGNED_IN,
      deviceLabel: 'Nuevo Dispositivo',
    });

    const logoutOld = await authService.logout(await verifier.verify(tokenA));
    expect(logoutOld).toEqual({ loggedOut: true, released: false });
    expect(prisma.users[0].activeSessionId).toBe(SESSION_B);
    expect(prisma.users[0].activeDeviceLabel).toBe('Nuevo Dispositivo');

    const reqB = { headers: { authorization: `Bearer ${tokenB}` } };
    await expect(
      jwtGuard.canActivate(makeExecutionContext(reqB)),
    ).resolves.toBe(true);
  });

  it('8. un usuario desactivado no puede reclamar una sesión (403)', async () => {
    const tokenInactive = await signToken(INACTIVE_SUB, {
      session_id: SESSION_A,
    });
    const claimsInactive = await verifier.verify(tokenInactive);

    await expect(
      authService.syncUser(claimsInactive, {
        authEvent: AuthSyncEvent.SIGNED_IN,
        claimSession: true,
      }),
    ).rejects.toThrow(ForbiddenException);

    expect(prisma.users[2].activeSessionId).toBeNull();
  });

  it('9. usuarios sin sesión válida (sin session_id, session_id inválido o sin sesión activa) no acceden a endpoints protegidos', async () => {
    // 9a. Token sin claim session_id → 401 SESSION_REQUIRED
    const tokenNoSession = await signToken(USER_SUB);
    const reqNoSession = {
      headers: { authorization: `Bearer ${tokenNoSession}` },
    };
    try {
      await jwtGuard.canActivate(makeExecutionContext(reqNoSession));
      fail('Se esperaba 401 SESSION_REQUIRED');
    } catch (err) {
      expect(err).toBeInstanceOf(UnauthorizedException);
      expect((err as UnauthorizedException).getResponse()).toMatchObject({
        statusCode: 401,
        code: SESSION_REQUIRED_CODE,
      });
    }

    // 9b. Token con session_id no-UUID → 401 desde SupabaseJwtVerifier
    const tokenBadSession = await signToken(USER_SUB, {
      session_id: 'no-es-uuid',
    });
    await expect(
      supabaseTokenGuard.canActivate(
        makeExecutionContext({
          headers: { authorization: `Bearer ${tokenBadSession}` },
        }),
      ),
    ).rejects.toThrow(UnauthorizedException);

    // 9c. Token con session_id válido pero usuario con activeSessionId === null → 401 SESSION_REVOKED
    const tokenUnclaimed = await signToken(USER_SUB, {
      session_id: SESSION_A,
    });
    try {
      await jwtGuard.canActivate(
        makeExecutionContext({
          headers: { authorization: `Bearer ${tokenUnclaimed}` },
        }),
      );
      fail('Se esperaba 401 SESSION_REVOKED');
    } catch (err) {
      expect(err).toBeInstanceOf(UnauthorizedException);
      expect((err as UnauthorizedException).getResponse()).toMatchObject({
        statusCode: 401,
        code: SESSION_REVOKED_CODE,
      });
    }
  });

  it('10. los roles y autorizaciones actuales siguen funcionando con sesión única activa', async () => {
    const tokenUser = await signToken(USER_SUB, { session_id: SESSION_A });
    const tokenAdmin = await signToken(ADMIN_SUB, { session_id: SESSION_B });

    await authService.syncUser(await verifier.verify(tokenUser), {
      authEvent: AuthSyncEvent.SIGNED_IN,
    });
    await authService.syncUser(await verifier.verify(tokenAdmin), {
      authEvent: AuthSyncEvent.SIGNED_IN,
    });

    // USUARIO intenta ruta de ADMINISTRADOR → 403
    const userReq: {
      headers: Record<string, string>;
      user?: AuthenticatedUser;
    } = { headers: { authorization: `Bearer ${tokenUser}` } };
    const adminCtxForUser = makeExecutionContext(userReq, ['ADMINISTRADOR']);
    await expect(jwtGuard.canActivate(adminCtxForUser)).resolves.toBe(true);
    expect(() => rolesGuard.canActivate(adminCtxForUser)).toThrow(
      ForbiddenException,
    );

    // ADMINISTRADOR accede a ruta de ADMINISTRADOR → true
    const adminReq: {
      headers: Record<string, string>;
      user?: AuthenticatedUser;
    } = { headers: { authorization: `Bearer ${tokenAdmin}` } };
    const adminCtxForAdmin = makeExecutionContext(adminReq, ['ADMINISTRADOR']);
    await expect(jwtGuard.canActivate(adminCtxForAdmin)).resolves.toBe(true);
    expect(rolesGuard.canActivate(adminCtxForAdmin)).toBe(true);
  });
});
