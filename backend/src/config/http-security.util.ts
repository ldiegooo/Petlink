import { ServiceUnavailableException } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

export interface UrlValidationOptions {
  requireHttps: boolean;
  forbidLocalhost: boolean;
}

/**
 * Determina si un hostname corresponde a loopback o entorno local.
 */
export function isLocalOrLoopbackHostname(rawHostname: string): boolean {
  const normalized = rawHostname
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, '');

  if (!normalized) {
    return true;
  }

  return (
    normalized === 'localhost' ||
    normalized.endsWith('.localhost') ||
    normalized === '127.0.0.1' ||
    normalized.startsWith('127.') ||
    normalized === '0.0.0.0' ||
    normalized === '::1' ||
    normalized === '0:0:0:0:0:0:0:1'
  );
}

/**
 * Valida una URL HTTP/HTTPS rechazando esquemas distintos, credenciales embebidas,
 * espacios en blanco y (cuando se solicita) conexiones sin TLS o apuntando a localhost.
 */
export function parseValidatedHttpUrl(
  rawUrl: unknown,
  options: UrlValidationOptions,
): URL | null {
  if (typeof rawUrl !== 'string') {
    return null;
  }

  const trimmed = rawUrl.trim();
  if (!trimmed || /\s/.test(trimmed)) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.username || parsed.password) {
    return null;
  }

  if (options.requireHttps) {
    if (parsed.protocol !== 'https:') {
      return null;
    }
  } else if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  if (!parsed.hostname) {
    return null;
  }

  if (options.forbidLocalhost && isLocalOrLoopbackHostname(parsed.hostname)) {
    return null;
  }

  return parsed;
}

/**
 * Parsea y valida la lista de orígenes permitidos en `FRONTEND_URL` (separados por coma).
 */
export function parseFrontendOrigins(
  rawFrontendUrls: unknown,
  options: UrlValidationOptions,
): string[] | null {
  if (typeof rawFrontendUrls !== 'string') {
    return null;
  }

  const parts = rawFrontendUrls
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

  if (parts.length === 0) {
    return null;
  }

  const origins: string[] = [];
  for (const part of parts) {
    const parsed = parseValidatedHttpUrl(part, options);
    if (!parsed) {
      return null;
    }
    if (!origins.includes(parsed.origin)) {
      origins.push(parsed.origin);
    }
  }

  return origins;
}

/**
 * Construye de forma segura `frontendOrigin` y `notificationUrl` para Mercado Pago,
 * impidiendo valores `undefined` o URLs inválidas/inseguras.
 */
export function resolveMercadoPagoUrls(params: {
  rawFrontendUrl?: string;
  rawBackendUrl?: string;
  apiPrefix?: string;
  isProd: boolean;
}): { frontendOrigin: string; notificationUrl: string } {
  const urlRules: UrlValidationOptions = {
    requireHttps: params.isProd,
    forbidLocalhost: params.isProd,
  };

  const frontendOrigins = parseFrontendOrigins(
    params.rawFrontendUrl ?? '',
    urlRules,
  );
  if (!frontendOrigins || frontendOrigins.length === 0) {
    throw new ServiceUnavailableException(
      params.isProd
        ? 'FRONTEND_URL no está configurada con un origen HTTPS público válido en producción.'
        : 'FRONTEND_URL no contiene una URL válida para generar URLs de retorno de Mercado Pago.',
    );
  }

  const parsedBackend = parseValidatedHttpUrl(params.rawBackendUrl, urlRules);
  if (!parsedBackend) {
    throw new ServiceUnavailableException(
      params.isProd
        ? 'BACKEND_URL debe estar configurada con una URL HTTPS pública válida en producción para recibir webhooks de Mercado Pago.'
        : 'BACKEND_URL debe estar configurada con una URL válida para construir notification_url de Mercado Pago.',
    );
  }

  const cleanPrefix = (params.apiPrefix ?? 'api/v1')
    .trim()
    .replace(/^\/+|\/+$/g, '');
  const basePath = parsedBackend.pathname.replace(/\/+$/, '');
  const webhookPath = [basePath, cleanPrefix, 'donations', 'webhook']
    .filter(Boolean)
    .join('/');

  const notificationUrl = new URL(
    webhookPath.startsWith('/') ? webhookPath : `/${webhookPath}`,
    parsedBackend.origin,
  ).toString();

  return {
    frontendOrigin: frontendOrigins[0],
    notificationUrl,
  };
}

/**
 * Determina si una petición entrante llegó mediante transporte HTTPS directo (`req.secure`)
 * o a través de un proxy TLS confiable (`X-Forwarded-Proto: https`).
 */
export function isRequestSecure(req: Pick<Request, 'headers' | 'secure'>): boolean {
  const rawForwardedProto = req.headers?.['x-forwarded-proto'];
  const headerValue = Array.isArray(rawForwardedProto)
    ? rawForwardedProto[0]
    : rawForwardedProto;

  if (typeof headerValue === 'string' && headerValue.trim() !== '') {
    const clientHopProto = headerValue.split(',')[0].trim().toLowerCase();
    return clientHopProto === 'https';
  }

  return req.secure === true;
}

/**
 * Identifica si la solicitud corresponde al healthcheck interno de Render (`/api/v1/health`),
 * el cual Render ejecuta por red privada HTTP hacia el contenedor antes de enrutar tráfico externo.
 */
export function isInternalHealthCheckRequest(
  req: Pick<Request, 'method' | 'originalUrl' | 'url'>,
  apiPrefix = 'api/v1',
): boolean {
  const method = (req.method ?? '').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    return false;
  }

  const rawTarget = req.originalUrl ?? req.url ?? '';
  const pathOnly = rawTarget.split('?')[0].replace(/\/+$/, '') || '/';
  const cleanPrefix = apiPrefix.trim().replace(/^\/+|\/+$/g, '');
  const prefixedHealth = cleanPrefix ? `/${cleanPrefix}/health` : '/health';

  return pathOnly === prefixedHealth || pathOnly === '/health';
}

/**
 * Middleware de seguridad HTTP/HTTPS para `main.ts`:
 * - Aplica cabeceras defensivas en todas las respuestas.
 * - En producción, exige HTTPS (`X-Forwarded-Proto: https` o `req.secure === true`)
 *   permitiendo únicamente la sonda interna de salud de Render (`GET/HEAD /api/v1/health`).
 * - En desarrollo y pruebas (`isProd === false`), permite tráfico local HTTP sin bloqueo.
 */
export function createHttpSecurityMiddleware(options: {
  isProd: boolean;
  apiPrefix?: string;
}) {
  const apiPrefix = options.apiPrefix ?? 'api/v1';

  return function httpSecurityMiddleware(
    req: Request,
    res: Response,
    next: NextFunction,
  ): void {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

    const httpsVerified = isRequestSecure(req);

    if (options.isProd) {
      if (httpsVerified) {
        res.setHeader(
          'Strict-Transport-Security',
          'max-age=31536000; includeSubDomains',
        );
        next();
        return;
      }

      if (isInternalHealthCheckRequest(req, apiPrefix)) {
        next();
        return;
      }

      res.status(403).json({
        statusCode: 403,
        error: 'Forbidden',
        message: 'Se requiere una conexión segura HTTPS en producción.',
      });
      return;
    }

    next();
  };
}
