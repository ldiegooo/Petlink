import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { GlobalRole } from '../generated/prisma/enums';
import type { SupabaseJwtClaims } from './supabase-jwt.verifier';
import type { SyncUserDto } from './dto/sync-user.dto';

export interface SyncedUser {
  id: string;
  supabaseUid: string;
  email: string;
  role: GlobalRole;
  isActive: boolean;
}

const USER_SELECT = {
  id: true,
  supabaseUid: true,
  email: true,
  role: true,
  isActive: true,
} as const;

const clean = (value: unknown, max: number): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : undefined;
};

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Alta idempotente en public.users (+ profiles) del usuario autenticado en
   * Supabase Auth. Si ya existe, lo devuelve sin modificar (nunca cambia rol).
   * Al crear, el rol es siempre el valor por defecto de la BD (USUARIO).
   */
  async syncUser(
    claims: SupabaseJwtClaims,
    dto: SyncUserDto = {},
  ): Promise<{ user: SyncedUser; created: boolean }> {
    if (claims.is_anonymous === true) {
      throw new ForbiddenException(
        'Las sesiones anónimas no pueden registrarse',
      );
    }

    const existing = await this.findBySupabaseUid(claims.sub);
    if (existing) return this.ensureActive(existing, false);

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
      // Creación anidada: Prisma inserta users + profiles en una sola transacción.
      const user = await this.prisma.user.create({
        data: {
          supabaseUid: claims.sub,
          email,
          profile: { create: { firstName, lastName, phone } },
        },
        select: USER_SELECT,
      });
      return { user, created: true };
    } catch (err) {
      if ((err as { code?: string })?.code === 'P2002') {
        // Carrera entre dos peticiones simultáneas del mismo usuario.
        const raced = await this.findBySupabaseUid(claims.sub);
        if (raced) return this.ensureActive(raced, false);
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

  private async findBySupabaseUid(
    supabaseUid: string,
  ): Promise<SyncedUser | null> {
    try {
      return await this.prisma.user.findUnique({
        where: { supabaseUid },
        select: USER_SELECT,
      });
    } catch {
      this.logger.error('Error al consultar el usuario en PostgreSQL');
      throw new ServiceUnavailableException(
        'No fue posible completar el registro en este momento.',
      );
    }
  }

  private ensureActive(user: SyncedUser, created: boolean) {
    if (!user.isActive) throw new ForbiddenException('Usuario inactivo');
    return { user, created };
  }
}
