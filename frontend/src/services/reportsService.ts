import api, { AuthRequiredError, describeApiError, getAccessToken } from './api';
import {
  PetReport,
  ReportCaseStatus,
  ReportKind,
  ReportPublicationStatus,
} from '../types/report';

export interface BackendReport {
  _id: string;
  usuarioId?: string;
  tipoReporte: 'PERDIDA' | 'ENCONTRADA';
  mascota: {
    nombre?: string;
    especie: string;
    raza?: string;
    color?: string;
    tamano?: string;
    sexo?: string;
    edadAproximada?: string;
    caracteristicasDistintivas?: string;
    fotos?: string[];
  };
  fechaEvento: string;
  ubicacion?: {
    type: 'Point';
    coordinates: number[];
  };
  ubicacionAproximada?: {
    type: 'Point';
    coordinates: number[];
  };
  estadoCaso: string;
  estadoPublicacion: string;
  descripcion?: string;
  contactoReferencia?: string;
  creadoEn: string;
  actualizadoEn: string;
}

export interface CreateReportPayload {
  tipoReporte: 'PERDIDA' | 'ENCONTRADA';
  mascota: {
    nombre?: string;
    especie: string;
    caracteristicasDistintivas?: string;
    fotos?: string[];
  };
  fechaEvento: string;
  ubicacion: {
    type: 'Point';
    coordinates: number[];
  };
  descripcion?: string;
  contactoReferencia?: string;
}

function formatTimeAgo(dateIso: string): string {
  const diffMs = Date.now() - new Date(dateIso).getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Hace unos momentos';
  if (diffMins < 60) return `Hace ${diffMins} min`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `Hace ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  return `Hace ${diffDays} día${diffDays > 1 ? 's' : ''}`;
}

function normalizeSpecies(especie: string): 'Perro' | 'Gato' | 'Otro' {
  const lower = especie.toLowerCase();
  if (lower.includes('perro') || lower.includes('canino')) return 'Perro';
  if (lower.includes('gato') || lower.includes('felino')) return 'Gato';
  return 'Otro';
}

export function mapBackendReportToFrontend(item: BackendReport): PetReport {
  const kind: ReportKind = item.tipoReporte === 'PERDIDA' ? 'lost' : 'found';
  const species = normalizeSpecies(item.mascota.especie);

  const traits: string[] = [];
  if (item.mascota.sexo) traits.push(item.mascota.sexo);
  if (item.mascota.tamano) traits.push(item.mascota.tamano);
  if (item.mascota.color) traits.push(item.mascota.color);
  if (item.mascota.caracteristicasDistintivas) {
    traits.push(item.mascota.caracteristicasDistintivas);
  }
  if (traits.length === 0) {
    traits.push(item.tipoReporte === 'PERDIDA' ? 'Reporte activo' : 'Hallazgo activo');
  }

  const defaultImg =
    species === 'Gato'
      ? 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=800&q=80'
      : 'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=800&q=80';

  let coordinates: { lat: number; lng: number } | undefined;
  const geoSource = item.ubicacionAproximada ?? item.ubicacion;
  if (
    geoSource &&
    Array.isArray(geoSource.coordinates) &&
    geoSource.coordinates.length >= 2
  ) {
    const lng = geoSource.coordinates[0];
    const lat = geoSource.coordinates[1];
    if (typeof lat === 'number' && typeof lng === 'number' && !isNaN(lat) && !isNaN(lng)) {
      coordinates = { lat, lng };
    }
  }

  const isReunited = item.estadoCaso === 'REUNIDA_CON_SU_FAMILIA';
  const isFoundCase = isReunited || item.estadoCaso === 'ENCONTRADA' || item.tipoReporte === 'ENCONTRADA';
  const effectiveKind: ReportKind = isFoundCase ? 'found' : kind;

  let extractedZone = item.contactoReferencia?.trim();
  if (!extractedZone && item.descripcion) {
    const zoneMatch = item.descripcion.match(/Zona:\s*(.+)$/i);
    if (zoneMatch?.[1]) {
      extractedZone = zoneMatch[1].trim();
    }
  }

  return {
    id: item._id,
    name: item.mascota.nombre || 'Mascota sin nombre',
    kind: effectiveKind,
    badge: isFoundCase ? 'ENCONTRADO' : 'SE BUSCA',
    species,
    traits,
    location: extractedZone || 'Morelia, Michoacán (zona aproximada)',
    timeAgo: formatTimeAgo(item.creadoEn || item.fechaEvento),
    imageUrl: item.mascota.fotos?.[0] || defaultImg,
    description: item.descripcion || item.mascota.caracteristicasDistintivas || '',
    coordinates,
    tipoReporte: item.tipoReporte,
    estadoCaso: item.estadoCaso as ReportCaseStatus,
    estadoPublicacion: item.estadoPublicacion as ReportPublicationStatus,
    fechaEvento: item.fechaEvento,
    creadoEn: item.creadoEn,
    actualizadoEn: item.actualizadoEn,
  };
}

export async function fetchReports(params?: {
  tipo?: 'lost' | 'found';
  especie?: string;
  texto?: string;
  page?: number;
  limit?: number;
  incluirReunidos24h?: string;
}): Promise<{ reports: PetReport[]; total: number }> {
  const response = await api.get<{
    data: BackendReport[];
    meta: { total: number };
  }>('/reports', {
    params: {
      ...params,
      incluirReunidos24h: params?.incluirReunidos24h ?? 'true',
    },
  });

  return {
    reports: response.data.data.map(mapBackendReportToFrontend),
    total: response.data.meta.total,
  };
}

export async function createReport(payload: CreateReportPayload): Promise<PetReport> {
  // Endpoint protegido: sin sesión real de Supabase (p. ej. modo demo) no se llama al backend.
  if (!(await getAccessToken())) {
    throw new AuthRequiredError();
  }
  const response = await api.post<BackendReport>('/reports', payload);
  return mapBackendReportToFrontend(response.data);
}

/**
 * Consulta exclusivamente los reportes creados por el usuario autenticado (GET /api/v1/reports/mine).
 */
export async function fetchMyReports(): Promise<PetReport[]> {
  if (!(await getAccessToken())) {
    throw new AuthRequiredError();
  }
  try {
    const response = await api.get<BackendReport[] | { data: BackendReport[] }>('/reports/mine');
    const items = Array.isArray(response.data) ? response.data : response.data?.data ?? [];
    return items.map(mapBackendReportToFrontend);
  } catch (err) {
    throw new Error(describeApiError(err, 'No se pudieron consultar tus reportes.'));
  }
}

/**
 * Actualiza el estado de un reporte propio (PATCH /api/v1/reports/:id/status).
 * - Para PERDIDA: marca estadoCaso = 'REUNIDA_CON_SU_FAMILIA' y cierra la publicación.
 * - Para ENCONTRADA: cierra el caso resuelto (estadoPublicacion = 'CERRADO_POR_USUARIO').
 */
export async function updateMyReportStatus(
  reportId: string,
  payload: {
    estadoCaso?: ReportCaseStatus;
    estadoPublicacion?: 'CERRADO_POR_USUARIO';
  }
): Promise<PetReport> {
  if (!(await getAccessToken())) {
    throw new AuthRequiredError();
  }
  try {
    const response = await api.patch<BackendReport>(`/reports/${reportId}/status`, payload);
    return mapBackendReportToFrontend(response.data);
  } catch (err) {
    throw new Error(describeApiError(err, 'No se pudo actualizar el estado del reporte.'));
  }
}
