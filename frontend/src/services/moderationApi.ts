import type {
  AbuseReportRecord,
  AbuseReportReviewStatus,
  AbuseReportsListResponse,
  AdminUnlawfulRemovalRecord,
  AdminUnlawfulRemovalsListResponse,
  CreateAbuseReportPayload,
  CreateUnlawfulRemovalPayload,
  ModerateAbuseReportPayload,
  ModerationGeoPoint,
  ReviewUnlawfulRemovalPayload,
  UnlawfulRemovalReporterListResponse,
  UnlawfulRemovalReporterStatus,
  UnlawfulRemovalReviewStatus,
} from '../types/moderation';

/**
 * Límites sincronizados con los DTOs y políticas del backend:
 * - CreateAbuseReportDto / ModerateAbuseReportDto
 * - CreateUnlawfulRemovalDto / ReviewUnlawfulRemovalDto
 * - moderation-evidence.policy.ts
 */
export const MODERATION_LIMITS = {
  abuseDescriptionMax: 2000,
  abuseSituationMax: 150,
  unlawfulDescriptionMax: 2000,
  accusedDescriptionMax: 1000,
  accusedUserIdMax: 100,
  observationsMax: 1500,
  minEvidences: 1,
  maxEvidences: 5,
} as const;

export const MODERATION_EVIDENCES_BUCKET = 'evidencias-denuncias';

export const MODERATION_EVIDENCE_BUCKETS = [
  MODERATION_EVIDENCES_BUCKET,
] as const;

export const ABUSE_REPORT_STATUSES: readonly AbuseReportReviewStatus[] = [
  'PENDIENTE',
  'EN_REVISION',
  'ATENDIDO',
  'DESCARTADO',
];

export const UNLAWFUL_REMOVAL_STATUSES: readonly UnlawfulRemovalReviewStatus[] = [
  'PENDIENTE',
  'EN_REVISION',
];

const MONGO_OBJECT_ID_REGEX = /^[0-9a-f]{24}$/i;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EVIDENCE_FILE_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp|pdf)$/i;

export interface ModerationHttpRequestConfig {
  params?: Record<string, unknown>;
}

export interface ModerationHttpClientLike {
  get<T>(url: string, config?: ModerationHttpRequestConfig): Promise<{ data: T }>;
  post<T>(url: string, data?: unknown): Promise<{ data: T }>;
  patch<T>(url: string, data?: unknown): Promise<{ data: T }>;
}

export interface ModerationSubmitOptions {
  /** UID de Supabase del denunciante: las evidencias deben estar en su carpeta. */
  ownerUid?: string;
}

export function isValidModerationObjectId(value: unknown): boolean {
  return typeof value === 'string' && MONGO_OBJECT_ID_REGEX.test(value.trim());
}

/**
 * Error tipado del módulo de moderación y denuncias.
 * Conserva código HTTP real del backend y jamás oculta fallos con datos mock.
 */
export class ModerationApiError extends Error {
  readonly status?: number;
  /** Mensajes individuales de `ValidationPipe` (400) cuando el backend devuelve un arreglo. */
  readonly details: string[];
  /** Código de error de red (p. ej. `ECONNABORTED`) cuando no hay respuesta HTTP. */
  readonly code?: string;

  constructor(
    message: string,
    status?: number,
    details: string[] = [],
    code?: string
  ) {
    super(message);
    this.name = 'ModerationApiError';
    this.status = status;
    this.details = details;
    this.code = code;
  }
}

/**
 * Replica `SupabaseJwtVerifier.resolveIssuer` del backend: solo HTTPS o
 * `http://localhost` / `http://127.0.0.1` para desarrollo local.
 */
function normalizeSupabaseOrigin(supabaseUrl?: string): string | null {
  if (!supabaseUrl || typeof supabaseUrl !== 'string') return null;
  const trimmed = supabaseUrl.trim();
  if (!trimmed || /[[\]]/.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    const isLocalDev =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    if (parsed.protocol !== 'https:' && !isLocalDev) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

function extractEvidenceObjectPath(
  candidate: string,
  allowedOrigin: string | null,
  ownerUid?: string
): { objectPath: string; isFullUrl: boolean; bucket: string } | null {
  const trimmed = candidate.trim();
  if (
    !trimmed ||
    trimmed.includes('..') ||
    trimmed.includes('\\') ||
    trimmed.includes('?') ||
    trimmed.includes('#') ||
    /[\u0000-\u001F\u007F]/.test(trimmed)
  ) {
    return null;
  }

  let objectPath = trimmed;
  let isFullUrl = false;

  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
    // Nunca se aceptan URLs públicas (`/storage/v1/object/public/`) para evidencias privadas
    if (!allowedOrigin) return null;
    const authPrefix = `${allowedOrigin}/storage/v1/object/authenticated/`;

    if (trimmed.startsWith(authPrefix)) {
      objectPath = trimmed.slice(authPrefix.length);
      isFullUrl = true;
    } else {
      return null;
    }
  }

  const segments = objectPath.split('/');
  if (segments.length !== 3) return null;

  const [bucket, ownerFolder, fileName] = segments;
  if (
    !(MODERATION_EVIDENCE_BUCKETS as readonly string[]).includes(bucket) ||
    !UUID_REGEX.test(ownerFolder) ||
    !EVIDENCE_FILE_REGEX.test(fileName)
  ) {
    return null;
  }
  // El backend exige que la carpeta sea exactamente el UID del denunciante autenticado.
  if (ownerUid !== undefined && ownerFolder !== ownerUid) {
    return null;
  }

  return { objectPath, isFullUrl, bucket };
}

/**
 * Valida que una referencia de evidencia cumpla `backend/src/reports/moderation-evidence.policy.ts`.
 * Rechaza esquemas peligrosos (`javascript:`, `data:`, `file:`), URLs públicas, dominios externos,
 * buckets no autorizados y traversal de rutas.
 */
export function isSafeEvidenceReference(
  value: string,
  supabaseUrl?: string
): boolean {
  if (typeof value !== 'string') return false;
  const origin = normalizeSupabaseOrigin(supabaseUrl);
  return extractEvidenceObjectPath(value, origin) !== null;
}

/**
 * Extrae la ruta canónica privada `evidencias-denuncias/<uid>/<uuid>.<ext>` para solicitar
 * una URL firmada temporal de corta duración (60 s) cuando el usuario está autorizado.
 */
export function extractPrivateModerationEvidencePath(
  value: string,
  supabaseUrl?: string
): string | null {
  if (typeof value !== 'string') return null;
  const origin = normalizeSupabaseOrigin(supabaseUrl);
  const parsed = extractEvidenceObjectPath(value, origin);
  return parsed ? parsed.objectPath : null;
}

/**
 * Las evidencias confidenciales de denuncias nunca deben exponerse ni abrirse mediante
 * URLs públicas o estáticas; siempre requieren URLs firmadas de corta duración (`getPrivateFileUrl`).
 */
export function resolveSafeEvidenceUrl(
  _value: string,
  _supabaseUrl?: string
): string | null {
  return null;
}

export function isPrivateModerationEvidencePath(
  value: string,
  supabaseUrl?: string
): boolean {
  return extractPrivateModerationEvidencePath(value, supabaseUrl) !== null;
}

/**
 * Valida 1..5 evidencias únicas conforme a `moderation-evidence.policy.ts` y normaliza
 * a rutas canónicas de almacenamiento privado (`evidencias-denuncias/<uid>/<uuid>.<ext>`).
 * Si se indica `ownerUid`, exige además que todas estén en la carpeta de ese usuario.
 */
export function validateModerationEvidences(
  evidencias: string[],
  supabaseUrl?: string,
  ownerUid?: string
): string[] {
  if (ownerUid !== undefined && !UUID_REGEX.test(ownerUid)) {
    throw new ModerationApiError('Identidad de usuario inválida para adjuntar evidencias.', 400);
  }
  if (!Array.isArray(evidencias)) {
    throw new ModerationApiError(
      'Las evidencias deben enviarse como una lista de archivos válidos.',
      400
    );
  }
  if (
    evidencias.length < MODERATION_LIMITS.minEvidences ||
    evidencias.length > MODERATION_LIMITS.maxEvidences
  ) {
    throw new ModerationApiError(
      `Debes adjuntar entre ${MODERATION_LIMITS.minEvidences} y ${MODERATION_LIMITS.maxEvidences} evidencias válidas.`,
      400
    );
  }

  const origin = normalizeSupabaseOrigin(supabaseUrl);
  const normalized: string[] = [];
  const seen = new Set<string>();

  for (const item of evidencias) {
    if (typeof item !== 'string') {
      throw new ModerationApiError('Una de las evidencias tiene formato inválido.', 400);
    }
    const parsed = extractEvidenceObjectPath(item, origin, ownerUid);
    if (!parsed) {
      throw new ModerationApiError(
        'Cada evidencia debe almacenarse en tu carpeta privada del bucket evidencias-denuncias sin utilizar URLs públicas.',
        400
      );
    }
    const key = parsed.objectPath.toLowerCase();
    if (seen.has(key)) {
      throw new ModerationApiError(
        'No se permiten evidencias duplicadas en la misma denuncia.',
        400
      );
    }
    seen.add(key);
    normalized.push(parsed.objectPath);
  }

  return normalized;
}

export function validateModerationLocation(
  ubicacion: ModerationGeoPoint
): ModerationGeoPoint {
  const coords = ubicacion?.coordinates;
  if (!Array.isArray(coords) || coords.length !== 2) {
    throw new ModerationApiError(
      'Debes seleccionar una ubicación válida ([longitud, latitud]) en el mapa.',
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
    throw new ModerationApiError(
      'Las coordenadas de ubicación están fuera de rango válido (latitud [-90, 90], longitud [-180, 180]).',
      400
    );
  }
  if (lng === 0 && lat === 0) {
    throw new ModerationApiError(
      'Las coordenadas [0, 0] no son una ubicación válida. Selecciona un punto en el mapa.',
      400
    );
  }

  const trimmedRef = ubicacion.referencia?.trim();
  return {
    type: 'Point',
    coordinates: [lng, lat],
    ...(trimmedRef ? { referencia: trimmedRef } : {}),
  };
}

function validatePastOrPresentIsoDate(
  rawDate: string,
  fieldLabel: string,
  nowMs: number = Date.now()
): string {
  const parsed = Date.parse(rawDate);
  if (Number.isNaN(parsed)) {
    throw new ModerationApiError(`${fieldLabel} debe ser una fecha válida en formato ISO.`, 400);
  }
  if (parsed > nowMs + 5 * 60 * 1000) {
    throw new ModerationApiError(`${fieldLabel} no puede ser una fecha futura.`, 400);
  }
  return new Date(parsed).toISOString();
}

export type AbuseReportDetailsInput = Omit<CreateAbuseReportPayload, 'evidencias'>;
export type UnlawfulRemovalDetailsInput = Omit<CreateUnlawfulRemovalPayload, 'evidencias'>;

/**
 * Valida los campos de texto, fecha y ubicación de una denuncia de maltrato
 * (sin evidencias). Permite validar el formulario ANTES de subir archivos a Storage.
 */
export function validateAbuseReportDetails(
  payload: AbuseReportDetailsInput,
  nowMs: number = Date.now()
): AbuseReportDetailsInput {
  const descripcion = typeof payload.descripcion === 'string' ? payload.descripcion.trim() : '';
  if (!descripcion) {
    throw new ModerationApiError('La descripción de la denuncia es obligatoria.', 400);
  }
  if (descripcion.length > MODERATION_LIMITS.abuseDescriptionMax) {
    throw new ModerationApiError(
      `La descripción no puede exceder ${MODERATION_LIMITS.abuseDescriptionMax} caracteres.`,
      400
    );
  }

  const tipoSituacion =
    typeof payload.tipoSituacion === 'string' ? payload.tipoSituacion.trim() : '';
  if (tipoSituacion.length > MODERATION_LIMITS.abuseSituationMax) {
    throw new ModerationApiError(
      `El tipo de situación no puede exceder ${MODERATION_LIMITS.abuseSituationMax} caracteres.`,
      400
    );
  }

  const ubicacion = validateModerationLocation(payload.ubicacion);

  const fechaReporte =
    payload.fechaReporte && payload.fechaReporte.trim() !== ''
      ? validatePastOrPresentIsoDate(payload.fechaReporte, 'La fecha del reporte', nowMs)
      : undefined;

  return {
    descripcion,
    ...(tipoSituacion ? { tipoSituacion } : {}),
    ubicacion,
    ...(fechaReporte ? { fechaReporte } : {}),
  };
}

export interface AbuseReportFormInput {
  descripcion: string;
  tipoSituacion: string;
  fechaReporte: string;
  /** Coordenadas Leaflet `[lat, lng]` seleccionadas en el mapa, o `null`. */
  position: [number, number] | null;
  referencia: string;
  filesCount: number;
  nowMs?: number;
}

export interface AbuseReportFormFieldErrors {
  descripcion?: string;
  tipoSituacion?: string;
  fechaReporte?: string;
  ubicacion?: string;
  evidencias?: string;
}

export type AbuseReportFormValidationResult =
  | {
      ok: true;
      details: AbuseReportDetailsInput;
      fieldErrors: AbuseReportFormFieldErrors;
      errorMessage: null;
      errorDetails: string[];
    }
  | {
      ok: false;
      fieldErrors: AbuseReportFormFieldErrors;
      errorMessage: string;
      errorDetails: string[];
    };

/**
 * Valida integralmente todos los campos del formulario de denuncia de maltrato animal
 * antes de subir evidencias a Supabase Storage, devolviendo errores comprensibles
 * por campo y un resumen general.
 */
export function validateAbuseReportFormInput(
  input: AbuseReportFormInput
): AbuseReportFormValidationResult {
  const nowMs = input.nowMs ?? Date.now();
  const fieldErrors: AbuseReportFormFieldErrors = {};

  const trimmedDesc = typeof input.descripcion === 'string' ? input.descripcion.trim() : '';
  if (!trimmedDesc) {
    fieldErrors.descripcion = 'La descripción de los hechos es obligatoria.';
  } else if (trimmedDesc.length > MODERATION_LIMITS.abuseDescriptionMax) {
    fieldErrors.descripcion = `La descripción no puede exceder ${MODERATION_LIMITS.abuseDescriptionMax} caracteres.`;
  }

  const trimmedSituation =
    typeof input.tipoSituacion === 'string' ? input.tipoSituacion.trim() : '';
  if (trimmedSituation.length > MODERATION_LIMITS.abuseSituationMax) {
    fieldErrors.tipoSituacion = `El tipo de situación no puede exceder ${MODERATION_LIMITS.abuseSituationMax} caracteres.`;
  }

  let normalizedIsoDate: string | undefined;
  const trimmedDate = typeof input.fechaReporte === 'string' ? input.fechaReporte.trim() : '';
  if (trimmedDate) {
    const parsedDate = new Date(trimmedDate);
    const parsedMs = parsedDate.getTime();
    if (Number.isNaN(parsedMs)) {
      fieldErrors.fechaReporte = 'Ingresa una fecha y hora válidas para el hecho.';
    } else if (parsedMs > nowMs + 5 * 60 * 1000) {
      fieldErrors.fechaReporte = 'La fecha del hecho no puede ser una fecha futura.';
    } else {
      normalizedIsoDate = parsedDate.toISOString();
    }
  }

  if (!input.position) {
    fieldErrors.ubicacion =
      'Debes seleccionar en el mapa el punto aproximado donde ocurrieron los hechos.';
  } else {
    try {
      validateModerationLocation({
        type: 'Point',
        coordinates: [input.position[1], input.position[0]],
        referencia: input.referencia.trim() || undefined,
      });
    } catch (err) {
      fieldErrors.ubicacion =
        err instanceof Error
          ? err.message
          : 'Selecciona una ubicación válida dentro del mapa.';
    }
  }

  if (
    input.filesCount < MODERATION_LIMITS.minEvidences ||
    input.filesCount > MODERATION_LIMITS.maxEvidences
  ) {
    fieldErrors.evidencias = `Debes adjuntar entre ${MODERATION_LIMITS.minEvidences} y ${MODERATION_LIMITS.maxEvidences} evidencias fotográficas.`;
  }

  const errorDetails = [
    fieldErrors.tipoSituacion,
    fieldErrors.descripcion,
    fieldErrors.fechaReporte,
    fieldErrors.ubicacion,
    fieldErrors.evidencias,
  ].filter((msg): msg is string => Boolean(msg));

  if (errorDetails.length > 0 || !input.position) {
    const errorMessage =
      errorDetails.length === 1
        ? errorDetails[0]
        : 'Revisa y completa los campos obligatorios antes de enviar la denuncia.';
    return {
      ok: false,
      fieldErrors,
      errorMessage,
      errorDetails,
    };
  }

  try {
    const details = validateAbuseReportDetails(
      {
        descripcion: trimmedDesc,
        tipoSituacion: trimmedSituation || undefined,
        fechaReporte: normalizedIsoDate,
        ubicacion: {
          type: 'Point',
          // Conversión obligatoria Leaflet [lat, lng] -> GeoJSON [lng, lat]
          coordinates: [input.position[1], input.position[0]],
          referencia: input.referencia.trim() || undefined,
        },
      },
      nowMs
    );

    return {
      ok: true,
      details,
      fieldErrors: {},
      errorMessage: null,
      errorDetails: [],
    };
  } catch (err) {
    const message =
      err instanceof ModerationApiError || err instanceof Error
        ? err.message
        : 'Revisa los datos de la denuncia antes de enviar.';
    const details =
      err instanceof ModerationApiError && err.details.length > 0
        ? err.details
        : [message];
    return {
      ok: false,
      fieldErrors,
      errorMessage: message,
      errorDetails: details,
    };
  }
}

export function validateCreateAbuseReportPayload(
  payload: CreateAbuseReportPayload,
  supabaseUrl?: string,
  nowMs: number = Date.now(),
  ownerUid?: string
): CreateAbuseReportPayload {
  const details = validateAbuseReportDetails(payload, nowMs);
  const evidencias = validateModerationEvidences(payload.evidencias, supabaseUrl, ownerUid);
  return { ...details, evidencias };
}

export function validateCreateUnlawfulRemovalPayload(
  payload: CreateUnlawfulRemovalPayload,
  supabaseUrl?: string,
  nowMs: number = Date.now(),
  ownerUid?: string
): CreateUnlawfulRemovalPayload {
  const details = validateUnlawfulRemovalDetails(payload, nowMs);
  const evidencias = validateModerationEvidences(payload.evidencias, supabaseUrl, ownerUid);
  return { ...details, evidencias };
}

/**
 * Valida persona señalada, descripción, fecha del evento y ubicación de una
 * denuncia por retiro indebido (sin evidencias).
 */
export function validateUnlawfulRemovalDetails(
  payload: UnlawfulRemovalDetailsInput,
  nowMs: number = Date.now()
): UnlawfulRemovalDetailsInput {
  const personaDesc =
    typeof payload.personaSenalada?.descripcion === 'string'
      ? payload.personaSenalada.descripcion.trim()
      : '';
  if (!personaDesc) {
    throw new ModerationApiError(
      'La descripción o referencia de la persona señalada es obligatoria.',
      400
    );
  }
  if (personaDesc.length > MODERATION_LIMITS.accusedDescriptionMax) {
    throw new ModerationApiError(
      `La descripción de la persona señalada no puede exceder ${MODERATION_LIMITS.accusedDescriptionMax} caracteres.`,
      400
    );
  }

  const accusedUserId =
    typeof payload.personaSenalada?.usuarioId === 'string'
      ? payload.personaSenalada.usuarioId.trim()
      : '';
  if (accusedUserId.length > MODERATION_LIMITS.accusedUserIdMax) {
    throw new ModerationApiError(
      `El identificador de la persona señalada no puede exceder ${MODERATION_LIMITS.accusedUserIdMax} caracteres.`,
      400
    );
  }

  const descripcion = typeof payload.descripcion === 'string' ? payload.descripcion.trim() : '';
  if (!descripcion) {
    throw new ModerationApiError('La descripción del hecho es obligatoria.', 400);
  }
  if (descripcion.length > MODERATION_LIMITS.unlawfulDescriptionMax) {
    throw new ModerationApiError(
      `La descripción del hecho no puede exceder ${MODERATION_LIMITS.unlawfulDescriptionMax} caracteres.`,
      400
    );
  }

  if (!payload.fechaEvento || !payload.fechaEvento.trim()) {
    throw new ModerationApiError('La fecha del evento es obligatoria.', 400);
  }
  const fechaEvento = validatePastOrPresentIsoDate(
    payload.fechaEvento,
    'La fecha del evento',
    nowMs
  );

  const ubicacion = validateModerationLocation(payload.ubicacion);

  return {
    personaSenalada: {
      ...(accusedUserId ? { usuarioId: accusedUserId } : {}),
      descripcion: personaDesc,
    },
    descripcion,
    fechaEvento,
    ubicacion,
  };
}

export interface SubmitWithEvidencesParams<TFile, TResult> {
  files: readonly TFile[];
  upload: (file: TFile) => Promise<{ path: string }>;
  cleanup: (paths: string[]) => Promise<void>;
  submit: (paths: string[]) => Promise<TResult>;
}

/**
 * Orquesta la subida real de 1..5 evidencias y el `POST` de la denuncia.
 * Si falla cualquier subida o el `POST`, elimina los objetos ya subidos
 * (`removeOwnObjects`) y relanza el error original sin ocultarlo.
 */
export async function submitWithUploadedEvidences<TFile, TResult>(
  params: SubmitWithEvidencesParams<TFile, TResult>
): Promise<TResult> {
  const { files, upload, cleanup, submit } = params;
  if (
    files.length < MODERATION_LIMITS.minEvidences ||
    files.length > MODERATION_LIMITS.maxEvidences
  ) {
    throw new ModerationApiError(
      `Debes adjuntar entre ${MODERATION_LIMITS.minEvidences} y ${MODERATION_LIMITS.maxEvidences} evidencias.`,
      400
    );
  }

  const uploaded: string[] = [];
  const safeCleanup = async () => {
    if (uploaded.length === 0) return;
    try {
      await cleanup([...uploaded]);
    } catch (cleanupErr) {
      console.warn('PETLINK: no se pudieron limpiar evidencias huérfanas:', cleanupErr);
    }
  };

  try {
    for (const file of files) {
      const { path } = await upload(file);
      uploaded.push(path);
    }
  } catch (uploadErr) {
    await safeCleanup();
    throw uploadErr;
  }

  try {
    return await submit([...uploaded]);
  } catch (submitErr) {
    await safeCleanup();
    throw submitErr;
  }
}

export function toModerationApiError(err: unknown, fallback: string): ModerationApiError {
  if (err instanceof ModerationApiError) {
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
    const details = Array.isArray(rawMsg)
      ? rawMsg
          .filter((item): item is string => typeof item === 'string' && item.trim() !== '')
          .map((item) => item.trim())
      : [];
    const serverText = Array.isArray(rawMsg)
      ? details.join('. ')
      : typeof rawMsg === 'string'
      ? rawMsg.trim()
      : '';

    if (serverText) {
      return new ModerationApiError(`${serverText} (HTTP ${status ?? 'error'})`, status, details);
    }

    if (status === 400) {
      return new ModerationApiError(
        'Los datos enviados no son válidos. Revisa el formulario. (HTTP 400)',
        400
      );
    }
    if (status === 401) {
      return new ModerationApiError(
        'Debes iniciar sesión para registrar o consultar denuncias. (HTTP 401)',
        401
      );
    }
    if (status === 403) {
      return new ModerationApiError(
        'No tienes permisos para realizar esta acción de moderación. (HTTP 403)',
        403
      );
    }
    if (status === 404) {
      return new ModerationApiError(
        'La denuncia solicitada no fue encontrada. (HTTP 404)',
        404
      );
    }
    if (status === 409) {
      return new ModerationApiError(
        'La operación entra en conflicto con el estado actual de la denuncia. (HTTP 409)',
        409
      );
    }
    if (typeof status === 'number' && status >= 500) {
      return new ModerationApiError(
        `${fallback} Error interno del servidor de PETLINK. (HTTP ${status})`,
        status
      );
    }

    return new ModerationApiError(
      `${fallback}${status ? ` (HTTP ${status})` : ''}`,
      status
    );
  }

  if (axiosLike?.code === 'ECONNABORTED') {
    return new ModerationApiError(
      'El servidor de PETLINK tardó demasiado en responder. Intenta nuevamente.',
      undefined,
      [],
      'ECONNABORTED'
    );
  }

  if (err instanceof Error && err.message && !/^Network Error$/i.test(err.message)) {
    return new ModerationApiError(err.message);
  }

  return new ModerationApiError(
    `${fallback} Verifica tu conexión y que el servidor de PETLINK esté disponible.`
  );
}

/**
 * Cliente desacoplado para los 9 endpoints de S4-10 (maltrato y retiros indebidos).
 */
export function createModerationClient(
  http: ModerationHttpClientLike,
  supabaseUrl?: string
) {
  return {
    // ─── Endpoints ciudadanos ────────────────────────────────────────────────

    async createAbuseReport(
      payload: CreateAbuseReportPayload,
      options: ModerationSubmitOptions = {}
    ): Promise<AbuseReportRecord> {
      const normalized = validateCreateAbuseReportPayload(
        payload,
        supabaseUrl,
        Date.now(),
        options.ownerUid
      );
      try {
        const response = await http.post<AbuseReportRecord>(
          '/reports/abuse',
          normalized
        );
        return response.data;
      } catch (err) {
        throw toModerationApiError(err, 'No se pudo registrar la denuncia de maltrato.');
      }
    },

    async fetchMyAbuseReports(): Promise<AbuseReportsListResponse> {
      try {
        const response = await http.get<AbuseReportsListResponse>(
          '/reports/abuse/mine'
        );
        const data = Array.isArray(response.data?.data) ? response.data.data : [];
        return {
          data,
          meta: {
            total:
              typeof response.data?.meta?.total === 'number'
                ? response.data.meta.total
                : data.length,
          },
        };
      } catch (err) {
        throw toModerationApiError(
          err,
          'No se pudieron consultar tus denuncias de maltrato.'
        );
      }
    },

    async createUnlawfulRemovalReport(
      payload: CreateUnlawfulRemovalPayload,
      options: ModerationSubmitOptions = {}
    ): Promise<UnlawfulRemovalReporterStatus> {
      const normalized = validateCreateUnlawfulRemovalPayload(
        payload,
        supabaseUrl,
        Date.now(),
        options.ownerUid
      );
      try {
        const response = await http.post<UnlawfulRemovalReporterStatus>(
          '/reports/unlawful-removal',
          normalized
        );
        return response.data;
      } catch (err) {
        throw toModerationApiError(
          err,
          'No se pudo registrar la denuncia por retiro indebido.'
        );
      }
    },

    async fetchMyUnlawfulRemovalReports(): Promise<UnlawfulRemovalReporterListResponse> {
      try {
        const response = await http.get<UnlawfulRemovalReporterListResponse>(
          '/reports/unlawful-removal/mine'
        );
        const data = Array.isArray(response.data?.data) ? response.data.data : [];
        return {
          data,
          meta: {
            total:
              typeof response.data?.meta?.total === 'number'
                ? response.data.meta.total
                : data.length,
          },
        };
      } catch (err) {
        throw toModerationApiError(
          err,
          'No se pudieron consultar tus denuncias por retiro indebido.'
        );
      }
    },

    async fetchUnlawfulRemovalStatus(
      reportId: string
    ): Promise<UnlawfulRemovalReporterStatus> {
      const cleanId = typeof reportId === 'string' ? reportId.trim() : '';
      if (!MONGO_OBJECT_ID_REGEX.test(cleanId)) {
        throw new ModerationApiError(
          'El identificador de la denuncia no es un ObjectId válido.',
          400
        );
      }
      try {
        const response = await http.get<UnlawfulRemovalReporterStatus>(
          `/reports/unlawful-removal/${cleanId}/status`
        );
        return response.data;
      } catch (err) {
        throw toModerationApiError(
          err,
          'No se pudo consultar el estado actualizado de la denuncia.'
        );
      }
    },

    // ─── Endpoints administrativos (ADMINISTRADOR) ───────────────────────────

    async fetchAdminAbuseReports(
      status?: AbuseReportReviewStatus
    ): Promise<AbuseReportsListResponse> {
      if (status !== undefined && !ABUSE_REPORT_STATUSES.includes(status)) {
        throw new ModerationApiError(
          'Estado de filtro inválido para denuncias de maltrato.',
          400
        );
      }
      try {
        const response = await http.get<AbuseReportsListResponse>(
          '/admin/abuse-reports',
          status ? { params: { status } } : undefined
        );
        const data = Array.isArray(response.data?.data) ? response.data.data : [];
        return {
          data,
          meta: {
            total:
              typeof response.data?.meta?.total === 'number'
                ? response.data.meta.total
                : data.length,
          },
        };
      } catch (err) {
        throw toModerationApiError(
          err,
          'No se pudieron consultar las denuncias de maltrato.'
        );
      }
    },

    async reviewAdminAbuseReport(
      reportId: string,
      payload: ModerateAbuseReportPayload
    ): Promise<AbuseReportRecord> {
      const cleanId = typeof reportId === 'string' ? reportId.trim() : '';
      if (!MONGO_OBJECT_ID_REGEX.test(cleanId)) {
        throw new ModerationApiError(
          'El identificador de la denuncia de maltrato no es un ObjectId válido.',
          400
        );
      }
      if (!ABUSE_REPORT_STATUSES.includes(payload.estadoRevision)) {
        throw new ModerationApiError(
          'estadoRevision debe ser PENDIENTE, EN_REVISION, ATENDIDO o DESCARTADO.',
          400
        );
      }
      const trimmedObs =
        typeof payload.observaciones === 'string' ? payload.observaciones.trim() : '';
      if (trimmedObs.length > MODERATION_LIMITS.observationsMax) {
        throw new ModerationApiError(
          `Las observaciones no pueden exceder ${MODERATION_LIMITS.observationsMax} caracteres.`,
          400
        );
      }
      try {
        const body: ModerateAbuseReportPayload = {
          estadoRevision: payload.estadoRevision,
          ...(trimmedObs ? { observaciones: trimmedObs } : {}),
        };
        const response = await http.patch<AbuseReportRecord>(
          `/admin/abuse-reports/${cleanId}/review`,
          body
        );
        return response.data;
      } catch (err) {
        throw toModerationApiError(
          err,
          'No se pudo actualizar la moderación de la denuncia de maltrato.'
        );
      }
    },

    async fetchAdminUnlawfulRemovals(
      status?: UnlawfulRemovalReviewStatus
    ): Promise<AdminUnlawfulRemovalsListResponse> {
      if (status !== undefined && !UNLAWFUL_REMOVAL_STATUSES.includes(status)) {
        throw new ModerationApiError(
          'status debe ser PENDIENTE o EN_REVISION.',
          400
        );
      }
      try {
        const response = await http.get<AdminUnlawfulRemovalsListResponse>(
          '/admin/unlawful-removals',
          status ? { params: { status } } : undefined
        );
        const data = Array.isArray(response.data?.data) ? response.data.data : [];
        return {
          data,
          meta: {
            total:
              typeof response.data?.meta?.total === 'number'
                ? response.data.meta.total
                : data.length,
          },
        };
      } catch (err) {
        throw toModerationApiError(
          err,
          'No se pudieron consultar las denuncias por retiro indebido.'
        );
      }
    },

    async reviewAdminUnlawfulRemoval(
      reportId: string,
      payload: ReviewUnlawfulRemovalPayload
    ): Promise<AdminUnlawfulRemovalRecord> {
      const cleanId = typeof reportId === 'string' ? reportId.trim() : '';
      if (!MONGO_OBJECT_ID_REGEX.test(cleanId)) {
        throw new ModerationApiError(
          'El identificador de la denuncia no es un ObjectId válido.',
          400
        );
      }
      if (!UNLAWFUL_REMOVAL_STATUSES.includes(payload.estadoRevision)) {
        throw new ModerationApiError(
          'estadoRevision debe ser estrictamente PENDIENTE o EN_REVISION (Decisión Pendiente 2 ERS 2.2).',
          400
        );
      }
      const trimmedObs =
        typeof payload.observaciones === 'string' ? payload.observaciones.trim() : '';
      if (trimmedObs.length > MODERATION_LIMITS.observationsMax) {
        throw new ModerationApiError(
          `Las observaciones no pueden exceder ${MODERATION_LIMITS.observationsMax} caracteres.`,
          400
        );
      }
      try {
        const body: ReviewUnlawfulRemovalPayload = {
          estadoRevision: payload.estadoRevision,
          ...(trimmedObs ? { observaciones: trimmedObs } : {}),
        };
        const response = await http.patch<AdminUnlawfulRemovalRecord>(
          `/admin/unlawful-removals/${cleanId}/review`,
          body
        );
        return response.data;
      } catch (err) {
        throw toModerationApiError(
          err,
          'No se pudo actualizar el estado de revisión de la denuncia por retiro indebido.'
        );
      }
    },
  };
}
