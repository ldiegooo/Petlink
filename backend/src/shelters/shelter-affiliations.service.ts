import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  lockShelterAffiliationRow,
  lockShelterRow,
  lockUserRow,
  runSerializableTransaction,
} from '../prisma/prisma-concurrency.util';
import type { AffiliationStatus } from '../generated/prisma/enums';
import type { AuthenticatedUser } from '../auth/jwt-auth.guard';
import type { CreateAffiliationDto } from './dto/create-affiliation.dto';
import type { ReviewAffiliationDto } from './dto/review-affiliation.dto';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Ventana obligatoria de 30 días tras un rechazo de afiliación (RF-28). */
export const AFFILIATION_REJECTION_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Transiciones permitidas para el Responsable Principal del refugio:
 * - PENDIENTE -> APROBADA | RECHAZADA
 * - APROBADA -> REVOCADA
 * Estados terminales para ese registro: RECHAZADA, REVOCADA, RETIRADA.
 */
export const ALLOWED_OWNER_AFFILIATION_TRANSITIONS: Record<
  AffiliationStatus,
  readonly AffiliationStatus[]
> = {
  PENDIENTE: ['APROBADA', 'RECHAZADA'],
  APROBADA: ['REVOCADA'],
  RECHAZADA: [],
  REVOCADA: [],
  RETIRADA: [],
};

export const AFFILIATION_SELECT = {
  id: true,
  shelterId: true,
  rescuerId: true,
  message: true,
  status: true,
  resolvedAt: true,
  rejectedAt: true,
  withdrawnAt: true,
  createdAt: true,
  updatedAt: true,
  shelter: {
    select: {
      id: true,
      name: true,
      city: true,
      state: true,
      status: true,
    },
  },
  rescuer: {
    select: {
      id: true,
      email: true,
      role: true,
      isActive: true,
      profile: {
        select: {
          firstName: true,
          lastName: true,
          phone: true,
        },
      },
    },
  },
  history: {
    select: {
      id: true,
      affiliationId: true,
      actorId: true,
      actorRole: true,
      actorGlobalRole: true,
      previousStatus: true,
      newStatus: true,
      reason: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'desc' as const },
  },
} as const;

const EXPECTED_AFFILIATION_UNIQUE_TARGETS = [
  'shelter_affiliations_one_open_per_pair_idx',
  'shelterid_rescuerid',
  'shelter_affiliations',
  'shelteraffiliation',
] as const;

@Injectable()
export class ShelterAffiliationsService {
  private readonly logger = new Logger(ShelterAffiliationsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Solicitud de afiliación a un refugio verificado (POST /api/v1/shelters/:id/affiliations).
   * Orden canónico estricto de bloqueos FOR UPDATE:
   * 1. `Shelter` (`shelters`)
   * 2. `User` (`users`)
   * 3. `ShelterAffiliation` (`shelter_affiliations`)
   */
  async createAffiliation(
    shelterId: string,
    dto: CreateAffiliationDto,
    user: AuthenticatedUser,
  ) {
    if (!UUID_REGEX.test(shelterId)) {
      throw new BadRequestException('Identificador de refugio inválido');
    }

    return runSerializableTransaction(
      this.prisma,
      async (tx) => {
        // 1. Bloquear primero Shelter (orden canónico: Shelter -> User)
        await lockShelterRow(tx, shelterId);

        const shelter = await tx.shelter.findUnique({
          where: { id: shelterId },
          select: { id: true, ownerId: true, status: true },
        });

        if (!shelter) {
          throw new NotFoundException('Refugio no encontrado');
        }

        if (shelter.status !== 'APROBADO') {
          throw new ConflictException(
            `El refugio no admite nuevas solicitudes de afiliación porque su estado actual es ${shelter.status} (RB-22)`,
          );
        }

        // 2. Bloquear segundo User
        await lockUserRow(tx, user.userId);

        const dbUser = await tx.user.findUnique({
          where: { id: user.userId },
          select: { id: true, role: true, isActive: true },
        });

        if (!dbUser || !dbUser.isActive || dbUser.role !== 'RESCATISTA') {
          throw new ForbiddenException(
            'Se requiere contar con el rol global RESCATISTA activo para solicitar afiliación a un refugio (RF-28)',
          );
        }

        // 3. Revisar historial de afiliaciones entre (shelterId, rescuerId)
        const existingAffiliations = await tx.shelterAffiliation.findMany({
          where: {
            shelterId,
            rescuerId: user.userId,
          },
          select: {
            id: true,
            status: true,
            rejectedAt: true,
          },
          orderBy: { createdAt: 'desc' },
        });

        if (
          existingAffiliations.some(
            (a) => a.status === 'PENDIENTE' || a.status === 'APROBADA',
          )
        ) {
          throw new ConflictException(
            'Ya cuenta con una solicitud pendiente o afiliación aprobada en este refugio',
          );
        }

        // Cálculo del bloqueo de 30 días basado en el rechazo más reciente (RF-28)
        const latestRejectedTimestamp = existingAffiliations
          .filter((a) => a.status === 'RECHAZADA' && a.rejectedAt !== null)
          .map((a) => (a.rejectedAt as Date).getTime())
          .reduce((max, current) => (current > max ? current : max), 0);

        if (latestRejectedTimestamp > 0) {
          const nowMs = Date.now();
          const elapsedMs = nowMs - latestRejectedTimestamp;
          if (elapsedMs < AFFILIATION_REJECTION_COOLDOWN_MS) {
            const retryAvailableAt = new Date(
              latestRejectedTimestamp + AFFILIATION_REJECTION_COOLDOWN_MS,
            ).toISOString();
            throw new ConflictException(
              `Debe esperar 30 días tras un rechazo para volver a solicitar afiliación a este refugio. Podrá reintentar a partir de ${retryAvailableAt} (RF-28)`,
            );
          }
        }

        return tx.shelterAffiliation.create({
          data: {
            shelterId,
            rescuerId: user.userId,
            message: dto.message ?? null,
            status: 'PENDIENTE',
          },
          select: AFFILIATION_SELECT,
        });
      },
      {
        expectedUniqueTargets: EXPECTED_AFFILIATION_UNIQUE_TARGETS,
        uniqueConflictMessage:
          'Ya cuenta con una solicitud o afiliación activa para este refugio',
        logger: this.logger,
        operationErrorMessage:
          'No fue posible registrar la solicitud de afiliación en este momento.',
      },
    );
  }

  /**
   * Resolución o revocación de afiliación por el Responsable Principal del refugio
   * (PATCH /api/v1/shelters/:id/affiliations/:affiliationId).
   * Orden canónico estricto de bloqueos FOR UPDATE:
   * 1. `Shelter` (`shelters`)
   * 2. `User` (`users` del rescatista afiliado)
   * 3. `ShelterAffiliation` (`shelter_affiliations`)
   */
  async reviewAffiliation(
    shelterId: string,
    affiliationId: string,
    dto: ReviewAffiliationDto,
    ownerUser: AuthenticatedUser,
  ) {
    if (!UUID_REGEX.test(shelterId) || !UUID_REGEX.test(affiliationId)) {
      throw new BadRequestException('Identificador inválido');
    }

    const trimmedReason =
      typeof dto.reason === 'string' && dto.reason.trim().length > 0
        ? dto.reason.trim()
        : undefined;

    if (
      (dto.status === 'RECHAZADA' || dto.status === 'REVOCADA') &&
      (!trimmedReason || trimmedReason.length < 10)
    ) {
      throw new BadRequestException(
        'Debe proporcionar un motivo de al menos 10 caracteres para rechazar o revocar una afiliación (RF-28)',
      );
    }

    return runSerializableTransaction(
      this.prisma,
      async (tx) => {
        // 1. Bloquear primero Shelter
        await lockShelterRow(tx, shelterId);

        const shelter = await tx.shelter.findUnique({
          where: { id: shelterId },
          select: { id: true, ownerId: true, status: true },
        });

        if (!shelter) {
          throw new NotFoundException('Refugio no encontrado');
        }

        if (shelter.ownerId !== ownerUser.userId) {
          throw new ForbiddenException(
            'Solo el Responsable Principal del refugio puede administrar sus afiliaciones (RB-02, RB-04)',
          );
        }

        // Durante suspensión temporal del refugio NO se permite aprobar nuevas afiliaciones (RB-22),
        // pero sí se permite rechazar pendientes o revocar afiliaciones existentes.
        if (dto.status === 'APROBADA' && shelter.status !== 'APROBADO') {
          throw new ConflictException(
            `No se pueden aprobar afiliaciones mientras el refugio se encuentra en estado ${shelter.status} (RB-22)`,
          );
        }

        if (shelter.status !== 'APROBADO' && shelter.status !== 'SUSPENDIDO') {
          throw new ConflictException(
            `El refugio en estado ${shelter.status} no puede gestionar afiliaciones`,
          );
        }

        // Identificar la afiliación para obtener `rescuerId`
        const lookupAffiliation = await tx.shelterAffiliation.findUnique({
          where: { id: affiliationId },
          select: { id: true, shelterId: true, rescuerId: true },
        });

        if (!lookupAffiliation || lookupAffiliation.shelterId !== shelterId) {
          throw new NotFoundException(
            'Afiliación no encontrada en este refugio',
          );
        }

        // 2. Bloquear segundo User (el rescatista titular de la afiliación)
        await lockUserRow(tx, lookupAffiliation.rescuerId);

        const rescuerUser = await tx.user.findUnique({
          where: { id: lookupAffiliation.rescuerId },
          select: { id: true, role: true, isActive: true },
        });

        if (!rescuerUser) {
          throw new NotFoundException('Usuario rescatista no encontrado');
        }

        if (
          dto.status === 'APROBADA' &&
          (!rescuerUser.isActive || rescuerUser.role !== 'RESCATISTA')
        ) {
          throw new ConflictException(
            'No se puede aprobar la afiliación porque el usuario no posee actualmente el rol global RESCATISTA activo',
          );
        }

        // 3. Bloquear tercero ShelterAffiliation (orden canónico: Shelter -> User -> ShelterAffiliation)
        await lockShelterAffiliationRow(tx, affiliationId);

        // Releer y actualizar la afiliación de forma condicional atómica
        const currentAffiliation = await tx.shelterAffiliation.findUnique({
          where: { id: affiliationId },
          select: {
            id: true,
            shelterId: true,
            rescuerId: true,
            status: true,
            rejectedAt: true,
          },
        });

        if (!currentAffiliation || currentAffiliation.shelterId !== shelterId) {
          throw new NotFoundException(
            'Afiliación no encontrada en este refugio',
          );
        }

        if (currentAffiliation.status === dto.status) {
          throw new ConflictException(
            `La afiliación ya se encuentra en estado ${dto.status}`,
          );
        }

        const allowedNext =
          ALLOWED_OWNER_AFFILIATION_TRANSITIONS[currentAffiliation.status] ??
          [];
        if (!allowedNext.includes(dto.status)) {
          throw new BadRequestException(
            `Transición de afiliación no permitida: ${currentAffiliation.status} -> ${dto.status}`,
          );
        }

        const now = new Date();
        const nextRejectedAt =
          dto.status === 'RECHAZADA' ? now : currentAffiliation.rejectedAt;

        const updateResult = await tx.shelterAffiliation.updateMany({
          where: {
            id: affiliationId,
            shelterId,
            status: currentAffiliation.status,
          },
          data: {
            status: dto.status,
            resolvedAt: now,
            rejectedAt: nextRejectedAt,
          },
        });

        if (updateResult.count === 0) {
          throw new ConflictException(
            'El estado de la afiliación fue modificado concurrentemente',
          );
        }

        const historyEntry = await tx.shelterAffiliationHistory.create({
          data: {
            affiliationId,
            actorId: ownerUser.userId,
            actorRole: 'RESPONSABLE_REFUGIO',
            actorGlobalRole: ownerUser.role,
            previousStatus: currentAffiliation.status,
            newStatus: dto.status,
            reason: trimmedReason ?? null,
          },
        });

        const updatedAffiliation = await tx.shelterAffiliation.findUnique({
          where: { id: affiliationId },
          select: AFFILIATION_SELECT,
        });

        return {
          affiliation: updatedAffiliation,
          historyEntry,
        };
      },
      {
        logger: this.logger,
        operationErrorMessage:
          'No fue posible actualizar la afiliación en este momento.',
      },
    );
  }

  /**
   * Retiro voluntario de afiliación por parte del titular
   * (DELETE /api/v1/shelters/:id/affiliations/me).
   * - Conserva el registro histórico cambiando `status` a `RETIRADA` y fijando `withdrawnAt = now` (RF-28, RB-19).
   * - No modifica `resolvedAt` ni `rejectedAt` (no es resolución administrativa ni activa bloqueo de 30 días).
   * - Permitido incluso si el refugio está `SUSPENDIDO` o si el rol global del usuario fue suspendido o revocado.
   * - Registra `actorRole = 'TITULAR_AFILIACION'` y `actorGlobalRole = user.role` en `ShelterAffiliationHistory`.
   */
  async withdrawMyAffiliation(shelterId: string, user: AuthenticatedUser) {
    if (!UUID_REGEX.test(shelterId)) {
      throw new BadRequestException('Identificador de refugio inválido');
    }

    return runSerializableTransaction(
      this.prisma,
      async (tx) => {
        // 1. Bloquear primero Shelter
        await lockShelterRow(tx, shelterId);

        const shelter = await tx.shelter.findUnique({
          where: { id: shelterId },
          select: { id: true },
        });

        if (!shelter) {
          throw new NotFoundException('Refugio no encontrado');
        }

        // 2. Bloquear segundo User
        await lockUserRow(tx, user.userId);

        const dbUser = await tx.user.findUnique({
          where: { id: user.userId },
          select: { id: true, role: true },
        });

        if (!dbUser) {
          throw new NotFoundException('Usuario no encontrado');
        }

        // 3. Buscar afiliación activa o pendiente del usuario en ese refugio
        const currentAffiliations = await tx.shelterAffiliation.findMany({
          where: {
            shelterId,
            rescuerId: user.userId,
          },
          select: {
            id: true,
            status: true,
          },
          orderBy: { createdAt: 'desc' },
        });

        const openAffiliation = currentAffiliations.find(
          (a) => a.status === 'APROBADA' || a.status === 'PENDIENTE',
        );

        if (!openAffiliation) {
          throw new NotFoundException(
            'No cuenta con una afiliación activa o pendiente en este refugio',
          );
        }

        // 4. Bloquear tercero ShelterAffiliation (orden canónico: Shelter -> User -> ShelterAffiliation)
        await lockShelterAffiliationRow(tx, openAffiliation.id);

        const lockedAffiliation = await tx.shelterAffiliation.findUnique({
          where: { id: openAffiliation.id },
          select: {
            id: true,
            shelterId: true,
            rescuerId: true,
            status: true,
          },
        });

        if (
          !lockedAffiliation ||
          lockedAffiliation.shelterId !== shelterId ||
          lockedAffiliation.rescuerId !== user.userId ||
          (lockedAffiliation.status !== 'APROBADA' &&
            lockedAffiliation.status !== 'PENDIENTE')
        ) {
          throw new ConflictException(
            'El estado de la afiliación fue modificado concurrentemente',
          );
        }

        const now = new Date();
        const updateResult = await tx.shelterAffiliation.updateMany({
          where: {
            id: lockedAffiliation.id,
            status: lockedAffiliation.status,
          },
          data: {
            status: 'RETIRADA',
            withdrawnAt: now,
          },
        });

        if (updateResult.count === 0) {
          throw new ConflictException(
            'El estado de la afiliación fue modificado concurrentemente',
          );
        }

        const historyEntry = await tx.shelterAffiliationHistory.create({
          data: {
            affiliationId: lockedAffiliation.id,
            actorId: user.userId,
            actorRole: 'TITULAR_AFILIACION',
            actorGlobalRole: dbUser.role,
            previousStatus: lockedAffiliation.status,
            newStatus: 'RETIRADA',
            reason: 'Retiro voluntario del titular de la afiliación',
          },
        });

        const updatedAffiliation = await tx.shelterAffiliation.findUnique({
          where: { id: lockedAffiliation.id },
          select: AFFILIATION_SELECT,
        });

        return {
          affiliation: updatedAffiliation,
          historyEntry,
        };
      },
      {
        logger: this.logger,
        operationErrorMessage:
          'No fue posible procesar el retiro voluntario de la afiliación.',
      },
    );
  }

  /**
   * Consulta el historial propio de afiliaciones del usuario autenticado
   * (GET /api/v1/shelters/affiliations/mine).
   * - Permitido también cuando el rol global `RESCATISTA` esté suspendido o revocado.
   */
  async findMine(user: AuthenticatedUser) {
    try {
      return await this.prisma.shelterAffiliation.findMany({
        where: { rescuerId: user.userId },
        select: AFFILIATION_SELECT,
        orderBy: { createdAt: 'desc' },
      });
    } catch {
      this.logger.error('Error al consultar afiliaciones propias');
      throw new ServiceUnavailableException(
        'No fue posible consultar su historial de afiliaciones.',
      );
    }
  }

  /**
   * Lista las afiliaciones de un refugio para su Responsable Principal o un Administrador
   * (GET /api/v1/shelters/:id/affiliations).
   */
  async findByShelterForOwnerOrAdmin(
    shelterId: string,
    user: AuthenticatedUser,
  ) {
    if (!UUID_REGEX.test(shelterId)) {
      throw new BadRequestException('Identificador de refugio inválido');
    }

    let shelter: { id: string; ownerId: string } | null;
    try {
      shelter = await this.prisma.shelter.findUnique({
        where: { id: shelterId },
        select: { id: true, ownerId: true },
      });
    } catch {
      this.logger.error('Error al consultar refugio para listar afiliaciones');
      throw new ServiceUnavailableException(
        'No fue posible consultar las afiliaciones del refugio.',
      );
    }

    if (!shelter) {
      throw new NotFoundException('Refugio no encontrado');
    }

    if (shelter.ownerId !== user.userId && user.role !== 'ADMINISTRADOR') {
      throw new ForbiddenException(
        'Solo el Responsable Principal del refugio o un Administrador pueden consultar sus afiliaciones',
      );
    }

    try {
      return await this.prisma.shelterAffiliation.findMany({
        where: { shelterId },
        select: AFFILIATION_SELECT,
        orderBy: { createdAt: 'desc' },
      });
    } catch {
      this.logger.error('Error al listar afiliaciones del refugio');
      throw new ServiceUnavailableException(
        'No fue posible consultar las afiliaciones del refugio.',
      );
    }
  }

  /**
   * Comprueba si un usuario cuenta con capacidad operativa efectiva como rescatista
   * afiliado a un refugio específico:
   * - `User.isActive === true` y `User.role === 'RESCATISTA'`
   * - `Shelter.status === 'APROBADO'`
   * - Existe una fila en `ShelterAffiliation` con `status === 'APROBADA'`
   */
  async isEffectiveAffiliate(
    shelterId: string,
    userId: string,
  ): Promise<boolean> {
    if (!UUID_REGEX.test(shelterId) || !UUID_REGEX.test(userId)) {
      return false;
    }

    try {
      const [user, shelter, affiliations] = await Promise.all([
        this.prisma.user.findUnique({
          where: { id: userId },
          select: { isActive: true, role: true },
        }),
        this.prisma.shelter.findUnique({
          where: { id: shelterId },
          select: { status: true },
        }),
        this.prisma.shelterAffiliation.findMany({
          where: { shelterId, rescuerId: userId, status: 'APROBADA' },
          select: { id: true },
        }),
      ]);

      return (
        user?.isActive === true &&
        user.role === 'RESCATISTA' &&
        shelter?.status === 'APROBADO' &&
        affiliations.length > 0
      );
    } catch {
      this.logger.error('Error al verificar afiliación operativa efectiva');
      throw new ServiceUnavailableException(
        'No fue posible verificar la afiliación del rescatista.',
      );
    }
  }
}
