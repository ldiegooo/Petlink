import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  lockShelterRow,
  runSerializableTransaction,
} from '../prisma/prisma-concurrency.util';
import type { ShelterStatus } from '../generated/prisma/enums';
import type { AuthenticatedUser } from '../auth/jwt-auth.guard';
import type { RegisterShelterDto } from './dto/register-shelter.dto';
import type { VerifyShelterDto } from './dto/verify-shelter.dto';
import { assertOwnedShelterEvidencePaths } from './shelter-evidence.policy';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Máquina de estados explícita para verificación administrativa de refugios:
 * - PENDIENTE -> APROBADO | RECHAZADO | SUSPENDIDO
 * - APROBADO -> SUSPENDIDO | RECHAZADO
 * - SUSPENDIDO -> APROBADO | RECHAZADO
 * - RECHAZADO -> APROBADO
 * Transiciones redundantes (`previousStatus === newStatus`) o hacia `PENDIENTE` se rechazan.
 */
export const ALLOWED_SHELTER_TRANSITIONS: Record<
  ShelterStatus,
  readonly ShelterStatus[]
> = {
  PENDIENTE: ['APROBADO', 'RECHAZADO', 'SUSPENDIDO'],
  APROBADO: ['SUSPENDIDO', 'RECHAZADO'],
  SUSPENDIDO: ['APROBADO', 'RECHAZADO'],
  RECHAZADO: ['APROBADO'],
};

/**
 * Campos públicos estrictos de un refugio verificado.
 * NUNCA expone `ownerId`, `evidencePaths`, `verifications` ni datos privados del dueño.
 */
export const PUBLIC_SHELTER_SELECT = {
  id: true,
  name: true,
  description: true,
  address: true,
  city: true,
  state: true,
  contactEmail: true,
  contactPhone: true,
  websiteUrl: true,
  status: true,
  verifiedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

export const OWNER_SHELTER_SELECT = {
  ...PUBLIC_SHELTER_SELECT,
  ownerId: true,
  evidencePaths: true,
  verifications: {
    select: {
      id: true,
      previousStatus: true,
      newStatus: true,
      reason: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'desc' as const },
  },
} as const;

export const ADMIN_SHELTER_SELECT = {
  ...PUBLIC_SHELTER_SELECT,
  ownerId: true,
  evidencePaths: true,
  owner: {
    select: {
      id: true,
      email: true,
      role: true,
      isActive: true,
    },
  },
  verifications: {
    select: {
      id: true,
      shelterId: true,
      reviewerId: true,
      previousStatus: true,
      newStatus: true,
      reason: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'desc' as const },
  },
} as const;

@Injectable()
export class SheltersService {
  private readonly logger = new Logger(SheltersService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Solicitud de registro de refugio (POST /api/v1/shelters/register).
   * - Cualquier usuario autenticado puede solicitarlo sin requerir rol RESCATISTA (RF-02).
   * - Un usuario puede registrar múltiples refugios (Decisión 1).
   * - Valida que `evidencePaths` sean rutas de objetos en el bucket privado dentro de
   *   la carpeta propia del usuario (`evidencias-refugios/<user.sub>/<uuid>.<ext>`).
   * - Fuerza `status = 'PENDIENTE'` y `ownerId = user.userId`.
   */
  async register(dto: RegisterShelterDto, user: AuthenticatedUser) {
    const validatedPaths = assertOwnedShelterEvidencePaths(
      dto.evidencePaths,
      user.sub,
    );

    try {
      return await this.prisma.shelter.create({
        data: {
          ownerId: user.userId,
          name: dto.name.trim(),
          description: dto.description.trim(),
          address: dto.address.trim(),
          city: dto.city?.trim() || 'Morelia',
          state: dto.state?.trim() || 'Michoacán',
          contactEmail: dto.contactEmail.trim().toLowerCase(),
          contactPhone: dto.contactPhone.trim(),
          websiteUrl: dto.websiteUrl?.trim() ?? null,
          evidencePaths: validatedPaths,
          status: 'PENDIENTE',
        },
        select: OWNER_SHELTER_SELECT,
      });
    } catch {
      this.logger.error('Error al registrar la solicitud de refugio');
      throw new ServiceUnavailableException(
        'No fue posible registrar la solicitud del refugio en este momento.',
      );
    }
  }

  /**
   * Consulta los refugios propios del usuario autenticado (GET /api/v1/shelters/mine).
   */
  async findMine(user: AuthenticatedUser) {
    try {
      return await this.prisma.shelter.findMany({
        where: { ownerId: user.userId },
        select: OWNER_SHELTER_SELECT,
        orderBy: { createdAt: 'desc' },
      });
    } catch {
      this.logger.error('Error al consultar los refugios del usuario');
      throw new ServiceUnavailableException(
        'No fue posible consultar sus refugios en este momento.',
      );
    }
  }

  /**
   * Consulta pública de un refugio verificado (GET /api/v1/shelters/:id).
   * - Solo expone refugios con estado `APROBADO`.
   * - Nunca expone `evidencePaths`, `verifications`, `ownerId` ni datos privados del responsable.
   */
  async findPublicById(id: string) {
    if (!UUID_REGEX.test(id)) {
      throw new BadRequestException('Identificador de refugio inválido');
    }

    let shelter: Record<string, unknown> | null;
    try {
      shelter = await this.prisma.shelter.findUnique({
        where: { id },
        select: PUBLIC_SHELTER_SELECT,
      });
    } catch {
      this.logger.error('Error al consultar el perfil público del refugio');
      throw new ServiceUnavailableException(
        'No fue posible consultar el refugio en este momento.',
      );
    }

    if (!shelter || shelter.status !== 'APROBADO') {
      throw new NotFoundException('Refugio no encontrado o no verificado');
    }

    return shelter;
  }

  /**
   * Listado público de refugios verificados (GET /api/v1/shelters).
   * Solo `APROBADO`; nunca expone evidencias, ownerId ni historial.
   */
  async findAllPublic() {
    try {
      return await this.prisma.shelter.findMany({
        where: { status: 'APROBADO' },
        select: PUBLIC_SHELTER_SELECT,
        orderBy: { name: 'asc' },
      });
    } catch {
      this.logger.error('Error al listar refugios verificados');
      throw new ServiceUnavailableException(
        'No fue posible consultar los refugios en este momento.',
      );
    }
  }

  /**
   * Listado administrativo de refugios por estado
   * (GET /api/v1/admin/shelters?status=PENDIENTE|APROBADO|RECHAZADO|SUSPENDIDO).
   * Sin filtro devuelve todos. Exclusivo para ADMINISTRADOR (controlador).
   */
  async findAllForAdmin(statusFilter?: string) {
    const validStatuses: readonly string[] = [
      'PENDIENTE',
      'APROBADO',
      'RECHAZADO',
      'SUSPENDIDO',
    ];
    if (statusFilter !== undefined && !validStatuses.includes(statusFilter)) {
      throw new BadRequestException('Filtro de estado de refugio inválido');
    }
    try {
      return await this.prisma.shelter.findMany({
        where: statusFilter
          ? {
              status: statusFilter as
                'PENDIENTE' | 'APROBADO' | 'RECHAZADO' | 'SUSPENDIDO',
            }
          : undefined,
        select: ADMIN_SHELTER_SELECT,
        orderBy: { createdAt: 'asc' },
      });
    } catch {
      this.logger.error('Error al listar refugios para administración');
      throw new ServiceUnavailableException(
        'No fue posible consultar los refugios en este momento.',
      );
    }
  }

  /**
   * Listado administrativo de refugios pendientes (GET /api/v1/admin/shelters/pending).
   */
  async findPendingForAdmin() {
    try {
      return await this.prisma.shelter.findMany({
        where: { status: 'PENDIENTE' },
        select: ADMIN_SHELTER_SELECT,
        orderBy: { createdAt: 'asc' },
      });
    } catch {
      this.logger.error('Error al listar refugios pendientes de verificación');
      throw new ServiceUnavailableException(
        'No fue posible consultar los refugios pendientes en este momento.',
      );
    }
  }

  /**
   * Verificación administrativa de refugio (PATCH /api/v1/admin/shelters/:id/verify).
   * - Exclusivo para ADMINISTRADOR (RF-03, RB-01).
   * - Rechaza transiciones redundantes (`previousStatus === newStatus`) y no permitidas.
   * - Exige motivo (`reason`) cuando `newStatus` es `RECHAZADO` o `SUSPENDIDO`.
   * - Al aprobar (`APROBADO`), actualiza `verifiedAt = new Date()`.
   * - Al rechazar o suspender, conserva intacto el último `verifiedAt`.
   * - Registra la auditoría inmutable en `ShelterVerification`.
   */
  async verifyShelter(
    shelterId: string,
    dto: VerifyShelterDto,
    admin: AuthenticatedUser,
  ) {
    if (!UUID_REGEX.test(shelterId)) {
      throw new BadRequestException('Identificador de refugio inválido');
    }

    const trimmedReason =
      typeof dto.reason === 'string' && dto.reason.trim().length > 0
        ? dto.reason.trim()
        : undefined;
    if (
      (dto.status === 'RECHAZADO' || dto.status === 'SUSPENDIDO') &&
      (!trimmedReason || trimmedReason.length < 10)
    ) {
      throw new BadRequestException(
        'Debe proporcionar un motivo de al menos 10 caracteres para rechazar o suspender un refugio',
      );
    }

    return runSerializableTransaction(
      this.prisma,
      async (tx) => {
        // 1. Bloqueo exclusivo sobre la fila del refugio (orden canónico: Shelter primero)
        await lockShelterRow(tx, shelterId);

        const current = await tx.shelter.findUnique({
          where: { id: shelterId },
          select: { id: true, status: true, verifiedAt: true },
        });

        if (!current) {
          throw new NotFoundException('Refugio no encontrado');
        }

        if (current.status === dto.status) {
          throw new ConflictException(
            `El refugio ya se encuentra en estado ${dto.status}`,
          );
        }

        const allowedNext = ALLOWED_SHELTER_TRANSITIONS[current.status] ?? [];
        if (!allowedNext.includes(dto.status)) {
          throw new BadRequestException(
            `Transición de estado no permitida: ${current.status} -> ${dto.status}`,
          );
        }

        const nextVerifiedAt =
          dto.status === 'APROBADO' ? new Date() : current.verifiedAt;

        // Actualización condicional atómica (compare-and-swap sobre `status`)
        const updateResult = await tx.shelter.updateMany({
          where: { id: shelterId, status: current.status },
          data: {
            status: dto.status,
            verifiedAt: nextVerifiedAt,
          },
        });

        if (updateResult.count === 0) {
          throw new ConflictException(
            'El estado del refugio fue modificado concurrentemente por otro administrador',
          );
        }

        const verification = await tx.shelterVerification.create({
          data: {
            shelterId,
            reviewerId: admin.userId,
            previousStatus: current.status,
            newStatus: dto.status,
            reason: trimmedReason ?? null,
          },
        });

        const updatedShelter = await tx.shelter.findUnique({
          where: { id: shelterId },
          select: ADMIN_SHELTER_SELECT,
        });

        return {
          shelter: updatedShelter,
          verification,
        };
      },
      {
        logger: this.logger,
        operationErrorMessage:
          'No fue posible actualizar la verificación del refugio en este momento.',
      },
    );
  }
}
