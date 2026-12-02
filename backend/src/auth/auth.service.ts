import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  lockUserRow,
  runSerializableTransaction,
} from '../prisma/prisma-concurrency.util';
import type { GlobalRole } from '../generated/prisma/enums';
import { isValidUuid, type SupabaseJwtClaims } from './supabase-jwt.verifier';
import { AuthSyncEvent, type SyncUserDto } from './dto/sync-user.dto';
import {
  createSessionRequiredException,
  createSessionRevokedException,
} from './jwt-auth.guard';

export interface SyncedUser {
  id: string;
  supabaseUid: string;
  email: string;
  role: GlobalRole;
  isActive: boolean;
}

interface InternalSyncedUser extends SyncedUser {
  activeSessionId: string | null;
}

const INTERNAL_USER_SELECT = {
  id: true,
  supabaseUid: true,
  email: true,
  role: true,
  isActive: true,
  activeSessionId: true,
} as const;

const toPublicSyncedUser = (user: InternalSyncedUser): SyncedUser => ({
  id: user.id,
  supabaseUid: user.supabaseUid,
  email: user.email,
  role: user.role,
  isActive: user.isActive,
});

const clean = (value: unknown, max: number): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : undefined;
};

const cleanDeviceLabel = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  // Elimina caracteres de control y normaliza espacios para evitar inyección en logs/UI.
  const sanitized = value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return sanitized ? sanitized.slice(0, 150) : undefined;
};

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Alta idempotente y control de sesión única en public.users (+ profiles)
   * del usuario autenticado en Supabase Auth.
   * - El `session_id` se toma EXCLUSIVAMENTE del claim verificado del JWT.
   * - Solo un login explícito (`authEvent === 'SIGNED_IN'` o `claimSession === true`
   *   cuando el evento no es pasivo) puede reclamar y sustituir la sesión activa.
   * - Los eventos `INITIAL_SESSION` y `TOKEN_REFRESHED` nunca reclaman una sesión
   *   ajena o revocada: si `activeSessionId !== session_id`, rechazan con `401 SESSION_REVOKED`.
   */
  async syncUser(
    claims: SupabaseJwtClaims,
    dto: SyncUserDto = {},
  ): Promise<{ user: SyncedUser; created: boolean; sessionClaimed: boolean }> {
    if (claims.is_anonymous === true) {
      throw new ForbiddenException(
        'Las sesiones anónimas no pueden registrarse',
      );
    }

    if (!isValidUuid(claims.session_id)) {
      throw createSessionRequiredException();
    }
    const sessionId = claims.session_id;
    const deviceLabel = cleanDeviceLabel(dto.deviceLabel);
    const shouldClaim = this.shouldClaimSession(dto);

    const existing = await this.findBySupabaseUid(claims.sub);
    if (existing) {
      return this.handleExistingUserSync(
        existing,
        sessionId,
        shouldClaim,
        deviceLabel,
      );
    }

    const email = clean(claims.email, 255)?.toLowerCase();
    if (!email) {
      throw new BadRequestException(
        'El token no contiene un correo electrónico',
      );
    }

    const meta = (claims.user_metadata ?? {}) as Record<string, unknown>;
    const [metaFirst, ...metaRest] = (
      clean(meta.nombre ?? meta.full_name, 201) ?? ''
    ).split(/\s+/);
    const firstName =
      clean(dto.firstName, 100) ??
      clean(metaFirst, 100) ??
      email.split('@')[0].slice(0, 100);
    const lastName =
      clean(dto.lastName, 100) ?? clean(metaRest.join(' '), 100) ?? '';
    const phone = clean(dto.phone, 20) ?? clean(meta.telefono, 20);

    try {
      // Creación anidada: Prisma inserta users + profiles en una sola transacción
      // y vincula de inmediato el `session_id` verificado del JWT.
      const user = await this.prisma.user.create({
        data: {
          supabaseUid: claims.sub,
          email,
          activeSessionId: sessionId,
          activeSessionStartedAt: new Date(),
          activeDeviceLabel: deviceLabel ?? null,
          profile: { create: { firstName, lastName, phone } },
        },
        select: INTERNAL_USER_SELECT,
      });
      return {
        user: toPublicSyncedUser(user),
        created: true,
        sessionClaimed: true,
      };
    } catch (err) {
      if ((err as { code?: string })?.code === 'P2002') {
        // Carrera entre dos peticiones simultáneas del mismo usuario.
        const raced = await this.findBySupabaseUid(claims.sub);
        if (raced) {
          return this.handleExistingUserSync(
            raced,
            sessionId,
            shouldClaim,
            deviceLabel,
          );
        }
        throw new ConflictException(
          'El correo ya está asociado a otra cuenta de PETLINK',
        );
      }
      this.logger.error('Error al registrar el usuario en PostgreSQL');
      throw new ServiceUnavailableException(
        'No fue posible completar el registro en este momento.',
      );
    }
  }

  /**
   * Libera la sesión activa únicamente si el `session_id` del JWT coincide con
   * `users.activeSessionId`. Si una sesión vieja/expulsada invoca logout,
   * deja intacta la sesión vigente del nuevo dispositivo.
   */
  async logout(
    claims: SupabaseJwtClaims,
  ): Promise<{ loggedOut: true; released: boolean }> {
    if (!isValidUuid(claims.session_id)) {
      throw createSessionRequiredException();
    }
    const sessionId = claims.session_id;

    const existing = await this.findBySupabaseUid(claims.sub);
    if (!existing) {
      return { loggedOut: true, released: false };
    }

    return runSerializableTransaction(
      this.prisma,
      async (tx) => {
        await lockUserRow(tx, existing.id);

        const locked = await tx.user.findUnique({
          where: { id: existing.id },
          select: { id: true, activeSessionId: true },
        });

        if (!locked || locked.activeSessionId !== sessionId) {
          return { loggedOut: true, released: false };
        }

        await tx.user.update({
          where: { id: existing.id },
          data: {
            activeSessionId: null,
            activeSessionStartedAt: null,
            activeDeviceLabel: null,
          },
        });

        return { loggedOut: true, released: true };
      },
      {
        logger: this.logger,
        operationErrorMessage:
          'No fue posible cerrar la sesión en este momento.',
      },
    );
  }

  private shouldClaimSession(dto: SyncUserDto): boolean {
    if (
      dto.authEvent === AuthSyncEvent.INITIAL_SESSION ||
      dto.authEvent === AuthSyncEvent.TOKEN_REFRESHED
    ) {
      return false;
    }
    if (dto.claimSession === false) {
      return false;
    }
    return (
      dto.authEvent === AuthSyncEvent.SIGNED_IN || dto.claimSession === true
    );
  }

  private async handleExistingUserSync(
    existing: InternalSyncedUser,
    sessionId: string,
    shouldClaim: boolean,
    deviceLabel: string | undefined,
  ): Promise<{ user: SyncedUser; created: false; sessionClaimed: boolean }> {
    if (!existing.isActive) {
      throw new ForbiddenException('Usuario inactivo');
    }

    if (!shouldClaim) {
      if (existing.activeSessionId !== sessionId) {
        throw createSessionRevokedException();
      }
      return {
        user: toPublicSyncedUser(existing),
        created: false,
        sessionClaimed: false,
      };
    }

    return runSerializableTransaction(
      this.prisma,
      async (tx) => {
        await lockUserRow(tx, existing.id);

        const locked = await tx.user.findUnique({
          where: { id: existing.id },
          select: INTERNAL_USER_SELECT,
        });

        if (!locked || !locked.isActive) {
          throw new ForbiddenException('Usuario inactivo');
        }

        const updated = await tx.user.update({
          where: { id: existing.id },
          data: {
            activeSessionId: sessionId,
            activeSessionStartedAt: new Date(),
            activeDeviceLabel: deviceLabel ?? null,
          },
          select: INTERNAL_USER_SELECT,
        });

        return {
          user: toPublicSyncedUser(updated),
          created: false,
          sessionClaimed: true,
        };
      },
      {
        logger: this.logger,
        operationErrorMessage:
          'No fue posible activar la sesión en este momento.',
      },
    );
  }

  private async findBySupabaseUid(
    supabaseUid: string,
  ): Promise<InternalSyncedUser | null> {
    try {
      return await this.prisma.user.findUnique({
        where: { supabaseUid },
        select: INTERNAL_USER_SELECT,
      });
    } catch {
      this.logger.error('Error al consultar el usuario en PostgreSQL');
      throw new ServiceUnavailableException(
        'No fue posible completar el registro en este momento.',
      );
    }
  }
}
