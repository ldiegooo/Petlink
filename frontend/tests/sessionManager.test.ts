import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSafeDeviceLabel,
  isSessionRevokedPayload,
  SESSION_REVOKED_CODE,
  SESSION_REVOKED_DEFAULT_MESSAGE,
  SingleSessionCoordinator,
  type SessionLike,
  type SyncBackendOptions,
  type SyncedBackendUser,
} from '../src/services/sessionManager.ts';

const MOCK_USER: SyncedBackendUser = {
  id: '00000000-0000-4000-8000-000000000101',
  supabaseUid: '11111111-1111-4111-8111-111111111101',
  email: 'usuario@petlink.test',
  role: 'USUARIO',
  isActive: true,
};

function makeSession(token: string, uid = MOCK_USER.supabaseUid): SessionLike {
  return {
    access_token: token,
    user: {
      id: uid,
      email: MOCK_USER.email,
      user_metadata: { nombre: 'Ana López' },
    },
  };
}

function makeRevokedError() {
  return {
    response: {
      status: 401,
      data: {
        statusCode: 401,
        code: SESSION_REVOKED_CODE,
        message: 'Tu sesión fue cerrada o reemplazada por un inicio de sesión en otro dispositivo.',
      },
    },
  };
}

function createHarness(overrides: Partial<ConstructorParameters<typeof SingleSessionCoordinator>[0]> = {}) {
  const timeline: string[] = [];
  const syncCalls: Array<{ token: string; options: SyncBackendOptions }> = [];
  const logoutBackendCalls: string[] = [];
  const revokedMessages: string[] = [];
  const syncErrors: string[] = [];
  const syncedUsers: SyncedBackendUser[] = [];
  let signOutOthersCount = 0;
  let signOutLocalCount = 0;
  let signedOutCallbackCount = 0;

  const coordinator = new SingleSessionCoordinator({
    syncBackend: async (session, options) => {
      timeline.push(`sync:${options.authEvent}:claim=${options.claimSession}`);
      syncCalls.push({ token: session.access_token, options });
      return {
        user: MOCK_USER,
        created: false,
        sessionClaimed: options.claimSession,
      };
    },
    logoutBackend: async (accessToken) => {
      timeline.push('logout:backend');
      logoutBackendCalls.push(accessToken);
      return { loggedOut: true, released: true };
    },
    signOutOthers: async () => {
      timeline.push('supabase:signOut:others');
      signOutOthersCount += 1;
    },
    signOutLocal: async () => {
      timeline.push('supabase:signOut:local');
      signOutLocalCount += 1;
    },
    describeError: (_err, fallback) => fallback,
    getDeviceLabel: () => 'Chrome · Windows',
    onUserSynced: (user) => {
      syncedUsers.push(user);
    },
    onSessionRevoked: (message) => {
      timeline.push('ui:sessionRevoked');
      revokedMessages.push(message);
    },
    onSyncError: (message) => {
      syncErrors.push(message);
    },
    onSignedOut: () => {
      timeline.push('ui:signedOut');
      signedOutCallbackCount += 1;
    },
    ...overrides,
  });

  return {
    coordinator,
    timeline,
    syncCalls,
    logoutBackendCalls,
    revokedMessages,
    syncErrors,
    syncedUsers,
    getSignOutOthersCount: () => signOutOthersCount,
    getSignOutLocalCount: () => signOutLocalCount,
    getSignedOutCallbackCount: () => signedOutCallbackCount,
  };
}

describe('SingleSessionCoordinator (Frontend — Sprint 4 Bloque 3)', () => {
  it('1 y 2. login explícito reclama sesión en backend y solo después revoca otras sesiones (scope: others)', async () => {
    const h = createHarness();
    const session = makeSession('jwt-session-a');

    h.coordinator.beginExplicitLogin();
    const res = await h.coordinator.handleExplicitLogin(session);

    assert.equal(res.ok, true);
    assert.equal(h.syncCalls.length, 1);
    assert.deepEqual(h.syncCalls[0].options, {
      authEvent: 'SIGNED_IN',
      claimSession: true,
      deviceLabel: 'Chrome · Windows',
    });
    assert.equal(h.getSignOutOthersCount(), 1);
    assert.equal(h.getSignOutLocalCount(), 0);
    assert.deepEqual(h.timeline, [
      'sync:SIGNED_IN:claim=true',
      'supabase:signOut:others',
    ]);
  });

  it('2b. si el reclamo en backend falla, NO revoca sesiones ajenas y limpia sesión local', async () => {
    const h = createHarness({
      syncBackend: async () => {
        throw { response: { status: 403, data: { message: 'Usuario inactivo' } } };
      },
    });
    const session = makeSession('jwt-inactive');

    h.coordinator.beginExplicitLogin();
    const res = await h.coordinator.handleExplicitLogin(session);

    assert.equal(res.ok, false);
    assert.equal(h.getSignOutOthersCount(), 0);
    assert.equal(h.getSignOutLocalCount(), 1);
    assert.equal(h.getSignedOutCallbackCount(), 1);
  });

  it('3. INITIAL_SESSION sincroniza en modo pasivo sin reclamar una nueva sesión', async () => {
    const h = createHarness();
    const session = makeSession('jwt-restored');

    await h.coordinator.handleAuthStateEvent('INITIAL_SESSION', session);

    assert.equal(h.syncCalls.length, 1);
    assert.deepEqual(h.syncCalls[0].options, {
      authEvent: 'INITIAL_SESSION',
      claimSession: false,
    });
    assert.equal(h.getSignOutOthersCount(), 0);
    assert.equal(h.syncedUsers.length, 1);
  });

  it('4. TOKEN_REFRESHED sincroniza en modo pasivo sin reclamar una nueva sesión', async () => {
    const h = createHarness();
    const session = makeSession('jwt-refreshed');

    await h.coordinator.handleAuthStateEvent('TOKEN_REFRESHED', session);

    assert.equal(h.syncCalls.length, 1);
    assert.deepEqual(h.syncCalls[0].options, {
      authEvent: 'TOKEN_REFRESHED',
      claimSession: false,
    });
    assert.equal(h.getSignOutOthersCount(), 0);
  });

  it('5 y 6. SESSION_REVOKED ejecuta logout exclusivamente local (nunca global ni others) y muestra aviso claro', async () => {
    let signOutOthersCalled = false;
    const h = createHarness({
      syncBackend: async () => {
        throw makeRevokedError();
      },
      signOutOthers: async () => {
        signOutOthersCalled = true;
      },
    });

    assert.equal(isSessionRevokedPayload(401, { code: SESSION_REVOKED_CODE }), true);
    assert.equal(isSessionRevokedPayload(401, { code: 'OTHER' }), false);

    await h.coordinator.handleAuthStateEvent('TOKEN_REFRESHED', makeSession('jwt-old'));

    assert.equal(h.getSignOutLocalCount(), 1);
    assert.equal(signOutOthersCalled, false);
    assert.equal(h.revokedMessages.length, 1);
    assert.equal(h.revokedMessages[0], SESSION_REVOKED_DEFAULT_MESSAGE);
  });

  it('7. logout normal llama primero a /api/v1/auth/logout y luego a Supabase local; tolera error de red y released=false', async () => {
    const h = createHarness({
      logoutBackend: async (token) => {
        h.timeline.push('logout:backend');
        h.logoutBackendCalls.push(token);
        return { loggedOut: true, released: false };
      },
    });
    const session = makeSession('jwt-active');

    await h.coordinator.handleExplicitLogin(session);
    h.timeline.length = 0;

    await h.coordinator.handleNormalLogout(session);

    assert.deepEqual(h.logoutBackendCalls, ['jwt-active']);
    assert.equal(h.getSignOutLocalCount(), 1);
    assert.deepEqual(h.timeline, [
      'logout:backend',
      'supabase:signOut:local',
      'ui:signedOut',
    ]);

    // Con error de red en backend, igualmente cierra sesión local sin bloquear la interfaz
    const hNetErr = createHarness({
      logoutBackend: async () => {
        throw new Error('Network Error');
      },
    });
    await hNetErr.coordinator.handleNormalLogout(makeSession('jwt-net-err'));
    assert.equal(hNetErr.getSignOutLocalCount(), 1);
    assert.equal(hNetErr.getSignedOutCallbackCount(), 1);
  });

  it('8. no se producen loops de sincronización ni llamadas duplicadas por eventos repetidos o SIGNED_IN del listener', async () => {
    const h = createHarness();
    const session = makeSession('jwt-dedupe');

    // Login explícito seguido de SIGNED_IN e INITIAL_SESSION emitidos por el listener de Supabase
    h.coordinator.beginExplicitLogin();
    await h.coordinator.handleExplicitLogin(session);
    await h.coordinator.handleAuthStateEvent('SIGNED_IN', session);
    await h.coordinator.handleAuthStateEvent('INITIAL_SESSION', session);
    await h.coordinator.handleAuthStateEvent('TOKEN_REFRESHED', session);

    assert.equal(h.syncCalls.length, 1);
  });

  it('9. múltiples respuestas 401 SESSION_REVOKED simultáneas disparan una sola expulsión local y un solo aviso', async () => {
    let releaseLocalSignOut!: () => void;
    const h = createHarness({
      signOutLocal: () =>
        new Promise<void>((resolve) => {
          releaseLocalSignOut = resolve;
        }),
    });

    await h.coordinator.handleExplicitLogin(makeSession('jwt-multi-evict'));

    // Simula 5 peticiones concurrentes fallando con 401 SESSION_REVOKED al mismo tiempo
    const promises = Array.from({ length: 5 }, () =>
      h.coordinator.handleSessionRevoked(SESSION_REVOKED_DEFAULT_MESSAGE)
    );
    releaseLocalSignOut();
    await Promise.all(promises);

    // Una 6ª notificación tardía tampoco debe volver a expulsar ni repetir mensaje
    await h.coordinator.handleSessionRevoked(SESSION_REVOKED_DEFAULT_MESSAGE);

    assert.equal(h.revokedMessages.length, 1);
    assert.equal(h.getSignedOutCallbackCount(), 1);
  });

  it('10. el flujo completo de registro/login, SIGNED_IN pasivo por enfoque y etiqueta de dispositivo sigue funcionando', async () => {
    assert.equal(
      buildSafeDeviceLabel(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36'
      ),
      'Chrome · Windows'
    );
    assert.equal(
      buildSafeDeviceLabel('Mozilla/5.0 (Linux; Android 14) Firefox/130.0'),
      'Firefox · Android'
    );

    // Un SIGNED_IN emitido por el SDK fuera de un login explícito (p. ej. foco de pestaña)
    // se degrada a modo pasivo (INITIAL_SESSION, claimSession: false) y no roba sesiones.
    const h = createHarness();
    await h.coordinator.handleAuthStateEvent('SIGNED_IN', makeSession('jwt-tab-focus'));

    assert.equal(h.syncCalls.length, 1);
    assert.deepEqual(h.syncCalls[0].options, {
      authEvent: 'INITIAL_SESSION',
      claimSession: false,
    });
    assert.equal(h.getSignOutOthersCount(), 0);
  });
});
