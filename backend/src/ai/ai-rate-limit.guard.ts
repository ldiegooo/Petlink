import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { AuthenticatedUser } from '../auth/jwt-auth.guard';

type RequestWithUser = Request & { user?: AuthenticatedUser };

/**
 * Guard de limitación de solicitudes (sliding window en memoria) para el
 * endpoint de sugerencias de IA (`POST /api/v1/ai/match-suggestions`).
 * No introduce dependencias externas y limita el abuso por usuario autenticado.
 */
@Injectable()
export class AiRateLimitGuard implements CanActivate {
  public static readonly WINDOW_MS = 60_000;
  public static readonly MAX_REQUESTS = 15;
  private static readonly MAX_TRACKED_KEYS = 2_000;

  private readonly buckets = new Map<string, number[]>();

  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp();
    const req = http.getRequest<RequestWithUser>();
    const res = http.getResponse<Response>();

    const key = req.user?.userId || req.ip || 'anonymous';
    const now = Date.now();
    const windowStart = now - AiRateLimitGuard.WINDOW_MS;

    const existing = this.buckets.get(key) ?? [];
    const active = existing.filter((ts) => ts > windowStart);

    if (active.length >= AiRateLimitGuard.MAX_REQUESTS) {
      const oldestInWindow = active[0];
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((oldestInWindow + AiRateLimitGuard.WINDOW_MS - now) / 1000),
      );

      if (typeof res?.setHeader === 'function') {
        res.setHeader('Retry-After', String(retryAfterSeconds));
      }

      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          message:
            'Has excedido el límite temporal de solicitudes de sugerencias de IA. Intenta nuevamente en unos momentos.',
          retryAfterSeconds,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    active.push(now);
    this.buckets.set(key, active);

    if (this.buckets.size > AiRateLimitGuard.MAX_TRACKED_KEYS) {
      this.pruneExpiredEntries(windowStart);
    }

    return true;
  }

  private pruneExpiredEntries(windowStart: number): void {
    for (const [k, timestamps] of this.buckets.entries()) {
      const remaining = timestamps.filter((ts) => ts > windowStart);
      if (remaining.length === 0) {
        this.buckets.delete(k);
      } else {
        this.buckets.set(k, remaining);
      }
    }
  }
}
