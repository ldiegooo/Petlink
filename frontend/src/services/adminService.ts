/**
 * Operaciones de la Administración Central. El backend exige rol
 * ADMINISTRADOR (JwtAuthGuard + RolesGuard) en todas: ocultar la vista en el
 * frontend es solo comodidad, no seguridad.
 */
import api, { describeApiError } from './api';
import type {
  AdminShelter,
  RescuerRequest,
  RescuerRequestStatus,
  ShelterStatus,
} from '../types/shelter';
import type { AdminSighting, SightingStatus } from '../types/sighting';

export type AdminShelterDecision = 'APROBADO' | 'RECHAZADO' | 'SUSPENDIDO';
export type AdminRescuerDecision = 'APROBADA' | 'RECHAZADA' | 'SUSPENDIDA' | 'REVOCADA';
export type AdminSightingDecision = 'VALIDADO' | 'DESCARTADO';
export type AdminUserRole = 'USUARIO' | 'RESCATISTA' | 'ADMINISTRADOR';
export type AdminUserAuditAction =
  | 'ROLE_CHANGED'
  | 'ACTIVATED'
  | 'DEACTIVATED'
  | 'SESSION_REVOKED';

export interface AdminUserSummary {
  id: string;
  email: string;
  role: AdminUserRole;
  isActive: boolean;
  hasActiveSession: boolean;
  activeSessionStartedAt: string | null;
  activeDeviceLabel: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  profile: {
    firstName: string;
    lastName: string;
    phone: string | null;
  } | null;
  counts: {
    ownedShelters: number;
    rescuerRequests: number;
    shelterAffiliations: number;
  };
}

export interface AdminUserAuditLogItem {
  id: string;
  userId: string;
  actorId: string;
  action: AdminUserAuditAction;
  previousRole: AdminUserRole | null;
  newRole: AdminUserRole | null;
  previousIsActive: boolean | null;
  newIsActive: boolean | null;
  reason: string | null;
  createdAt: string;
  actor?: {
    id: string;
    email: string;
    profile?: {
      firstName: string;
      lastName: string;
    } | null;
  } | null;
}

export interface AdminUserDetail extends AdminUserSummary {
  auditLogs: AdminUserAuditLogItem[];
}

export interface AdminUsersListResponse {
  items: AdminUserSummary[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface QueryAdminUsersParams {
  search?: string;
  role?: AdminUserRole | '';
  isActive?: '' | 'true' | 'false';
  page?: number;
  limit?: number;
}

export async function fetchAdminShelters(status?: ShelterStatus): Promise<AdminShelter[]> {
  try {
    const response = await api.get<AdminShelter[]>('/admin/shelters', {
      params: status ? { status } : undefined,
    });
    return Array.isArray(response.data) ? response.data : [];
  } catch (err) {
    throw new Error(describeApiError(err, 'No se pudieron consultar los refugios.'));
  }
}

export async function verifyShelter(
  shelterId: string,
  status: AdminShelterDecision,
  reason?: string
): Promise<AdminShelter> {
  try {
    const response = await api.patch<AdminShelter>(`/admin/shelters/${shelterId}/verify`, {
      status,
      reason: reason?.trim() || undefined,
    });
    return response.data;
  } catch (err) {
    throw new Error(describeApiError(err, 'No se pudo actualizar el refugio.'));
  }
}

export async function fetchAdminRescuerRequests(status?: RescuerRequestStatus): Promise<RescuerRequest[]> {
  try {
    const response = await api.get<RescuerRequest[]>('/admin/rescuers/requests', {
      params: status ? { status } : undefined,
    });
    return Array.isArray(response.data) ? response.data : [];
  } catch (err) {
    throw new Error(describeApiError(err, 'No se pudieron consultar las solicitudes de rescatista.'));
  }
}

export async function reviewRescuerRequest(
  requestId: string,
  status: AdminRescuerDecision,
  reason?: string
): Promise<RescuerRequest> {
  try {
    const response = await api.patch<RescuerRequest>(`/admin/rescuers/${requestId}/review`, {
      status,
      reason: reason?.trim() || undefined,
    });
    return response.data;
  } catch (err) {
    throw new Error(describeApiError(err, 'No se pudo revisar la solicitud.'));
  }
}

/** URL firmada de 60 s del INE (el backend la genera; requiere SUPABASE_SERVICE_ROLE_KEY). */
export async function fetchRescuerIneUrl(requestId: string): Promise<string> {
  try {
    const response = await api.get<{ url?: string; signedUrl?: string }>(`/admin/rescuers/${requestId}/ine-url`);
    const url = response.data.url ?? response.data.signedUrl;
    if (!url) throw new Error('Respuesta sin URL');
    return url;
  } catch (err) {
    throw new Error(describeApiError(err, 'No se pudo abrir el INE.'));
  }
}

/**
 * Listado administrativo global de avistamientos (GET /api/v1/admin/sightings).
 * Exclusivo para ADMINISTRADOR. Incluye ubicación exacta, evidencia y reporte asociado.
 */
export async function fetchAdminSightings(status?: SightingStatus): Promise<AdminSighting[]> {
  try {
    const response = await api.get<AdminSighting[]>('/admin/sightings', {
      params: status ? { status } : undefined,
    });
    if (!Array.isArray(response.data)) return [];
    return response.data.map((item) => ({
      ...item,
      id: String(item.id ?? item._id ?? ''),
      reporteId: String(item.reporteId ?? ''),
    }));
  } catch (err) {
    throw new Error(describeApiError(err, 'No se pudieron consultar los avistamientos.'));
  }
}

/**
 * Dictaminación administrativa de un avistamiento (PATCH /api/v1/sightings/:id/review).
 * Exclusivo para ADMINISTRADOR. Persiste estadoRevision, revisadoPor, fechaRevision y observacionesRevision.
 */
export async function reviewSighting(
  sightingId: string,
  estadoRevision: AdminSightingDecision,
  observacionesRevision?: string
): Promise<AdminSighting> {
  try {
    const response = await api.patch<AdminSighting>(`/sightings/${sightingId}/review`, {
      estadoRevision,
      observacionesRevision: observacionesRevision?.trim() || undefined,
    });
    return {
      ...response.data,
      id: String(response.data.id ?? response.data._id ?? sightingId),
    };
  } catch (err) {
    throw new Error(describeApiError(err, 'No se pudo dictaminar el avistamiento.'));
  }
}

// ─── Gestión administrativa de usuarios (Sprint 4 Bloque 4) ─────────────────

export async function fetchAdminUsers(
  params: QueryAdminUsersParams = {}
): Promise<AdminUsersListResponse> {
  try {
    const query: Record<string, string | number> = {
      page: params.page ?? 1,
      limit: params.limit ?? 10,
    };
    if (params.search && params.search.trim()) query.search = params.search.trim();
    if (params.role) query.role = params.role;
    if (params.isActive === 'true' || params.isActive === 'false') {
      query.isActive = params.isActive;
    }

    const response = await api.get<AdminUsersListResponse>('/admin/users', {
      params: query,
    });
    return response.data;
  } catch (err) {
    throw new Error(describeApiError(err, 'No se pudieron consultar los usuarios.'));
  }
}

export async function fetchAdminUserDetail(userId: string): Promise<AdminUserDetail> {
  try {
    const response = await api.get<AdminUserDetail>(`/admin/users/${userId}`);
    return response.data;
  } catch (err) {
    throw new Error(describeApiError(err, 'No se pudo consultar el detalle del usuario.'));
  }
}

export async function updateAdminUserRole(
  userId: string,
  role: AdminUserRole,
  reason: string
): Promise<AdminUserSummary> {
  try {
    const response = await api.patch<AdminUserSummary>(`/admin/users/${userId}/role`, {
      role,
      reason: reason.trim(),
    });
    return response.data;
  } catch (err) {
    throw new Error(describeApiError(err, 'No se pudo actualizar el rol del usuario.'));
  }
}

export async function updateAdminUserStatus(
  userId: string,
  isActive: boolean,
  reason?: string
): Promise<AdminUserSummary> {
  try {
    const response = await api.patch<AdminUserSummary>(`/admin/users/${userId}/status`, {
      isActive,
      reason: reason?.trim() || undefined,
    });
    return response.data;
  } catch (err) {
    throw new Error(describeApiError(err, 'No se pudo actualizar el estado del usuario.'));
  }
}

export async function revokeAdminUserSession(
  userId: string,
  reason: string
): Promise<{ user: AdminUserSummary; hadActiveSession: boolean }> {
  try {
    const response = await api.post<{ user: AdminUserSummary; hadActiveSession: boolean }>(
      `/admin/users/${userId}/revoke-session`,
      { reason: reason.trim() }
    );
    return response.data;
  } catch (err) {
    throw new Error(describeApiError(err, 'No se pudo revocar la sesión del usuario.'));
  }
}

// ─── Sistema de respaldos administrativos (Sprint 4 Bloque 5) ───────────────

export type AdminBackupScope = 'FULL' | 'POSTGRESQL' | 'MONGODB';
export type AdminBackupStatus = 'EN_PROGRESO' | 'COMPLETADO' | 'FALLIDO';

export interface AdminBackupRecord {
  id: string;
  scope: AdminBackupScope;
  status: AdminBackupStatus;
  fileName: string | null;
  sizeBytes: number | null;
  sha256: string | null;
  tableCounts: Record<string, number> | null;
  collectionCounts: Record<string, number> | null;
  errorMessage: string | null;
  createdAt: string;
  completedAt: string | null;
  createdBy: {
    id: string;
    email: string;
    profile: {
      firstName: string;
      lastName: string;
    } | null;
  } | null;
}

export interface AdminBackupVerificationResult {
  valid: boolean;
  backupId: string;
  scope: AdminBackupScope;
  fileName: string | null;
  expectedSha256: string | null;
  actualSha256: string | null;
  fileExists: boolean;
  hashMatches: boolean;
  decompressed: boolean;
  structureValid: boolean;
  checkedAt: string;
  reason: string | null;
}

export async function fetchAdminBackups(): Promise<AdminBackupRecord[]> {
  try {
    const response = await api.get<AdminBackupRecord[]>('/admin/backups');
    return Array.isArray(response.data) ? response.data : [];
  } catch (err) {
    throw new Error(describeApiError(err, 'No se pudo consultar el historial de respaldos.'));
  }
}

export async function fetchAdminBackupDetail(backupId: string): Promise<AdminBackupRecord> {
  try {
    const response = await api.get<AdminBackupRecord>(`/admin/backups/${backupId}`);
    return response.data;
  } catch (err) {
    throw new Error(describeApiError(err, 'No se pudo consultar el detalle del respaldo.'));
  }
}

export async function createAdminBackup(scope: AdminBackupScope): Promise<AdminBackupRecord> {
  try {
    const response = await api.post<AdminBackupRecord>('/admin/backups', { scope });
    return response.data;
  } catch (err) {
    throw new Error(describeApiError(err, 'No se pudo generar el respaldo solicitado.'));
  }
}

export async function verifyAdminBackup(backupId: string): Promise<AdminBackupVerificationResult> {
  try {
    const response = await api.get<AdminBackupVerificationResult>(
      `/admin/backups/${backupId}/verify`
    );
    return response.data;
  } catch (err) {
    throw new Error(describeApiError(err, 'No se pudo verificar la integridad del respaldo.'));
  }
}

export async function downloadAdminBackup(backupId: string, fallbackFileName?: string | null): Promise<string> {
  try {
    const response = await api.get<Blob>(`/admin/backups/${backupId}/download`, {
      responseType: 'blob',
    });

    const contentDisposition = String(response.headers?.['content-disposition'] ?? '');
    const match = /filename="([^"]+)"/i.exec(contentDisposition);
    const resolvedFileName = match?.[1] || fallbackFileName || `petlink-backup-${backupId}.json.gz`;

    const blobUrl = window.URL.createObjectURL(response.data);
    try {
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = resolvedFileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      window.URL.revokeObjectURL(blobUrl);
    }

    return resolvedFileName;
  } catch (err: unknown) {
    const maybeAxios = err as { response?: { data?: Blob } };
    if (maybeAxios?.response?.data instanceof Blob) {
      try {
        const text = await maybeAxios.response.data.text();
        const parsed = JSON.parse(text) as { message?: string | string[] };
        if (typeof parsed.message === 'string' && parsed.message.trim()) {
          throw new Error(parsed.message);
        }
        if (Array.isArray(parsed.message) && parsed.message.length > 0) {
          throw new Error(parsed.message.join(' '));
        }
      } catch (parseErr) {
        if (parseErr instanceof Error && !(parseErr instanceof SyntaxError)) {
          throw parseErr;
        }
      }
    }
    throw new Error(describeApiError(err, 'No se pudo descargar el archivo de respaldo.'));
  }
}

// ─── Moderación de denuncias (S4-10: Maltrato y Retiros Indebidos) ──────────
export {
  fetchAdminAbuseReports,
  reviewAdminAbuseReport,
  fetchAdminUnlawfulRemovals,
  reviewAdminUnlawfulRemoval,
} from './moderationService';
