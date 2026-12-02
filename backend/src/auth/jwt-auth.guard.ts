import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { GlobalRole } from '../generated/prisma/enums';
import { isValidUuid, SupabaseJwtVerifier } from './supabase-jwt.verifier';

export const SESSION_REVOKED_CODE = 'SESSION_REVOKED';
export const SESSION_REQUIRED_CODE = 'SESSION_REQUIRED';

export function createSessionRevokedException(): UnauthorizedException {
  return new UnauthorizedException({
    statusCode: 401,
    code: SESSION_REVOKED_CODE,
    message:
      'Tu sesión fue cerrada o reemplazada por un inicio de sesión en otro dispositivo.',
  });
}

export function createSessionRequiredException(): UnauthorizedException {
  return new UnauthorizedException({
    statusCode: 401,
    code: SESSION_REQUIRED_CODE,
    message: 'El token no contiene una sesión válida',
  });
}

/**
 * Identidad adjuntada a `request.user` tras autenticar.
 * - `sub`: UID de Supabase Auth (claim `sub` del JWT verificado).
 * - `userId`, `email`, `role`: provienen EXCLUSIVAMENTE de `public.users`
 *   (Prisma). Nunca se toman del token ni del cuerpo de la petición.
 */
export interface AuthenticatedUser {
  sub: string;
  userId: string;
  email: string;
  role: GlobalRole;
}

type RequestWithUser = {
  headers: Record<string, string | string[] | undefined>;
  user?: AuthenticatedUser;
  sessionId?: string;
};

const BEARER_REGEX =
  /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/;

@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly logger = new Logger(JwtAuthGuard.name);

  constructor(
    private readonly verifier: SupabaseJwtVerifier,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<RequestWithUser>();
    const token = extractBearerToken(req.headers['authorization']);

    const claims = await this.verifier.verify(token);
    if (!isValidUuid(claims.session_id)) {
      throw createSessionRequiredException();
    }

    let user: {
      id: string;
      email: string;
      role: GlobalRole;
      isActive: boolean;
      activeSessionId: string | null;
    } | null;
    try {
      user = await this.prisma.user.findUnique({
        where: { supabaseUid: claims.sub },
        select: {
          id: true,
          email: true,
          role: true,
          isActive: true,
          activeSessionId: true,
        },
      });
    } catch {
      this.logger.error(
        'Error al consultar el usuario autenticado en PostgreSQL',
      );
      throw new ServiceUnavailableException(
        'No fue posible verificar el usuario en este momento.',
      );
    }

    if (!user) {
      throw new ForbiddenException('Usuario no registrado en PETLINK');
    }
    if (!user.isActive) {
      throw new ForbiddenException('Usuario inactivo');
    }
    if (!user.activeSessionId || user.activeSessionId !== claims.session_id) {
      throw createSessionRevokedException();
    }

    req.user = {
      sub: claims.sub,
      userId: user.id,
      email: user.email,
      role: user.role,
    };
    req.sessionId = claims.session_id;
    return true;
  }
}

/** Extrae el JWT del header `Authorization: Bearer <token>` o lanza 401. */
export function extractBearerToken(
  header: string | string[] | undefined,
): string {
  if (!header) {
    throw new UnauthorizedException('Token no proporcionado');
  }
  if (Array.isArray(header) || !header.startsWith('Bearer ')) {
    throw new UnauthorizedException('Formato de token inválido');
  }
  const match = BEARER_REGEX.exec(header);
  if (!match) {
    throw new UnauthorizedException('Token con formato incorrecto');
  }
  return match[1];
}
