export const DEFAULT_DEV_API_URL = 'http://localhost:3000/api/v1';

export interface ResolveApiBaseUrlParams {
  rawApiUrl?: string | null;
  isProd: boolean;
}

const LOCAL_HOSTNAMES = new Set([
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '::1',
  '[::1]',
]);

/**
 * Resuelve y valida la URL base de la API REST de PETLINK (S4-12).
 * - En desarrollo (`isProd === false`): permite valor vacío con fallback a `http://localhost:3000/api/v1`.
 * - En producción (`isProd === true`): prohíbe fallback silencioso a `localhost`; exige URL `https:` válida
 *   y distinta de `localhost` / `127.0.0.1`.
 */
export function resolveApiBaseUrl({
  rawApiUrl,
  isProd,
}: ResolveApiBaseUrlParams): string {
  const trimmed = typeof rawApiUrl === 'string' ? rawApiUrl.trim() : '';
  const normalized = trimmed.replace(/\/+$/, '');

  if (!normalized) {
    if (isProd) {
      throw new Error(
        'Configuración de producción incompleta: define VITE_API_URL con la URL HTTPS del backend de PETLINK.'
      );
    }
    return DEFAULT_DEV_API_URL;
  }

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new Error(
      `VITE_API_URL tiene un formato inválido ("${normalized}"). Debe ser una URL completa (ej. https://api.petlink.onrender.com/api/v1).`
    );
  }

  if (isProd) {
    if (parsed.protocol !== 'https:') {
      throw new Error(
        `VITE_API_URL en producción debe usar protocolo HTTPS (recibido: "${parsed.protocol}").`
      );
    }
    if (LOCAL_HOSTNAMES.has(parsed.hostname.toLowerCase())) {
      throw new Error(
        `VITE_API_URL en producción no puede apuntar a "${parsed.hostname}". Configura el dominio HTTPS público del backend.`
      );
    }
    return normalized;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(
      `VITE_API_URL debe usar protocolo http:// o https:// (recibido: "${parsed.protocol}").`
    );
  }

  return normalized;
}
