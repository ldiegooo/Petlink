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
  lockUserRow,
  runSerializableTransaction,
} from '../prisma/prisma-concurrency.util';
import type { GlobalRole, UserAuditAction } from '../generated/prisma/enums';
import type { AuthenticatedUser } from '../auth/jwt-auth.guard';
import { isValidUuid } from '../auth/supabase-jwt.verifier';
import type { QueryAdminUsersDto } from './dto/query-admin-users.dto';
import type { UpdateUserRoleDto } from './dto/update-user-role.dto';
import type { UpdateUserStatusDto } from './dto/update-user-status.dto';
import type { RevokeUserSessionDto } from './dto/revoke-user-session.dto';

const MIN_REASON_LENGTH = 10;
const MAX_REASON_LENGTH = 500;

/**
 * Proyección segura de usuarios para la Administración Central.
 * JAMÁS incluye `activeSessionId`, `supabaseUid`, contraseñas ni rutas privadas (INE).
 */
export const ADMIN_USER_SELECT = {
  id: true,
  email: true,
  role: true,
  isActive: true,
  activeSessionId: true,
  activeSessionStartedAt: true,
  activeDeviceLabel: true,
  createdAt: true,
  updatedAt: true,
  profile: {
    select: {
      firstName: true,
      lastName: true,
      phone: true,
    },
  },
  _count: {
    select: {
      ownedShelters: true,
      rescuerRequests: true,
      shelterAffiliations: true,
    },
  },
} as const;

export const ADMIN_AUDIT_LOG_SELECT = {
  id: true,
  userId: true,
  actorId: true,
  action: true,
  previousRole: true,
  newRole: true,
  previousIsActive: true,
  newIsActive: true,
  reason: true,
  createdAt: true,
  actor: {
    select: {
      id: true,
      email: true,
      profile: {
        select: {
          firstName: true,
          lastName: true,
        },
      },
    },
  },
} as const;

interface RawAdminUserRow {
  id: string;
  email: string;
  role: GlobalRole;
  isActive: boolean;
  activeSessionId?: string | null;
  activeSessionStartedAt?: Date | null;
  activeDeviceLabel?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
  profile?: {
    firstName: string;
    lastName: string;
    phone: string | null;
  } | null;
  _count?: {
    ownedShelters: number;
    rescuerRequests: number;
    shelterAffiliations: number;
  };
}

export interface AdminUserSummary {
  id: string;
  email: string;
  role: GlobalRole;
  isActive: boolean;
  hasActiveSession: boolean;
  activeSessionStartedAt: Date | null;
  activeDeviceLabel: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  profile: {
    firstName: string;
    lastName: string;
    phone: string | null;
  } | null;
  counts: {
    ownedShelters: number;
    rescuerRequests: number;
    shelterAffiliations: number;
  };
}

const sanitizeReason = (raw: unknown): string | undefined => {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned ? cleaned.slice(0, MAX_REASON_LENGTH) : undefined;
};

const toAdminUserSummary = (row: RawAdminUserRow): AdminUserSummary => ({
  id: row.id,
  email: row.email,
  role: row.role,
  isActive: row.isActive,
  hasActiveSession: Boolean(row.activeSessionId),
  activeSessionStartedAt: row.activeSessionStartedAt ?? null,
  activeDeviceLabel: row.activeDeviceLabel ?? null,
  createdAt: row.createdAt ?? null,
  updatedAt: row.updatedAt ?? null,
  profile: row.profile ?? null,
  counts: {
    ownedShelters: row._count?.ownedShelters ?? 0,
    rescuerRequests: row._count?.rescuerRequests ?? 0,
    shelterAffiliations: row._count?.shelterAffiliations ?? 0,
  },
});

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Listado paginado y filtrable de usuarios para la Administración Central.
   */
  async findAllForAdmin(query: QueryAdminUsersDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;
    const trimmedSearch = query.search?.trim();

    const where: Record<string, unknown> = {};
    if (query.role !== undefined) {
      where.role = query.role;
    }
    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }
    if (trimmedSearch && trimmedSearch.length > 0) {
      const orConditions: Array<Record<string, unknown>> = [
        { email: { contains: trimmedSearch, mode: 'insensitive' } },
        {
          profile: {
            is: {
              firstName: { contains: trimmedSearch, mode: 'insensitive' },
            },
          },
        },
        {
          profile: {
            is: {
              lastName: { contains: trimmedSearch, mode: 'insensitive' },
            },
          },
        },
      ];
      if (isValidUuid(trimmedSearch)) {
        orConditions.push({ id: trimmedSearch });
      }
      where.OR = orConditions;
    }

    try {
      const [rows, total] = await Promise.all([
        this.prisma.user.findMany({
          where,
          select: ADMIN_USER_SELECT,
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
        }),
        this.prisma.user.count({ where }),
      ]);

      const totalPages = Math.max(1, Math.ceil(total / limit));
      return {
        items: (rows as unknown as RawAdminUserRow[]).map(toAdminUserSummary),
        meta: {
          total,
          page,
          limit,
          totalPages,
        },
      };
    } catch {
      this.logger.error('Error al consultar usuarios para administración');
      throw new ServiceUnavailableException(
        'No fue posible consultar el listado de usuarios en este momento.',
      );
    }
  }

  /**
   * Detalle de un usuario y sus registros recientes de auditoría administrativa.
   */
  async findByIdForAdmin(userId: string) {
    this.assertValidUserId(userId);

    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: ADMIN_USER_SELECT,
      });

      if (!user) {
        throw new NotFoundException('Usuario no encontrado');
      }

      const auditLogs = await this.prisma.userAuditLog.findMany({
        where: { userId },
        select: ADMIN_AUDIT_LOG_SELECT,
        orderBy: { createdAt: 'desc' },
        take: 20,
      });

      return {
        ...toAdminUserSummary(user as unknown as RawAdminUserRow),
        auditLogs,
      };
    } catch (err) {
      if (err instanceof NotFoundException) throw err;
      this.logger.error('Error al consultar el detalle de usuario');
      throw new ServiceUnavailableException(
        'No fue posible consultar el detalle del usuario en este momento.',
      );
    }
  }

  /**
   * Cambio administrativo de rol global con bloqueo de fila, protección de
   * autodegradación, protección del último administrador activo y auditoría atómica.
   */
  async updateUserRole(
    targetUserId: string,
    dto: UpdateUserRoleDto,
    admin: AuthenticatedUser,
  ) {
    this.assertValidUserId(targetUserId);
    const reason = sanitizeReason(dto.reason);
    if (!reason || reason.length < MIN_REASON_LENGTH) {
      throw new BadRequestException(
        `El motivo debe tener al menos ${MIN_REASON_LENGTH} caracteres`,
      );
    }

    if (targetUserId === admin.userId) {
      throw new ConflictException(
        'No puedes modificar tu propio rol de administrador',
      );
    }

    return runSerializableTransaction(
      this.prisma,
      async (tx) => {
        await lockUserRow(tx, targetUserId);

        const target = await tx.user.findUnique({
          where: { id: targetUserId },
          select: ADMIN_USER_SELECT,
        });

        if (!target) {
          throw new NotFoundException('Usuario no encontrado');
        }

        if (target.role === dto.role) {
          throw new ConflictException(
            `El usuario ya tiene asignado el rol ${dto.role}`,
          );
        }

        if (
          target.role === 'ADMINISTRADOR' &&
          dto.role !== 'ADMINISTRADOR' &&
          target.isActive
        ) {
          const activeAdmins = await tx.user.count({
            where: { role: 'ADMINISTRADOR', isActive: true },
          });
          if (activeAdmins <= 1) {
            throw new ConflictException(
              'No se puede degradar al último administrador activo de PETLINK',
            );
          }
        }

        const updated = await tx.user.update({
          where: { id: targetUserId },
          data: { role: dto.role },
          select: ADMIN_USER_SELECT,
        });

        await tx.userAuditLog.create({
          data: {
            userId: targetUserId,
            actorId: admin.userId,
            action: 'ROLE_CHANGED' as UserAuditAction,
            previousRole: target.role,
            newRole: dto.role,
            previousIsActive: target.isActive,
            newIsActive: target.isActive,
            reason,
          },
        });

        return toAdminUserSummary(updated as unknown as RawAdminUserRow);
      },
      {
        logger: this.logger,
        operationErrorMessage:
          'No fue posible actualizar el rol del usuario en este momento.',
      },
    );
  }

  /**
   * Activación o desactivación lógica de cuenta.
   * - Al desactivar: exige motivo, revoca la sesión activa y bloquea autodesactivación
   *   y desactivación del último administrador activo.
   * - Al activar: restaura acceso sin crear otra cuenta.
   * - Registra auditoría atómica en la misma transacción.
   */
  async updateUserStatus(
    targetUserId: string,
    dto: UpdateUserStatusDto,
    admin: AuthenticatedUser,
  ) {
    this.assertValidUserId(targetUserId);
    const reason = sanitizeReason(dto.reason);

    if (!dto.isActive && (!reason || reason.length < MIN_REASON_LENGTH)) {
      throw new BadRequestException(
        `Debe proporcionar un motivo de al menos ${MIN_REASON_LENGTH} caracteres para desactivar una cuenta`,
      );
    }

    if (targetUserId === admin.userId && !dto.isActive) {
      throw new ConflictException(
        'No puedes desactivar tu propia cuenta de administrador',
      );
    }

    return runSerializableTransaction(
      this.prisma,
      async (tx) => {
        await lockUserRow(tx, targetUserId);

        const target = await tx.user.findUnique({
          where: { id: targetUserId },
          select: ADMIN_USER_SELECT,
        });

        if (!target) {
          throw new NotFoundException('Usuario no encontrado');
        }

        if (target.isActive === dto.isActive) {
          throw new ConflictException(
            dto.isActive
              ? 'La cuenta del usuario ya se encuentra activa'
              : 'La cuenta del usuario ya se encuentra desactivada',
          );
        }

        if (!dto.isActive && target.role === 'ADMINISTRADOR') {
          const activeAdmins = await tx.user.count({
            where: { role: 'ADMINISTRADOR', isActive: true },
          });
          if (activeAdmins <= 1) {
            throw new ConflictException(
              'No se puede desactivar al último administrador activo de PETLINK',
            );
          }
        }

        const updated = await tx.user.update({
          where: { id: targetUserId },
          data: dto.isActive
            ? { isActive: true }
            : {
                isActive: false,
                activeSessionId: null,
                activeSessionStartedAt: null,
                activeDeviceLabel: null,
              },
          select: ADMIN_USER_SELECT,
        });

        await tx.userAuditLog.create({
          data: {
            userId: targetUserId,
            actorId: admin.userId,
            action: (dto.isActive
              ? 'ACTIVATED'
              : 'DEACTIVATED') as UserAuditAction,
            previousRole: target.role,
            newRole: target.role,
            previousIsActive: target.isActive,
            newIsActive: dto.isActive,
            reason: reason ?? null,
          },
        });

        return toAdminUserSummary(updated as unknown as RawAdminUserRow);
      },
      {
        logger: this.logger,
        operationErrorMessage:
          'No fue posible actualizar el estado del usuario en este momento.',
      },
    );
  }

  /**
   * Revoca administrativamente la sesión activa de un usuario SIN desactivar la cuenta.
   * Registra `SESSION_REVOKED` en `user_audit_logs` dentro de la misma transacción.
   */
  async revokeUserSession(
    targetUserId: string,
    dto: RevokeUserSessionDto,
    admin: AuthenticatedUser,
  ) {
    this.assertValidUserId(targetUserId);
    const reason = sanitizeReason(dto.reason);
    if (!reason || reason.length < MIN_REASON_LENGTH) {
      throw new BadRequestException(
        `El motivo debe tener al menos ${MIN_REASON_LENGTH} caracteres`,
      );
    }

    return runSerializableTransaction(
      this.prisma,
      async (tx) => {
        await lockUserRow(tx, targetUserId);

        const target = await tx.user.findUnique({
          where: { id: targetUserId },
          select: ADMIN_USER_SELECT,
        });

        if (!target) {
          throw new NotFoundException('Usuario no encontrado');
        }

        const hadActiveSession = Boolean(target.activeSessionId);

        const updated = await tx.user.update({
          where: { id: targetUserId },
          data: {
            activeSessionId: null,
            activeSessionStartedAt: null,
            activeDeviceLabel: null,
          },
          select: ADMIN_USER_SELECT,
        });

        await tx.userAuditLog.create({
          data: {
            userId: targetUserId,
            actorId: admin.userId,
            action: 'SESSION_REVOKED' as UserAuditAction,
            previousRole: target.role,
            newRole: target.role,
            previousIsActive: target.isActive,
            newIsActive: target.isActive,
            reason,
          },
        });

        return {
          user: toAdminUserSummary(updated as unknown as RawAdminUserRow),
          hadActiveSession,
        };
      },
      {
        logger: this.logger,
        operationErrorMessage:
          'No fue posible revocar la sesión del usuario en este momento.',
      },
    );
  }

  private assertValidUserId(userId: string): void {
    if (!isValidUuid(userId)) {
      throw new BadRequestException('Identificador de usuario inválido');
    }
  }
}
