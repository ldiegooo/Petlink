import api from './api';
import type {
  LogoutBackendResult,
  SessionLike,
  SyncBackendOptions,
  SyncBackendResult,
  SyncedBackendUser,
} from './sessionManager';

export type BackendUser = SyncedBackendUser;

/**
 * Sincroniza (o registra) al usuario de Supabase Auth en PostgreSQL y coordina
 * el reclamo o validación de sesión única en el backend.
 * El `session_id` y el rol nunca se envían desde el cliente: el servidor los
 * resuelve exclusivamente desde el JWT verificado y PostgreSQL.
 */
export async function syncUserWithBackend(
  session: SessionLike,
  options: SyncBackendOptions
): Promise<SyncBackendResult> {
  const meta = session.user.user_metadata || {};
  const [firstName, ...rest] = String(meta.nombre || meta.full_name || '').trim().split(/\s+/);
  const response = await api.post<SyncBackendResult>(
    '/auth/sync',
    {
      firstName: firstName || undefined,
      lastName: rest.join(' ') || undefined,
      phone: typeof meta.telefono === 'string' && meta.telefono.trim() ? meta.telefono.trim() : undefined,
      authEvent: options.authEvent,
      claimSession: options.claimSession,
      deviceLabel: options.deviceLabel,
    },
    { headers: { Authorization: `Bearer ${session.access_token}` } }
  );
  return response.data;
}

/**
 * Libera la sesión activa en el backend únicamente si corresponde al `session_id`
 * del JWT vigente. Si la sesión ya fue reemplazada por otro dispositivo, el backend
 * devuelve `{ loggedOut: true, released: false }` sin tocar la sesión nueva.
 */
export async function logoutFromBackend(
  accessToken: string
): Promise<LogoutBackendResult> {
  const response = await api.post<LogoutBackendResult>(
    '/auth/logout',
    {},
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  return response.data;
}
