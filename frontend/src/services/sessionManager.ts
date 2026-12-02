export type AuthSyncEvent = 'SIGNED_IN' | 'INITIAL_SESSION' | 'TOKEN_REFRESHED';

export const SESSION_REVOKED_CODE = 'SESSION_REVOKED';
export const SESSION_REQUIRED_CODE = 'SESSION_REQUIRED';
export const SESSION_REVOKED_DEFAULT_MESSAGE =
  'Tu sesión se cerró porque tu cuenta se inició en otro dispositivo.';

export interface SessionLike {
  access_token: string;
  user: {
    id: string;
    email?: string;
    user_metadata?: Record<string, unknown>;
  };
}

export interface SyncedBackendUser {
  id: string;
  supabaseUid: string;
  email: string;
  role: 'USUARIO' | 'RESCATISTA' | 'ADMINISTRADOR';
  isActive: boolean;
}

export interface SyncBackendOptions {
  authEvent: AuthSyncEvent;
  claimSession: boolean;
  deviceLabel?: string;
}

export interface SyncBackendResult {
  user: SyncedBackendUser;
  created: boolean;
  sessionClaimed: boolean;
}

export interface LogoutBackendResult {
  loggedOut: boolean;
  released: boolean;
}

/**
 * Detecta si una respuesta HTTP corresponde a una sesión revocada/reemplazada
 * emitida por el backend (`401` con `code: 'SESSION_REVOKED'`).
 */
export function isSessionRevokedPayload(status?: number, data?: unknown): boolean {
  if (status !== 401 || !data || typeof data !== 'object') return false;
  const code = (data as { code?: unknown }).code;
  return code === SESSION_REVOKED_CODE;
}

/**
 * Construye una etiqueta resumida y segura del dispositivo (sin IPs ni tokens, máx. 150 chars).
 */
export function buildSafeDeviceLabel(userAgent?: string): string | undefined {
  const raw = (
    userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '')
  ).trim();
  if (!raw) return undefined;

  const browser = /Edg\//i.test(raw)
    ? 'Edge'
    : /OPR\//i.test(raw)
      ? 'Opera'
      : /Chrome\//i.test(raw)
        ? 'Chrome'
        : /Firefox\//i.test(raw)
          ? 'Firefox'
          : /Safari\//i.test(raw)
            ? 'Safari'
            : 'Navegador web';

  const os = /Windows/i.test(raw)
    ? 'Windows'
    : /Android/i.test(raw)
      ? 'Android'
      : /iPhone|iPad|iOS/i.test(raw)
        ? 'iOS'
        : /Mac OS X|Macintosh/i.test(raw)
          ? 'macOS'
          : /Linux/i.test(raw)
            ? 'Linux'
            : 'Dispositivo';

  return `${browser} · ${os}`.slice(0, 150);
}

/**
 * Extrae el código HTTP de un error tipo Axios sin exponer headers ni tokens.
 */
function getHttpStatus(err: unknown): number | undefined {
  return (err as { response?: { status?: number } })?.response?.status;
}

function getHttpData(err: unknown): unknown {
  return (err as { response?: { data?: unknown } })?.response?.data;
}

export interface SessionCoordinatorDeps {
  syncBackend: (
    session: SessionLike,
    options: SyncBackendOptions
  ) => Promise<SyncBackendResult>;
  logoutBackend: (accessToken: string) => Promise<LogoutBackendResult>;
  signOutOthers: () => Promise<void>;
  signOutLocal: () => Promise<void>;
  describeError: (err: unknown, fallback: string) => string;
  getDeviceLabel?: () => string | undefined;
  onUserSynced: (user: SyncedBackendUser, uid: string) => void;
  onSessionRevoked: (message: string) => void;
  onSyncError: (message: string) => void;
  onSignedOut: () => void;
}

/**
 * Orquestador central del ciclo de vida de sesión única en frontend.
 * - Garantiza que solo un login explícito reclame la sesión (`SIGNED_IN`, `claimSession: true`)
 *   y que `signOut({ scope: 'others' })` se ejecute ÚNICAMENTE después de confirmarlo el backend.
 * - Evita que `INITIAL_SESSION` o `TOKEN_REFRESHED` reclamen sesiones ajenas.
 * - Deduplica llamadas simultáneas de sincronización y expulsión (`SESSION_REVOKED`).
 * - Asegura que expulsiones y logouts locales nunca ejecuten logout global en Supabase.
 */
export class SingleSessionCoordinator {
  private readonly deps: SessionCoordinatorDeps;
  private explicitLoginInFlight = false;
  private logoutInFlight: Promise<void> | null = null;
  private evictionInFlight: Promise<void> | null = null;
  private handledExplicitTokens = new Set<string>();
  private lastSyncedToken: string | null = null;
  private pendingSyncToken: string | null = null;
  private hasActiveLocalSession = false;

  constructor(deps: SessionCoordinatorDeps) {
    this.deps = deps;
  }

  /**
   * Marca el inicio de un login/registro explícito ANTES de invocar el SDK de Supabase
   * para evitar condiciones de carrera con `onAuthStateChange('SIGNED_IN')`.
   */
  beginExplicitLogin(): void {
    this.explicitLoginInFlight = true;
  }

  /** Libera la marca si el login/registro en Supabase falló o requiere confirmación de correo. */
  cancelExplicitLogin(): void {
    this.explicitLoginInFlight = false;
  }

  /**
   * Flujo de login/registro explícito:
   * 1) Reclama la sesión en `/api/v1/auth/sync` con `SIGNED_IN` y `claimSession: true`.
   * 2) Solo tras éxito confirmado del backend, revoca otras sesiones en Supabase (`scope: 'others'`).
   * 3) Si el backend rechaza el reclamo (p. ej. usuario inactivo o error de servidor), NO revoca
   *    otras sesiones y limpia la sesión local para mantener consistente la UI.
   */
  async handleExplicitLogin(
    session: SessionLike
  ): Promise<{ ok: true; user: SyncedBackendUser } | { ok: false; error: string }> {
    this.explicitLoginInFlight = true;
    this.handledExplicitTokens.add(session.access_token);
    this.hasActiveLocalSession = true;

    try {
      const deviceLabel = (this.deps.getDeviceLabel ?? buildSafeDeviceLabel)();
      const result = await this.deps.syncBackend(session, {
        authEvent: 'SIGNED_IN',
        claimSession: true,
        deviceLabel,
      });

      this.lastSyncedToken = session.access_token;
      this.pendingSyncToken = null;
      this.deps.onUserSynced(result.user, session.user.id);

      // Solo revocar sesiones ajenas en Supabase DESPUÉS de que el backend confirmó el reclamo.
      try {
        await this.deps.signOutOthers();
      } catch {
        // Un error transitorio al revocar refresh tokens ajenos no debe destruir la sesión local activa;
        // el backend igualmente rechaza las sesiones anteriores con 401 SESSION_REVOKED.
      }

      return { ok: true, user: result.user };
    } catch (err: unknown) {
      // Conservar el token en `handledExplicitTokens` para que un evento `SIGNED_IN`
      // diferido del SDK para este mismo intento fallido no dispare una sincronización repetida.
      this.lastSyncedToken = null;
      this.pendingSyncToken = null;
      this.hasActiveLocalSession = false;

      const msg = this.deps.describeError(
        err,
        'No se pudo activar tu sesión en el servidor de PETLINK. Intenta de nuevo.'
      );

      // Limpieza local para no dejar la UI autenticada si el backend rechazó la cuenta/sesión.
      try {
        await this.deps.signOutLocal();
      } catch {
        // Ignorar fallo secundario al limpiar sesión local.
      }
      this.deps.onSignedOut();
      return { ok: false, error: msg };
    } finally {
      this.explicitLoginInFlight = false;
    }
  }

  /**
   * Maneja eventos del listener `supabase.auth.onAuthStateChange`.
   * - `INITIAL_SESSION` y `TOKEN_REFRESHED` sincronizan en modo pasivo (`claimSession: false`).
   * - `SIGNED_IN` emitido por el listener tras un login explícito se deduplica; si llega fuera
   *   de un login explícito (p. ej. recuperación al enfocar pestaña), se trata como `INITIAL_SESSION`
   *   para impedir que una sesión vieja recupere el control.
   */
  async handleAuthStateEvent(
    event: string,
    session: SessionLike | null
  ): Promise<void> {
    if (event === 'SIGNED_OUT' || !session) {
      this.resetTracking();
      this.deps.onSignedOut();
      return;
    }

    // Si estamos expulsando o cerrando sesión, no iniciar nuevas sincronizaciones.
    if (this.evictionInFlight || this.logoutInFlight) {
      return;
    }

    if (event === 'SIGNED_IN') {
      if (this.explicitLoginInFlight || this.handledExplicitTokens.has(session.access_token)) {
        return;
      }
      // Evento SIGNED_IN no iniciado por login explícito del usuario: modo pasivo.
      await this.runPassiveSync(session, 'INITIAL_SESSION');
      return;
    }

    if (event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED') {
      await this.runPassiveSync(session, event);
    }
  }

  private async runPassiveSync(
    session: SessionLike,
    authEvent: 'INITIAL_SESSION' | 'TOKEN_REFRESHED'
  ): Promise<void> {
    const token = session.access_token;
    if (this.lastSyncedToken === token || this.pendingSyncToken === token) {
      return;
    }

    this.hasActiveLocalSession = true;
    this.pendingSyncToken = token;

    try {
      const result = await this.deps.syncBackend(session, {
        authEvent,
        claimSession: false,
      });
      this.lastSyncedToken = token;
      this.deps.onUserSynced(result.user, session.user.id);
    } catch (err: unknown) {
      const status = getHttpStatus(err);
      const data = getHttpData(err);

      if (isSessionRevokedPayload(status, data)) {
        await this.handleSessionRevoked();
        return;
      }

      if (status === 403) {
        // Cuenta inactiva o bloqueada: cerrar sesión local sin tocar otras sesiones.
        this.resetTracking();
        try {
          await this.deps.signOutLocal();
        } catch {
          // Ignorar fallo secundario.
        }
        this.deps.onSignedOut();
        this.deps.onSyncError(
          this.deps.describeError(err, 'Tu cuenta no está habilitada para acceder a PETLINK.')
        );
        return;
      }

      // Error transitorio/red: marcar token para evitar bucles infinitos en el mismo render/evento.
      this.lastSyncedToken = token;
      this.deps.onSyncError(
        `Registro incompleto en PETLINK: ${this.deps.describeError(
          err,
          'No se pudo validar tu sesión en el servidor de PETLINK.'
        )}`
      );
    } finally {
      if (this.pendingSyncToken === token) {
        this.pendingSyncToken = null;
      }
    }
  }

  /**
   * Manejo centralizado y deduplicado de `401 SESSION_REVOKED`.
   * Ejecuta exclusivamente `signOutLocal()` (scope: 'local'), nunca logout global.
   */
  async handleSessionRevoked(
    message: string = SESSION_REVOKED_DEFAULT_MESSAGE
  ): Promise<void> {
    if (this.evictionInFlight) {
      return this.evictionInFlight;
    }
    if (this.logoutInFlight) {
      return;
    }
    if (!this.hasActiveLocalSession && !this.lastSyncedToken && !this.pendingSyncToken) {
      return;
    }

    this.evictionInFlight = (async () => {
      this.resetTracking();
      this.deps.onSignedOut();

      try {
        await this.deps.signOutLocal();
      } catch {
        // Continuar con el aviso y redirección controlada aunque el SDK reporte error local.
      }

      this.deps.onSessionRevoked(message || SESSION_REVOKED_DEFAULT_MESSAGE);
    })();

    try {
      await this.evictionInFlight;
    } finally {
      this.evictionInFlight = null;
    }
  }

  /**
   * Logout explícito del usuario:
   * 1) Notifica a `/api/v1/auth/logout` usando el JWT vigente (el backend solo libera si coincide).
   * 2) Cierra la sesión local de Supabase (`scope: 'local'`) incluso si hubo error de red.
   */
  async handleNormalLogout(session: SessionLike | null): Promise<void> {
    if (this.logoutInFlight) {
      return this.logoutInFlight;
    }

    this.logoutInFlight = (async () => {
      const accessToken = session?.access_token;
      this.resetTracking();

      if (accessToken) {
        try {
          await this.deps.logoutBackend(accessToken);
        } catch {
          // No bloquear el cierre local si el servidor no responde o la sesión ya fue revocada.
        }
      }

      try {
        await this.deps.signOutLocal();
      } catch {
        // Mantener UI desbloqueada aunque falle la limpieza remota/SDK.
      }

      this.deps.onSignedOut();
    })();

    try {
      await this.logoutInFlight;
    } finally {
      this.logoutInFlight = null;
    }
  }

  private resetTracking(): void {
    this.hasActiveLocalSession = false;
    this.lastSyncedToken = null;
    this.pendingSyncToken = null;
  }
}
