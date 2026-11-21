import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import type { ShelterStatus } from '../generated/prisma/enums';
import type { AuthenticatedUser } from './jwt-auth.guard';
import { resolveTargetShelterId } from './shelter-id-source.decorator';

export interface ResolvedShelterContext {
  id: string;
  ownerId: string;
  status: ShelterStatus;
}

/**
 * Guard de permisos locales del Responsable Principal de un refugio
 * (TAREA-S3-04 / ACT-F06-04 / RB-02, RB-04, ERS Sec. 2.3).
 *
 * - Debe ejecutarse DESPUÉS de `JwtAuthGuard`: `@UseGuards(JwtAuthGuard, ShelterOwnerGuard)`.
 * - Resuelve explícitamente el `shelterId` según `@ShelterIdSource(...)`
 *   (por defecto `params.shelterId`).
 * - Verifica que el refugio exista (404 si no existe) y que `shelter.ownerId === req.user.userId`
 *   (403 si no es el Responsable Principal).
 * - No exige rol global `RESCATISTA` ni concede acceso automático a `ADMINISTRADOR`.
 */
@Injectable()
export class ShelterOwnerGuard implements CanActivate {
  private readonly logger = new Logger(ShelterOwnerGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<{
      user?: AuthenticatedUser;
      shelter?: ResolvedShelterContext;
    }>();

    if (!req.user) {
      throw new ForbiddenException('Usuario no autenticado en el contexto');
    }

    const shelterId = resolveTargetShelterId(context, this.reflector);

    let shelter: ResolvedShelterContext | null;
    try {
      shelter = await this.prisma.shelter.findUnique({
        where: { id: shelterId },
        select: { id: true, ownerId: true, status: true },
      });
    } catch (err) {
      if (err instanceof HttpException) {
        throw err;
      }
      this.logger.error(
        'Error al consultar la propiedad del refugio en PostgreSQL',
      );
      throw new ServiceUnavailableException(
        'No fue posible verificar los permisos del refugio en este momento.',
      );
    }

    if (!shelter) {
      throw new NotFoundException('Refugio no encontrado');
    }

    if (shelter.ownerId !== req.user.userId) {
      throw new ForbiddenException(
        'Solo el Responsable Principal del refugio tiene permisos para esta operación (RB-02, RB-04)',
      );
    }

    req.shelter = shelter;
    return true;
  }
}
