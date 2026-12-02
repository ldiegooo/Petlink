import type {
  AdoptionApplication,
  AdoptionApplicationStatus,
  AdoptionFollowUp,
  CreateAdoptionApplicationPayload,
  CreateAdoptionFollowUpPayload,
  MyAdoptionApplication,
  ReviewAdoptionApplicationPayload,
  ReviewableApplicationStatus,
  ShelterAdoptionApplication,
} from '../types/adoption';

/**
 * Límites de validación sincronizados con los DTOs del backend:
 * - CreateAdoptionApplicationDto
 * - ReviewAdoptionApplicationDto
 * - CreateAdoptionFollowUpDto
 * - adoption-photos.policy.ts
 */
export const ADOPTION_APPLICATION_LIMITS = {
  housingTypeMin: 3,
  housingTypeMax: 100,
  householdConditionsMin: 20,
  householdConditionsMax: 2000,
  petExperienceMin: 20,
  petExperienceMax: 2000,
  commitmentStatementMin: 20,
  commitmentStatementMax: 2000,
  reviewerNotesMax: 1500,
  followUpNotesMin: 10,
  followUpNotesMax: 2000,
  followUpMaxPhotos: 5,
} as const;

/**
 * Transiciones permitidas por `ALLOWED_APPLICATION_TRANSITIONS` en backend/src/adoptions/adoptions.service.ts.
 */
export const ALLOWED_APPLICATION_TRANSITIONS: Record<
  AdoptionApplicationStatus,
  readonly ReviewableApplicationStatus[]
> = {
  PENDIENTE: ['EN_REVISION', 'APROBADA', 'RECHAZADA', 'CANCELADA'],
  EN_REVISION: ['APROBADA', 'RECHAZADA', 'CANCELADA'],
  APROBADA: [],
  RECHAZADA: [],
  CANCELADA: [],
};

/**
 * Patrón exacto exigido por `backend/src/adoptions/adoption-photos.policy.ts`:
 * `adopciones-mascotas/<supabaseUid>/<uuid>.(jpg|png|webp)`
 */
export const ADOPTION_PHOTO_PATH_REGEX =
  /^adopciones-mascotas\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/i;

export interface HttpClientLike {
  get<T>(url: string): Promise<{ data: T }>;
  post<T>(url: string, data?: unknown): Promise<{ data: T }>;
  patch<T>(url: string, data?: unknown): Promise<{ data: T }>;
}

/**
 * Error tipado de la API de solicitudes y seguimientos de adopción.
 * Preserva el código HTTP real del backend (400, 401, 403, 404, 409, etc.)
 * sin aplicar fallbacks silenciosos ni datos ficticios.
 */
export class AdoptionApiError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'AdoptionApiError';
    this.status = status;
  }
}

export function isValidAdoptionPhotoPath(rawPath: string): boolean {
  if (typeof rawPath !== 'string') return false;
  const trimmed = rawPath.trim();
  if (
    !trimmed ||
    trimmed.includes('..') ||
    trimmed.includes('\\') ||
    /^[a-z]+:/i.test(trimmed)
  ) {
    return false;
  }
  return ADOPTION_PHOTO_PATH_REGEX.test(trimmed);
}

/**
 * Valida y normaliza `photoPaths` antes de enviarlo a `POST /adoptions/applications/:id/follow-ups`,
 * garantizando cumplimiento estricto con `adoption-photos.policy.ts`.
 */
export function validateFollowUpPhotoPaths(photoPaths?: string[]): string[] {
  if (!photoPaths || photoPaths.length === 0) {
    return [];
  }

  if (photoPaths.length > ADOPTION_APPLICATION_LIMITS.followUpMaxPhotos) {
    throw new AdoptionApiError(
      `Se permiten máximo ${ADOPTION_APPLICATION_LIMITS.followUpMaxPhotos} fotografías por registro de seguimiento.`,
      400
    );
  }

  const normalized: string[] = [];
  const seen = new Set<string>();

  for (const raw of photoPaths) {
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    if (!isValidAdoptionPhotoPath(trimmed)) {
      throw new AdoptionApiError(
        'Una de las rutas de fotografía no cumple el formato permitido (adopciones-mascotas/<uid>/<uuid>.jpg|png|webp).',
        400
      );
    }
    const key = trimmed.toLowerCase();
    if (seen.has(key)) {
      throw new AdoptionApiError(
        'No se permiten fotografías duplicadas en el mismo seguimiento.',
        400
      );
    }
    seen.add(key);
    normalized.push(trimmed);
  }

  return normalized;
}

/**
 * Extrae el mensaje real devuelto por NestJS (incluyendo arreglos de ValidationPipe)
 * y genera mensajes claros ante errores 400, 401, 403, 404, 409 o fallos de red.
 */
export function toAdoptionApiError(err: unknown, fallback: string): AdoptionApiError {
  if (err instanceof AdoptionApiError) {
    return err;
  }

  const axiosLike = err as {
    response?: {
      status?: number;
      data?: { message?: string | string[]; error?: string };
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

    if (serverText) {
      return new AdoptionApiError(`${serverText} (HTTP ${status ?? 'error'})`, status);
    }

    if (status === 401) {
      return new AdoptionApiError(
        'Tu sesión ha expirado o no has iniciado sesión. Inicia sesión nuevamente para continuar. (HTTP 401)',
        401
      );
    }
    if (status === 403) {
      return new AdoptionApiError(
        'No tienes permisos suficientes para realizar esta operación. (HTTP 403)',
        403
      );
    }
    if (status === 404) {
      return new AdoptionApiError(
        'El recurso solicitado no fue encontrado o ya no está disponible. (HTTP 404)',
        404
      );
    }
    if (status === 409) {
      return new AdoptionApiError(
        'La operación entra en conflicto con el estado actual de la solicitud o la mascota. (HTTP 409)',
        409
      );
    }

    return new AdoptionApiError(
      `${fallback}${status ? ` (HTTP ${status})` : ''}`,
      status
    );
  }

  if (axiosLike?.code === 'ECONNABORTED') {
    return new AdoptionApiError(
      'El servidor de PETLINK tardó demasiado en responder. Intenta nuevamente.'
    );
  }

  if (err instanceof Error && err.message && !/^Network Error$/i.test(err.message)) {
    return new AdoptionApiError(err.message);
  }

  return new AdoptionApiError(
    `${fallback} Verifica tu conexión y que el servidor de PETLINK esté disponible.`
  );
}

/**
 * Crea el cliente tipado para los 6 endpoints de S4-09 sin acoplar el transporte HTTP,
 * permitiendo pruebas unitarias aisladas en Node sin conectar a servicios externos.
 */
export function createAdoptionApplicationsClient(http: HttpClientLike) {
  return {
    /**
     * POST /api/v1/adoptions/:id/apply
     * Registra una solicitud privada de adopción responsable para una mascota DISPONIBLE.
     */
    async applyForAdoption(
      petId: string,
      payload: CreateAdoptionApplicationPayload
    ): Promise<AdoptionApplication> {
      try {
        const body: CreateAdoptionApplicationPayload = {
          housingType: payload.housingType.trim(),
          hasYard: Boolean(payload.hasYard),
          householdConditions: payload.householdConditions.trim(),
          petExperience: payload.petExperience.trim(),
          commitmentStatement: payload.commitmentStatement.trim(),
        };
        const response = await http.post<AdoptionApplication>(
          `/adoptions/${petId}/apply`,
          body
        );
        return response.data;
      } catch (err) {
        throw toAdoptionApiError(
          err,
          'No se pudo enviar tu solicitud de adopción.'
        );
      }
    },

    /**
     * GET /api/v1/adoptions/applications/my
     * Consulta las solicitudes de adopción propias del usuario autenticado.
     */
    async fetchMyAdoptionApplications(): Promise<MyAdoptionApplication[]> {
      try {
        const response = await http.get<MyAdoptionApplication[]>(
          '/adoptions/applications/my'
        );
        return Array.isArray(response.data) ? response.data : [];
      } catch (err) {
        throw toAdoptionApiError(
          err,
          'No se pudieron consultar tus solicitudes de adopción.'
        );
      }
    },

    /**
     * GET /api/v1/shelters/:id/applications
     * Listado privado de solicitudes recibidas por un refugio (Responsable Principal o ADMINISTRADOR).
     */
    async fetchShelterApplications(
      shelterId: string
    ): Promise<ShelterAdoptionApplication[]> {
      try {
        const response = await http.get<ShelterAdoptionApplication[]>(
          `/shelters/${shelterId}/applications`
        );
        return Array.isArray(response.data) ? response.data : [];
      } catch (err) {
        throw toAdoptionApiError(
          err,
          'No se pudieron consultar las solicitudes de adopción del refugio.'
        );
      }
    },

    /**
     * PATCH /api/v1/adoptions/applications/:id
     * Evaluación de solicitud por el Responsable Principal (RB-05, RB-22) o cancelación por el solicitante.
     */
    async reviewAdoptionApplication(
      applicationId: string,
      payload: ReviewAdoptionApplicationPayload
    ): Promise<AdoptionApplication> {
      try {
        const trimmedNotes = payload.reviewerNotes?.trim();
        const body: ReviewAdoptionApplicationPayload = {
          status: payload.status,
          ...(trimmedNotes ? { reviewerNotes: trimmedNotes } : {}),
        };
        const response = await http.patch<AdoptionApplication>(
          `/adoptions/applications/${applicationId}`,
          body
        );
        return response.data;
      } catch (err) {
        throw toAdoptionApiError(
          err,
          'No se pudo actualizar el estado de la solicitud de adopción.'
        );
      }
    },

    /**
     * POST /api/v1/adoptions/applications/:id/follow-ups
     * Registra un evento de seguimiento postadopción sobre una solicitud APROBADA (RF-12).
     */
    async createAdoptionFollowUp(
      applicationId: string,
      payload: CreateAdoptionFollowUpPayload
    ): Promise<AdoptionFollowUp> {
      try {
        const validatedPhotos = validateFollowUpPhotoPaths(payload.photoPaths);
        const body: CreateAdoptionFollowUpPayload = {
          notes: payload.notes.trim(),
          ...(validatedPhotos.length > 0 ? { photoPaths: validatedPhotos } : {}),
        };
        const response = await http.post<AdoptionFollowUp>(
          `/adoptions/applications/${applicationId}/follow-ups`,
          body
        );
        return response.data;
      } catch (err) {
        throw toAdoptionApiError(
          err,
          'No se pudo registrar el seguimiento postadopción.'
        );
      }
    },

    /**
     * GET /api/v1/adoptions/applications/:id/follow-ups
     * Consulta el historial de seguimiento postadopción (Responsable Principal, adoptante o ADMINISTRADOR).
     */
    async fetchAdoptionFollowUps(
      applicationId: string
    ): Promise<AdoptionFollowUp[]> {
      try {
        const response = await http.get<AdoptionFollowUp[]>(
          `/adoptions/applications/${applicationId}/follow-ups`
        );
        return Array.isArray(response.data) ? response.data : [];
      } catch (err) {
        throw toAdoptionApiError(
          err,
          'No se pudo consultar el historial de seguimiento postadopción.'
        );
      }
    },
  };
}
