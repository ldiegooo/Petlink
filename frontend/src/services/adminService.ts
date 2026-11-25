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
