import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { supabase, isSupabaseConfigured } from './supabaseClient';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1';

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

// Interceptor de peticiones: inyecta el token Bearer JWT solo si hay sesión real de Supabase
api.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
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
      const { status } = error.response;
      if (status === 401) {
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
    response?: { status?: number; data?: { message?: string | string[] } };
    request?: unknown;
    code?: string;
  };
  if (!e?.response) {
    if (e?.code === 'ECONNABORTED') {
      return 'El servidor de PETLINK tardó demasiado en responder. Intenta de nuevo.';
    }
    return `No se pudo conectar con el servidor de PETLINK (${API_BASE_URL}). Verifica que el backend esté encendido y que la página se abra desde la URL configurada en FRONTEND_URL.`;
  }
  const msg = e.response.data?.message;
  const text = Array.isArray(msg) ? msg.join(', ') : msg;
  return text ? `${text} (HTTP ${e.response.status})` : `${fallback} (HTTP ${e.response.status})`;
}

export default api;
