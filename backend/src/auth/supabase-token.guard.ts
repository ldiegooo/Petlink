import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { extractBearerToken } from './jwt-auth.guard';
import {
  SupabaseJwtClaims,
  SupabaseJwtVerifier,
} from './supabase-jwt.verifier';

export type RequestWithSupabaseClaims = {
  headers: Record<string, string | string[] | undefined>;
  supabaseClaims?: SupabaseJwtClaims;
};

/**
 * Verifica SOLO el JWT de Supabase (firma, exp, iss, aud) sin exigir que el
 * usuario exista todavía en public.users. Uso exclusivo: alta inicial
 * (POST /auth/sync). El resto de endpoints protegidos usan JwtAuthGuard.
 */
@Injectable()
export class SupabaseTokenGuard implements CanActivate {
  constructor(private readonly verifier: SupabaseJwtVerifier) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<RequestWithSupabaseClaims>();
    const token = extractBearerToken(req.headers['authorization']);
    req.supabaseClaims = await this.verifier.verify(token);
    return true;
  }
}
