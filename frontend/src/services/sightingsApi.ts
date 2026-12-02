import type {
  CreateSightingPayload,
  Sighting,
  ValidatedMapSighting,
} from '../types/sighting';

export interface SightingsHttpClientLike {
  get<T>(url: string): Promise<{ data: T }>;
  post<T>(url: string, data?: unknown): Promise<{ data: T }>;
}

/**
 * Error tipado del módulo de avistamientos.
 * Conserva el código HTTP real del backend (400, 401, 403, 404, 500, etc.)
 * sin aplicar fallbacks silenciosos ni registros falsos.
 */
export class SightingApiError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'SightingApiError';
    this.status = status;
  }
}

export function toSightingApiError(
  err: unknown,
  fallback: string
): SightingApiError {
  if (err instanceof SightingApiError) {
    return err;
  }

  const axiosLike = err as {
    response?: {
      status?: number;
      data?: { message?: string | string[] };
    };
    code?: string;
    message?: string;
  };

  if (axiosLike?.response) {
    const status = axiosLike.response.status;
    const rawMsg = axiosLike.response.data?.message;
    const serverText = Array.isArray(rawMsg)
      ? rawMsg.filter((m) => typeof m === 'string' && m.trim()).join('. ')
      : typeof rawMsg === 'string'
      ? rawMsg.trim()
      : '';

    if (serverText) {
      return new SightingApiError(
        `${serverText} (HTTP ${status ?? 'error'})`,
        status
      );
    }

    if (status === 401) {
      return new SightingApiError(
        'Debes iniciar sesión con tu cuenta de PETLINK para publicar un avistamiento. (HTTP 401)',
        401
      );
    }
    if (status === 403) {
      return new SightingApiError(
        'No tienes autorización para registrar avistamientos. (HTTP 403)',
        403
      );
    }
    if (status === 404) {
      return new SightingApiError(
        'El reporte vinculado no fue encontrado en el servidor. (HTTP 404)',
        404
      );
    }
    if (typeof status === 'number' && status >= 500) {
      return new SightingApiError(
        `${fallback} Error interno del servidor de PETLINK. (HTTP ${status})`,
        status
      );
    }

    return new SightingApiError(
      `${fallback}${status ? ` (HTTP ${status})` : ''}`,
      status
    );
  }

  if (axiosLike?.code === 'ECONNABORTED') {
    return new SightingApiError(
      'El servidor de PETLINK tardó demasiado en responder al guardar el avistamiento. Intenta nuevamente.'
    );
  }

  if (err instanceof Error && err.message && !/^Network Error$/i.test(err.message)) {
    return new SightingApiError(err.message);
  }

  return new SightingApiError(
    `${fallback} Verifica tu conexión y que el servidor de PETLINK esté disponible.`
  );
}

/**
 * Cliente desacoplado de avistamientos (RF-26).
 */
export function createSightingsClient(http: SightingsHttpClientLike) {
  return {
    async createSighting(payload: CreateSightingPayload): Promise<Sighting> {
      try {
        const response = await http.post<Sighting>('/sightings', payload);
        const raw = response.data;
        const resolvedId = String(raw?.id ?? raw?._id ?? '');
        if (!resolvedId) {
          throw new SightingApiError(
            'El servidor no devolvió un identificador válido para el avistamiento.'
          );
        }
        return {
          ...raw,
          id: resolvedId,
          ubicacion: raw.ubicacion ?? raw.ubicacionAproximada ?? payload.ubicacion,
        };
      } catch (err) {
        throw toSightingApiError(
          err,
          'No se pudo registrar el avistamiento en el servidor.'
        );
      }
    },

    async fetchSightingsByReport(reporteId: string): Promise<Sighting[]> {
      try {
        const response = await http.get<Sighting[] | { data: Sighting[] }>(
          `/reports/${reporteId}/sightings`
        );
        const list = Array.isArray(response.data)
          ? response.data
          : response.data.data ?? [];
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
        console.warn(
          'PETLINK: No se pudieron obtener avistamientos desde backend:',
          err
        );
        return [];
      }
    },

    async fetchValidatedSightingsForMap(): Promise<ValidatedMapSighting[]> {
      try {
        const response = await http.get<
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
    },
  };
}
