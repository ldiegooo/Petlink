import api from './api';
import { CreateSightingPayload, Sighting, ValidatedMapSighting } from '../types/sighting';

/**
 * Servicio frontend para registrar y consultar avistamientos comunitarios (RF-26).
 * Conecta con el backend NestJS (MongoDB Atlas) y provee fallback seguro para demo.
 */
export async function createSighting(payload: CreateSightingPayload): Promise<Sighting> {
  try {
    const response = await api.post<Sighting>('/sightings', payload);
    const raw = response.data;
    return {
      ...raw,
      id: String(raw.id ?? raw._id ?? `AVIS-${Date.now().toString().slice(-4)}`),
      ubicacion: raw.ubicacion ?? raw.ubicacionAproximada ?? payload.ubicacion,
    };
  } catch (error: unknown) {
    console.warn(
      'PETLINK: El endpoint /sightings aún no está disponible en backend o hubo error de red. Generando registro local para demostración:',
      error
    );

    // Fallback para modo demo / pruebas visuales en caso de que INT-2 aún no despliegue el endpoint
    const fallbackSighting: Sighting = {
      id: `AVIS-${Date.now().toString().slice(-4)}`,
      reporteId: payload.reporteId,
      observacion: payload.observacion,
      caracteristicasObservadas: payload.caracteristicasObservadas,
      ubicacion: payload.ubicacion,
      eventDate: payload.eventDate,
      evidencia: payload.evidencia && payload.evidencia.length > 0
        ? payload.evidencia
        : ['https://images.unsplash.com/photo-1548767797-d8c844163c4c?auto=format&fit=crop&w=600&q=80'],
      estadoRevision: 'PENDIENTE',
      creadoEn: new Date().toISOString(),
    };

    return fallbackSighting;
  }
}

/**
 * Consulta los avistamientos registrados para un reporte específico.
 */
export async function fetchSightingsByReport(reporteId: string): Promise<Sighting[]> {
  try {
    const response = await api.get<Sighting[] | { data: Sighting[] }>(`/reports/${reporteId}/sightings`);
    const list = Array.isArray(response.data) ? response.data : response.data.data ?? [];
    return list.map((item) => ({
      ...item,
      id: String(item.id ?? item._id ?? ''),
      reporteId: String(item.reporteId ?? reporteId),
      ubicacion: item.ubicacion ??
        item.ubicacionAproximada ?? {
          type: 'Point',
          coordinates: [-101.19, 19.71],
        },
    }));
  } catch (err: unknown) {
    console.warn('PETLINK: No se pudieron obtener avistamientos desde backend:', err);
    return [];
  }
}

/**
 * Consulta en una sola petición los avistamientos públicos con estadoRevision === 'VALIDADO'
 * para el mapa principal (GET /api/v1/sightings/map).
 * Si ocurre un error de red, devuelve un arreglo vacío sin afectar la carga de los reportes principales.
 */
export async function fetchValidatedSightingsForMap(): Promise<ValidatedMapSighting[]> {
  try {
    const response = await api.get<
      ValidatedMapSighting[] | { data: ValidatedMapSighting[] }
    >('/sightings/map');
    const rawList = Array.isArray(response.data)
      ? response.data
      : response.data?.data ?? [];

    const dedupMap = new Map<string, ValidatedMapSighting>();
    for (const item of rawList) {
      if (item.estadoRevision !== 'VALIDADO') continue;
      const id = String(item.id ?? item._id ?? '');
      const coords = item.ubicacionAproximada?.coordinates;
      if (
        !id ||
        !Array.isArray(coords) ||
        coords.length < 2 ||
        typeof coords[0] !== 'number' ||
        typeof coords[1] !== 'number'
      ) {
        continue;
      }
      if (!dedupMap.has(id)) {
        dedupMap.set(id, {
          id,
          _id: item._id,
          reporteId: String(item.reporteId ?? ''),
          reporte: item.reporte ?? null,
          observacion: item.observacion,
          caracteristicasObservadas: item.caracteristicasObservadas ?? null,
          fotoUrl: item.fotoUrl ?? null,
          eventDate: item.eventDate,
          capturedAt: item.capturedAt,
          creadoEn: item.creadoEn,
          estadoRevision: 'VALIDADO',
          ubicacionAproximada: {
            type: 'Point',
            coordinates: [coords[0], coords[1]],
          },
        });
      }
    }
    return Array.from(dedupMap.values());
  } catch (err: unknown) {
    console.warn(
      'PETLINK: No se pudieron cargar los avistamientos validados para el mapa:',
      err
    );
    return [];
  }
}
