import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { GlobalRole } from '../generated/prisma/enums';
import type { AuthenticatedUser } from './jwt-auth.guard';

export const ROLES_KEY = 'petlink:roles';

/** Restringe una ruta a uno o más roles globales. Usar junto a JwtAuthGuard. */
export const Roles = (...roles: GlobalRole[]) => SetMetadata(ROLES_KEY, roles);

/**
 * Autoriza según `request.user.role`, que JwtAuthGuard obtiene de PostgreSQL.
 * Debe ejecutarse DESPUÉS de JwtAuthGuard: `@UseGuards(JwtAuthGuard, RolesGuard)`.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<GlobalRole[] | undefined>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!required || required.length === 0) return true;

    const user = context
      .switchToHttp()
      .getRequest<{ user?: AuthenticatedUser }>().user;

    // Sin usuario autenticado (guard mal ordenado o ausente): denegar.
    if (!user || !required.includes(user.role)) {
      throw new ForbiddenException('No tiene permisos para este recurso');
    }
    return true;
  }
}
