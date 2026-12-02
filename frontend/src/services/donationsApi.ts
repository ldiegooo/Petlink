import type {
  CreateDonationCheckoutPayload,
  DonationCheckoutResponse,
  DonationReturnOutcome,
  MyDonation,
  ShelterDonation,
} from '../types/donation';

/**
 * Límites sincronizados con `CreateDonationCheckoutDto` en backend/src/donations/dto/create-donation-checkout.dto.ts.
 */
export const DONATION_LIMITS = {
  minAmountMxn: 20,
  maxAmountMxn: 100000,
  maxDecimalPlaces: 2,
  maxMessageLength: 200,
  checkoutTimeoutMs: 45000,
} as const;

export const DONATION_SUGGESTED_AMOUNTS = [50, 100, 250, 500] as const;

/**
 * UUID v4 estricto (alineado con `@IsUUID('4')` en CreateDonationCheckoutDto).
 */
export const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Hostnames oficiales permitidos para redirección segura a Mercado Pago (HTTPS obligatorio).
 */
const MERCADO_PAGO_HOSTNAME_REGEX =
  /^(?:[a-z0-9-]+\.)*mercadopago\.(?:com|com\.[a-z]{2}|cl|co|pe|uy|mx|ar|br)$/i;

export interface DonationsHttpRequestConfig {
  timeout?: number;
}

export interface DonationsHttpClientLike {
  get<T>(url: string, config?: DonationsHttpRequestConfig): Promise<{ data: T }>;
  post<T>(
    url: string,
    data?: unknown,
    config?: DonationsHttpRequestConfig
  ): Promise<{ data: T }>;
}

/**
 * Error tipado del módulo de donaciones. Preserva código HTTP real del backend
 * y jamás aplica fallbacks silenciosos ni datos simulados.
 */
export class DonationApiError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'DonationApiError';
    this.status = status;
  }
}

export function isValidUuidV4(value: string): boolean {
  return typeof value === 'string' && UUID_V4_REGEX.test(value.trim());
}

/**
 * Convierte `amount` (`Decimal` serializado como string o number) a número finito.
 */
export function parseDonationAmount(raw: string | number): number {
  const num = typeof raw === 'number' ? raw : Number(String(raw).trim());
  return Number.isFinite(num) ? num : 0;
}

export function formatMxnAmount(raw: string | number, currency = 'MXN'): string {
  const amount = parseDonationAmount(raw);
  try {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: currency || 'MXN',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `$${amount.toFixed(2)} ${currency || 'MXN'}`;
  }
}

/**
 * Verifica que un número tenga como máximo 2 decimales (evitando falsos negativos de punto flotante).
 */
export function hasAtMostTwoDecimals(value: number): boolean {
  if (!Number.isFinite(value)) return false;
  return Math.abs(value * 100 - Math.round(value * 100)) < 1e-8;
}

/**
 * Valida y normaliza el payload de `POST /api/v1/donations/checkout` antes de tocar la red.
 */
export function validateDonationCheckoutPayload(
  payload: CreateDonationCheckoutPayload
): CreateDonationCheckoutPayload {
  const shelterId = typeof payload.shelterId === 'string' ? payload.shelterId.trim() : '';
  if (!isValidUuidV4(shelterId)) {
    throw new DonationApiError(
      'Debes seleccionar un refugio verificado válido (identificador UUID v4).',
      400
    );
  }

  const amount = Number(payload.amount);
  if (!Number.isFinite(amount)) {
    throw new DonationApiError('Ingresa un monto de donación válido.', 400);
  }
  if (!hasAtMostTwoDecimals(amount)) {
    throw new DonationApiError(
      'El monto de donación puede tener como máximo 2 decimales.',
      400
    );
  }
  if (amount < DONATION_LIMITS.minAmountMxn) {
    throw new DonationApiError(
      `El monto mínimo de donación es de $${DONATION_LIMITS.minAmountMxn} MXN.`,
      400
    );
  }
  if (amount > DONATION_LIMITS.maxAmountMxn) {
    throw new DonationApiError(
      `El monto máximo por donación es de $${DONATION_LIMITS.maxAmountMxn.toLocaleString('es-MX')} MXN.`,
      400
    );
  }

  const trimmedMessage =
    typeof payload.message === 'string' ? payload.message.trim() : '';
  if (trimmedMessage.length > DONATION_LIMITS.maxMessageLength) {
    throw new DonationApiError(
      `El mensaje de apoyo no puede exceder ${DONATION_LIMITS.maxMessageLength} caracteres.`,
      400
    );
  }

  return {
    shelterId,
    amount: Math.round(amount * 100) / 100,
    ...(trimmedMessage ? { message: trimmedMessage } : {}),
  };
}

/**
 * Selecciona y valida la URL de checkout devuelta por el backend:
 * - Prioriza `checkoutUrl` (ya elegida según NODE_ENV en `donations.service.ts`),
 *   con respaldo en `initPoint` y `sandboxInitPoint`.
 * - Exige estrictamente `protocol === 'https:'` y hostname oficial de Mercado Pago.
 */
export function resolveSafeCheckoutUrl(
  response: Partial<DonationCheckoutResponse> | null | undefined
): string {
  const candidates = [
    response?.checkoutUrl,
    response?.initPoint,
    response?.sandboxInitPoint,
  ];

  const rawUrl = candidates.find(
    (item): item is string => typeof item === 'string' && item.trim().length > 0
  );

  if (!rawUrl) {
    throw new DonationApiError(
      'El servidor no devolvió una URL de pago de Mercado Pago. Intenta nuevamente.'
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new DonationApiError(
      'La URL de checkout devuelta por el servidor no tiene un formato válido.'
    );
  }

  if (parsed.protocol !== 'https:') {
    throw new DonationApiError(
      'Por seguridad, solo se permite redirigir a direcciones HTTPS de Mercado Pago.'
    );
  }

  if (!MERCADO_PAGO_HOSTNAME_REGEX.test(parsed.hostname)) {
    throw new DonationApiError(
      'La URL de checkout recibida no pertenece a un dominio oficial de Mercado Pago.'
    );
  }

  return parsed.toString();
}

/**
 * Extrae el resultado de retorno de Mercado Pago desde `window.location.search`
 * (`?donation=success|pending|failure` según `mercado-pago.client.ts`).
 */
export function parseDonationReturnParam(
  search: string
): DonationReturnOutcome | null {
  if (!search) return null;
  const params = new URLSearchParams(search);
  const value = params.get('donation')?.trim().toLowerCase();
  if (value === 'success' || value === 'pending' || value === 'failure') {
    return value;
  }
  return null;
}

/**
 * Convierte errores Axios/NestJS en `DonationApiError` legible sin ocultar el código real.
 */
export function toDonationApiError(err: unknown, fallback: string): DonationApiError {
  if (err instanceof DonationApiError) {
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
      ? rawMsg.filter((item) => typeof item === 'string' && item.trim()).join('. ')
      : typeof rawMsg === 'string'
      ? rawMsg.trim()
      : '';

    if (serverText) {
      return new DonationApiError(`${serverText} (HTTP ${status ?? 'error'})`, status);
    }

    if (status === 401) {
      return new DonationApiError(
        'Debes iniciar sesión para realizar o consultar donaciones. (HTTP 401)',
        401
      );
    }
    if (status === 403) {
      return new DonationApiError(
        'No tienes autorización para consultar las donaciones de este refugio. (HTTP 403)',
        403
      );
    }
    if (status === 404) {
      return new DonationApiError(
        'El refugio seleccionado no fue encontrado. (HTTP 404)',
        404
      );
    }
    if (status === 409) {
      return new DonationApiError(
        'El refugio no se encuentra habilitado para recibir donaciones en este momento. (HTTP 409)',
        409
      );
    }
    if (status === 502 || status === 503) {
      return new DonationApiError(
        'La pasarela de Mercado Pago no está disponible temporalmente. Intenta de nuevo en unos minutos. (HTTP ' +
          status +
          ')',
        status
      );
    }

    return new DonationApiError(
      `${fallback}${status ? ` (HTTP ${status})` : ''}`,
      status
    );
  }

  if (axiosLike?.code === 'ECONNABORTED') {
    return new DonationApiError(
      'La solicitud tardó demasiado en responder al comunicarse con Mercado Pago. Verifica «Mis donaciones» antes de reintentar.'
    );
  }

  if (err instanceof Error && err.message && !/^Network Error$/i.test(err.message)) {
    return new DonationApiError(err.message);
  }

  return new DonationApiError(
    `${fallback} Verifica tu conexión y que el servidor de PETLINK esté disponible.`
  );
}

/**
 * Cliente tipado para los 3 endpoints de donaciones del backend.
 */
export function createDonationsClient(http: DonationsHttpClientLike) {
  return {
    /**
     * POST /api/v1/donations/checkout
     * Genera preferencia en Mercado Pago con timeout de 45 s para tolerar latencia/cold-start.
     */
    async createDonationCheckout(
      payload: CreateDonationCheckoutPayload
    ): Promise<DonationCheckoutResponse> {
      const normalized = validateDonationCheckoutPayload(payload);
      try {
        const response = await http.post<DonationCheckoutResponse>(
          '/donations/checkout',
          normalized,
          { timeout: DONATION_LIMITS.checkoutTimeoutMs }
        );
        return response.data;
      } catch (err) {
        throw toDonationApiError(
          err,
          'No se pudo iniciar la donación con Mercado Pago.'
        );
      }
    },

    /**
     * GET /api/v1/donations/my
     * Historial de donaciones del usuario autenticado.
     */
    async fetchMyDonations(): Promise<MyDonation[]> {
      try {
        const response = await http.get<MyDonation[]>('/donations/my');
        return Array.isArray(response.data) ? response.data : [];
      } catch (err) {
        throw toDonationApiError(
          err,
          'No se pudo consultar tu historial de donaciones.'
        );
      }
    },

    /**
     * GET /api/v1/shelters/:id/donations
     * Historial de donaciones recibidas por un refugio (Responsable Principal o ADMINISTRADOR).
     */
    async fetchShelterDonations(shelterId: string): Promise<ShelterDonation[]> {
      const cleanId = typeof shelterId === 'string' ? shelterId.trim() : '';
      if (!isValidUuidV4(cleanId)) {
        throw new DonationApiError(
          'El identificador del refugio no es un UUID v4 válido.',
          400
        );
      }
      try {
        const response = await http.get<ShelterDonation[]>(
          `/shelters/${cleanId}/donations`
        );
        return Array.isArray(response.data) ? response.data : [];
      } catch (err) {
        throw toDonationApiError(
          err,
          'No se pudieron consultar las donaciones recibidas por el refugio.'
        );
      }
    },
  };
}
