import type {
  AiMatchByAttributesPayload,
  AiMatchByReportPayload,
  AiMatchSuggestionsRequest,
  AiMatchSuggestionsResponse,
  AiPetSex,
  AiReportType,
} from '../types/ai';

/**
 * Límites sincronizados con `MatchSuggestionsRequestDto` y `AiRateLimitGuard` en `backend/src/ai/`.
 */
export const AI_MATCH_LIMITS = {
  minLimit: 1,
  maxLimit: 10,
  defaultLimit: 5,
  maxDescriptionLength: 2000,
  requestTimeoutMs: 30000,
  defaultRetryAfterSeconds: 60,
} as const;

export const MONGO_OBJECT_ID_REGEX = /^[0-9a-f]{24}$/i;

const VALID_REPORT_TYPES: readonly AiReportType[] = ['PERDIDA', 'ENCONTRADA'];
const VALID_PET_SEX: readonly AiPetSex[] = ['MACHO', 'HEMBRA', 'DESCONOCIDO'];

export interface AiHttpRequestConfig {
  timeout?: number;
}

export interface AiHttpClientLike {
  post<T>(
    url: string,
    data?: unknown,
    config?: AiHttpRequestConfig
  ): Promise<{ data: T }>;
}

/**
 * Error tipado del módulo de sugerencias de IA.
 * Conserva `status` y `retryAfterSeconds` (cuando HTTP 429) sin aplicar fallbacks silenciosos.
 */
export class AiApiError extends Error {
  readonly status?: number;
  readonly retryAfterSeconds?: number;

  constructor(message: string, status?: number, retryAfterSeconds?: number) {
    super(message);
    this.name = 'AiApiError';
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function isValidMongoObjectId(id: string): boolean {
  return typeof id === 'string' && MONGO_OBJECT_ID_REGEX.test(id.trim());
}

/**
 * Verifica si un reporte del frontend cumple los criterios de elegibilidad del backend
 * (`backend/src/ai/ai.service.ts` líneas 71–97): ObjectId válido, publicación ACTIVO y caso abierto.
 */
export function isReportEligibleForAi(report: {
  id: string;
  kind?: string;
  estadoCaso?: string;
  estadoPublicacion?: string;
}): boolean {
  if (!isValidMongoObjectId(report.id)) return false;
  if (report.kind === 'sighting') return false;
  if (report.estadoCaso === 'REUNIDA_CON_SU_FAMILIA') return false;
  if (report.estadoPublicacion && report.estadoPublicacion !== 'ACTIVO') return false;
  return true;
}

function isByReportPayload(
  payload: AiMatchSuggestionsRequest
): payload is AiMatchByReportPayload {
  return 'reporteId' in payload && payload.reporteId !== undefined;
}

function validateLimit(limit?: number): number {
  if (limit === undefined) return AI_MATCH_LIMITS.defaultLimit;
  if (
    typeof limit !== 'number' ||
    !Number.isInteger(limit) ||
    limit < AI_MATCH_LIMITS.minLimit ||
    limit > AI_MATCH_LIMITS.maxLimit
  ) {
    throw new AiApiError(
      `El límite de sugerencias debe ser un número entero entre ${AI_MATCH_LIMITS.minLimit} y ${AI_MATCH_LIMITS.maxLimit}.`,
      400
    );
  }
  return limit;
}

/**
 * Valida y normaliza el payload de `POST /api/v1/ai/match-suggestions` antes de llamar al servidor.
 */
export function validateAiMatchPayload(
  payload: AiMatchSuggestionsRequest,
  nowMs: number = Date.now()
): AiMatchSuggestionsRequest {
  const limit = validateLimit(payload.limit);

  if (isByReportPayload(payload)) {
    const cleanId = typeof payload.reporteId === 'string' ? payload.reporteId.trim() : '';
    if (!isValidMongoObjectId(cleanId)) {
      throw new AiApiError(
        'El identificador del reporte no es válido (se requiere un ObjectId real de MongoDB; no aplica a reportes demo).',
        400
      );
    }
    return {
      reporteId: cleanId,
      limit,
    };
  }

  const attr = payload as AiMatchByAttributesPayload;

  if (!VALID_REPORT_TYPES.includes(attr.tipoReporte)) {
    throw new AiApiError(
      'tipoReporte debe ser PERDIDA o ENCONTRADA.',
      400
    );
  }

  const especie = typeof attr.mascota?.especie === 'string' ? attr.mascota.especie.trim() : '';
  if (!especie) {
    throw new AiApiError(
      'La especie de la mascota es obligatoria para generar sugerencias orientativas.',
      400
    );
  }

  if (
    attr.mascota?.sexo !== undefined &&
    !VALID_PET_SEX.includes(attr.mascota.sexo)
  ) {
    throw new AiApiError(
      'El sexo debe ser MACHO, HEMBRA o DESCONOCIDO.',
      400
    );
  }

  const coords = attr.ubicacion?.coordinates;
  if (!Array.isArray(coords) || coords.length !== 2) {
    throw new AiApiError(
      'Debes seleccionar una ubicación válida ([longitud, latitud]) en el mapa o mediante coordenadas.',
      400
    );
  }

  const [lng, lat] = coords;
  if (
    typeof lng !== 'number' ||
    typeof lat !== 'number' ||
    !Number.isFinite(lng) ||
    !Number.isFinite(lat) ||
    lng < -180 ||
    lng > 180 ||
    lat < -90 ||
    lat > 90
  ) {
    throw new AiApiError(
      'Las coordenadas de ubicación están fuera de rango válido (latitud [-90, 90], longitud [-180, 180]).',
      400
    );
  }

  if (lng === 0 && lat === 0) {
    throw new AiApiError(
      'Las coordenadas [0, 0] no representan una ubicación real válida. Selecciona un punto en el mapa.',
      400
    );
  }

  let normalizedDate: string | undefined;
  if (attr.fechaEvento !== undefined && attr.fechaEvento.trim() !== '') {
    const parsedTime = Date.parse(attr.fechaEvento);
    if (Number.isNaN(parsedTime)) {
      throw new AiApiError('fechaEvento debe ser una fecha válida en formato ISO.', 400);
    }
    // Margen de 5 minutos para tolerar pequeños desfases de reloj del navegador
    if (parsedTime > nowMs + 5 * 60 * 1000) {
      throw new AiApiError(
        'La fecha del evento no puede ser futura.',
        400
      );
    }
    normalizedDate = new Date(parsedTime).toISOString();
  }

  const trimmedDescription =
    typeof attr.descripcion === 'string' ? attr.descripcion.trim() : '';
  if (trimmedDescription.length > AI_MATCH_LIMITS.maxDescriptionLength) {
    throw new AiApiError(
      `La descripción no puede exceder ${AI_MATCH_LIMITS.maxDescriptionLength} caracteres.`,
      400
    );
  }

  const trimmedNombre = attr.mascota.nombre?.trim();
  const trimmedRaza = attr.mascota.raza?.trim();
  const trimmedColor = attr.mascota.color?.trim();
  const trimmedTamano = attr.mascota.tamano?.trim();
  const trimmedEdad = attr.mascota.edadAproximada?.trim();
  const trimmedTraits = attr.mascota.caracteristicasDistintivas?.trim();
  const trimmedRef = attr.ubicacion.referencia?.trim();

  return {
    tipoReporte: attr.tipoReporte,
    mascota: {
      especie,
      ...(trimmedNombre ? { nombre: trimmedNombre } : {}),
      ...(trimmedRaza ? { raza: trimmedRaza } : {}),
      ...(trimmedColor ? { color: trimmedColor } : {}),
      ...(trimmedTamano ? { tamano: trimmedTamano } : {}),
      ...(attr.mascota.sexo ? { sexo: attr.mascota.sexo } : {}),
      ...(trimmedEdad ? { edadAproximada: trimmedEdad } : {}),
      ...(trimmedTraits ? { caracteristicasDistintivas: trimmedTraits } : {}),
    },
    ubicacion: {
      type: 'Point',
      coordinates: [lng, lat],
      ...(trimmedRef ? { referencia: trimmedRef } : {}),
    },
    ...(normalizedDate ? { fechaEvento: normalizedDate } : {}),
    ...(trimmedDescription ? { descripcion: trimmedDescription } : {}),
    limit,
  };
}

/**
 * Extrae `retryAfterSeconds` de una respuesta HTTP 429:
 * 1) Primero `response.data.retryAfterSeconds` (emitido por `AiRateLimitGuard`).
 * 2) Luego cabecera `Retry-After` (insensible a mayúsculas/minúsculas).
 * 3) Fallback seguro (`60` s) si el proxy la omitió.
 */
export function extractRetryAfterSeconds(err: unknown): number {
  const axiosLike = err as {
    response?: {
      data?: { retryAfterSeconds?: unknown };
      headers?: Record<string, unknown> & { get?: (name: string) => unknown };
    };
  };

  const fromBody = Number(axiosLike?.response?.data?.retryAfterSeconds);
  if (Number.isFinite(fromBody) && fromBody > 0) {
    return Math.ceil(fromBody);
  }

  const headers = axiosLike?.response?.headers;
  if (headers) {
    let rawHeader: unknown;
    if (typeof headers.get === 'function') {
      rawHeader = headers.get('retry-after');
    }
    if (rawHeader === undefined) {
      const matchedKey = Object.keys(headers).find(
        (key) => key.toLowerCase() === 'retry-after'
      );
      if (matchedKey) rawHeader = headers[matchedKey];
    }

    const fromHeader = Number(rawHeader);
    if (Number.isFinite(fromHeader) && fromHeader > 0) {
      return Math.ceil(fromHeader);
    }
  }

  return AI_MATCH_LIMITS.defaultRetryAfterSeconds;
}

export function toAiApiError(err: unknown, fallback: string): AiApiError {
  if (err instanceof AiApiError) {
    return err;
  }

  const axiosLike = err as {
    response?: {
      status?: number;
      data?: { message?: string | string[]; retryAfterSeconds?: unknown };
      headers?: Record<string, unknown>;
    };
    code?: string;
    message?: string;
  };

  if (axiosLike?.response) {
    const status = axiosLike.response.status;
    const rawMsg = axiosLike.response.data?.message;
    const serverText = Array.isArray(rawMsg)
      ? rawMsg.filter((item) => typeof item === 'string' && item.trim()).join('. ')
      : typeof rawMsg === 'string'
      ? rawMsg.trim()
      : '';

    if (status === 429) {
      const retryAfterSeconds = extractRetryAfterSeconds(err);
      const msg =
        serverText ||
        `Has alcanzado el límite temporal de consultas de IA. Intenta nuevamente en ${retryAfterSeconds} segundos.`;
      return new AiApiError(`${msg} (HTTP 429)`, 429, retryAfterSeconds);
    }

    if (serverText) {
      return new AiApiError(`${serverText} (HTTP ${status ?? 'error'})`, status);
    }

    if (status === 401) {
      return new AiApiError(
        'Debes iniciar sesión para utilizar el asistente orientativo de IA. (HTTP 401)',
        401
      );
    }
    if (status === 403) {
      return new AiApiError(
        'No tienes permiso para realizar consultas de sugerencias de IA. (HTTP 403)',
        403
      );
    }
    if (status === 404) {
      return new AiApiError(
        'El reporte base no fue encontrado en el servidor. (HTTP 404)',
        404
      );
    }

    return new AiApiError(
      `${fallback}${status ? ` (HTTP ${status})` : ''}`,
      status
    );
  }

  if (axiosLike?.code === 'ECONNABORTED') {
    return new AiApiError(
      'El servicio de sugerencias de IA tardó demasiado en responder. Intenta nuevamente.'
    );
  }

  if (err instanceof Error && err.message && !/^Network Error$/i.test(err.message)) {
    return new AiApiError(err.message);
  }

  return new AiApiError(
    `${fallback} Verifica tu conexión y que el servidor de PETLINK esté disponible.`
  );
}

/**
 * Cliente desacoplado para `POST /api/v1/ai/match-suggestions`.
 */
export function createAiClient(http: AiHttpClientLike) {
  return {
    async requestAiMatchSuggestions(
      payload: AiMatchSuggestionsRequest
    ): Promise<AiMatchSuggestionsResponse> {
      const normalized = validateAiMatchPayload(payload);
      try {
        const response = await http.post<AiMatchSuggestionsResponse>(
          '/ai/match-suggestions',
          normalized,
          { timeout: AI_MATCH_LIMITS.requestTimeoutMs }
        );
        return response.data;
      } catch (err) {
        throw toAiApiError(
          err,
          'No se pudieron obtener sugerencias orientativas de coincidencia.'
        );
      }
    },
  };
}
