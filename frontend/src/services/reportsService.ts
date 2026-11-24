import api, { AuthRequiredError, getAccessToken } from './api';
import { PetReport, ReportKind } from '../types/report';

export interface BackendReport {
  _id: string;
  usuarioId: string;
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
  ubicacion: {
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
  if (
    item.ubicacion &&
    Array.isArray(item.ubicacion.coordinates) &&
    item.ubicacion.coordinates.length >= 2
  ) {
    const lng = item.ubicacion.coordinates[0];
    const lat = item.ubicacion.coordinates[1];
    if (typeof lat === 'number' && typeof lng === 'number' && !isNaN(lat) && !isNaN(lng)) {
      coordinates = { lat, lng };
    }
  }

  return {
    id: item._id,
    name: item.mascota.nombre || 'Mascota sin nombre',
    kind,
    badge: kind === 'lost' ? 'SE BUSCA' : 'ENCONTRADO',
    species,
    traits,
    location: item.contactoReferencia || 'Morelia, Michoacán (zona aproximada)',
    timeAgo: formatTimeAgo(item.creadoEn || item.fechaEvento),
    imageUrl: item.mascota.fotos?.[0] || defaultImg,
    description: item.descripcion || item.mascota.caracteristicasDistintivas || '',
    coordinates,
  };
}

export async function fetchReports(params?: {
  tipo?: 'lost' | 'found';
  especie?: string;
  texto?: string;
  page?: number;
  limit?: number;
}): Promise<{ reports: PetReport[]; total: number }> {
  const response = await api.get<{
    data: BackendReport[];
    meta: { total: number };
  }>('/reports', { params });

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
