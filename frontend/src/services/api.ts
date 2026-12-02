import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import {
  isSessionRevokedPayload,
  SESSION_REVOKED_DEFAULT_MESSAGE,
} from './sessionManager';
import { resolveApiBaseUrl } from './apiConfig';

let API_BASE_URL = '';
let apiConfigurationError: string | null = null;

try {
  API_BASE_URL = resolveApiBaseUrl({
    rawApiUrl: import.meta.env?.VITE_API_URL,
    isProd: Boolean(import.meta.env?.PROD),
  });
} catch (err) {
  apiConfigurationError =
    err instanceof Error
      ? err.message
      : 'Configuración inválida de VITE_API_URL para el entorno actual.';
  console.error('PETLINK API Client:', apiConfigurationError);
}

type SessionRevokedListener = (message: string) => void;
let sessionRevokedListener: SessionRevokedListener | null = null;

/**
 * Registra el manejador centralizado de `401 SESSION_REVOKED` (usado por AuthContext).
 * Devuelve una función de limpieza para desuscribirse al desmontar.
 */
export function registerSessionRevokedHandler(
  handler: SessionRevokedListener
): () => void {
  sessionRevokedListener = handler;
  return () => {
    if (sessionRevokedListener === handler) {
      sessionRevokedListener = null;
    }
  };
}

/** Detecta si un error HTTP corresponde a `401 SESSION_REVOKED`. */
export function isSessionRevokedError(err: unknown): boolean {
  const response = (err as { response?: { status?: number; data?: unknown } })?.response;
  return isSessionRevokedPayload(response?.status, response?.data);
}

export const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

/**
 * Devuelve el access token de la sesión real de Supabase, o null si no existe.
 * El modo demo nunca produce tokens: no hay ninguna credencial que enviar.
 */
export async function getAccessToken(): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

/** Error lanzado en el cliente antes de llamar a un endpoint protegido sin sesión real. */
export class AuthRequiredError extends Error {
  constructor(message = 'Debes iniciar sesión con una cuenta real para realizar esta acción.') {
    super(message);
    this.name = 'AuthRequiredError';
  }
}

// Interceptor de peticiones: bloquea peticiones si falta configuración en prod e inyecta el token Bearer JWT
api.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    if (apiConfigurationError) {
      const configErr = new Error(apiConfigurationError) as Error & { code?: string };
      configErr.code = 'ERR_INVALID_API_CONFIG';
      return Promise.reject(configErr);
    }
    try {
      const token = await getAccessToken();
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (err) {
      console.warn('PETLINK API Client: no se pudo recuperar el token de autorización:', err);
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Interceptor de respuestas: captura centralizada de errores HTTP
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      const { status, data } = error.response;
      if (isSessionRevokedPayload(status, data)) {
        if (sessionRevokedListener) {
          sessionRevokedListener(SESSION_REVOKED_DEFAULT_MESSAGE);
        }
      } else if (status === 401) {
        console.warn('PETLINK API Client: Petición no autorizada (401). El token puede haber expirado.');
      } else if (status === 403) {
        console.warn('PETLINK API Client: Acceso prohibido (403). Permisos insuficientes.');
      }
    }
    return Promise.reject(error);
  }
);

/**
 * Convierte un error de axios en un mensaje claro para el usuario.
 * Sin respuesta = el navegador no alcanzó al backend (apagado, URL o CORS).
 */
export function describeApiError(err: unknown, fallback: string): string {
  const e = err as {
    response?: {
      status?: number;
      headers?: Record<string, unknown>;
      data?: { message?: string | string[]; retryAfterSeconds?: unknown };
    };
    request?: unknown;
    code?: string;
    message?: string;
  };
  if (!e?.response) {
    if (e?.code === 'ERR_INVALID_API_CONFIG') {
      return e.message || apiConfigurationError || fallback;
    }
    if (apiConfigurationError) {
      return apiConfigurationError;
    }
    if (e?.code === 'ECONNABORTED') {
      return 'El servidor de PETLINK tardó demasiado en responder. Intenta de nuevo.';
    }
    return `No se pudo conectar con el servidor de PETLINK (${API_BASE_URL}). Verifica que el backend esté encendido y que la página se abra desde la URL configurada en FRONTEND_URL.`;
  }
  const msg = e.response.data?.message;
  const text = Array.isArray(msg) ? msg.join(', ') : msg;
  if (e.response.status === 429) {
    const bodyRetry = Number(e.response.data?.retryAfterSeconds);
    const headers = e.response.headers;
    const retryKey = headers
      ? Object.keys(headers).find((k) => k.toLowerCase() === 'retry-after')
      : undefined;
    const headerRetry = retryKey ? Number(headers?.[retryKey]) : NaN;
    const retrySeconds =
      Number.isFinite(bodyRetry) && bodyRetry > 0
        ? Math.ceil(bodyRetry)
        : Number.isFinite(headerRetry) && headerRetry > 0
        ? Math.ceil(headerRetry)
        : null;
    const retryHint = retrySeconds
      ? ` Intenta nuevamente en ${retrySeconds} s.`
      : '';
    return text
      ? `${text}${retryHint} (HTTP 429)`
      : `Demasiadas solicitudes en poco tiempo.${retryHint} (HTTP 429)`;
  }
  return text ? `${text} (HTTP ${e.response.status})` : `${fallback} (HTTP ${e.response.status})`;
}

export default api;
