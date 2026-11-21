import {
  CanActivate,
  ConflictException,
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
import type { AuthenticatedUser } from './jwt-auth.guard';
import { resolveTargetShelterId } from './shelter-id-source.decorator';
import type { ResolvedShelterContext } from './shelter-owner.guard';

/**
 * Guard de permisos locales para Rescatistas Afiliados a un refugio
 * (TAREA-S3-04 / ACT-F06-04 / RB-04, RB-19, RB-20, RB-22, ERS Sec. 2.3).
 *
 * - Debe ejecutarse DESPUÉS de `JwtAuthGuard`: `@UseGuards(JwtAuthGuard, ShelterAffiliateGuard)`.
 * - Exige que el usuario autenticado posea actualmente el rol global `RESCATISTA` activo (403 si no).
 * - Resuelve explícitamente el `shelterId` según `@ShelterIdSource(...)`.
 * - Verifica que el refugio exista (404), que tenga afiliación `APROBADA` vigente para ese refugio (403),
 *   y que el refugio se encuentre en estado `APROBADO` (409 si el refugio está suspendido o no aprobado).
 */
@Injectable()
export class ShelterAffiliateGuard implements CanActivate {
  private readonly logger = new Logger(ShelterAffiliateGuard.name);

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

    if (req.user.role !== 'RESCATISTA') {
      throw new ForbiddenException(
        'Se requiere contar con el rol global RESCATISTA activo para operar como afiliado de un refugio (RB-04, RB-20)',
      );
    }

    const shelterId = resolveTargetShelterId(context, this.reflector);

    let dbUser: {
      id: string;
      role: AuthenticatedUser['role'];
      isActive: boolean;
    } | null;
    let shelter: ResolvedShelterContext | null;
    let activeAffiliations: Array<{ id: string }>;

    try {
      [dbUser, shelter, activeAffiliations] = await Promise.all([
        this.prisma.user.findUnique({
          where: { id: req.user.userId },
          select: { id: true, role: true, isActive: true },
        }),
        this.prisma.shelter.findUnique({
          where: { id: shelterId },
          select: { id: true, ownerId: true, status: true },
        }),
        this.prisma.shelterAffiliation.findMany({
          where: {
            shelterId,
            rescuerId: req.user.userId,
            status: 'APROBADA',
          },
          select: { id: true },
        }),
      ]);
    } catch (err) {
      if (err instanceof HttpException) {
        throw err;
      }
      this.logger.error(
        'Error al verificar la afiliación del rescatista en PostgreSQL',
      );
      throw new ServiceUnavailableException(
        'No fue posible verificar la afiliación al refugio en este momento.',
      );
    }

    if (!dbUser || !dbUser.isActive || dbUser.role !== 'RESCATISTA') {
      throw new ForbiddenException(
        'Se requiere contar con una cuenta activa y el rol global RESCATISTA vigente para operar como afiliado de un refugio (RB-04, RB-20)',
      );
    }

    if (!shelter) {
      throw new NotFoundException('Refugio no encontrado');
    }

    if (activeAffiliations.length === 0) {
      throw new ForbiddenException(
        'No cuenta con una afiliación aprobada vigente en este refugio (RB-04)',
      );
    }

    if (shelter.status !== 'APROBADO') {
      throw new ConflictException(
        `El refugio no se encuentra habilitado para operaciones de afiliados porque su estado actual es ${shelter.status} (RB-22)`,
      );
    }

    req.shelter = shelter;
    return true;
  }
}
