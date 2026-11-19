import type { Session } from '@supabase/supabase-js';
import api from './api';
import type { RolUsuario } from '../context/AuthContext';

export interface BackendUser {
  id: string;
  supabaseUid: string;
  email: string;
  role: RolUsuario;
  isActive: boolean;
}

/**
 * Da de alta (o recupera) al usuario de Supabase Auth en la base de PETLINK.
 * Idempotente. El rol devuelto lo decide el backend; nunca se envía desde aquí.
 */
export async function syncUserWithBackend(session: Session): Promise<BackendUser> {
  const meta = session.user.user_metadata || {};
  const [firstName, ...rest] = String(meta.nombre || meta.full_name || '').trim().split(/\s+/);
  const response = await api.post<{ user: BackendUser; created: boolean }>(
    '/auth/sync',
    {
      firstName: firstName || undefined,
      lastName: rest.join(' ') || undefined,
      phone: meta.telefono || undefined,
    },
    { headers: { Authorization: `Bearer ${session.access_token}` } },
  );
  return response.data.user;
}
