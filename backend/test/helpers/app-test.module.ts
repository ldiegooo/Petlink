/**
 * app-test.module.ts
 * ─────────────────────────────────────────────────────────────
 * Módulo NestJS de prueba aislado que usa los guards REALES de producción
 * (src/auth): SupabaseJwtVerifier + JwtAuthGuard + RolesGuard.
 *
 * Solo se sustituyen las dependencias externas:
 *   - JWKS remoto de Supabase → JWKS local con clave efímera (jwt-test.helper)
 *   - PrismaService           → repositorio en memoria (TEST_USERS)
 * No se contacta Supabase, PostgreSQL ni MongoDB.
 * ─────────────────────────────────────────────────────────────
 */

import * as crypto from 'crypto';
import { Controller, Get, Module, Request, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtAuthGuard, AuthenticatedUser } from '../../src/auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../../src/auth/roles.guard';
import {
  SUPABASE_JWT_KEY_RESOLVER,
  SupabaseJwtVerifier,
} from '../../src/auth/supabase-jwt.verifier';
import { PrismaService } from '../../src/prisma/prisma.service';
import {
  TEST_SUPABASE_URL,
  TestRole,
  testKeyResolver,
} from './jwt-test.helper';

// ─── Usuarios sintéticos de public.users ──────────────────────────────────

export interface TestDbUser {
  id: string;
  supabaseUid: string;
  email: string;
  role: TestRole;
  isActive: boolean;
}

export const TEST_USERS = {
  usuario: {
    id: '00000000-0000-4000-8000-000000000101',
    supabaseUid: '11111111-1111-4111-8111-111111111101',
    email: 'usuario@petlink.test',
    role: 'USUARIO',
    isActive: true,
  },
  rescatista: {
    id: '00000000-0000-4000-8000-000000000102',
    supabaseUid: '11111111-1111-4111-8111-111111111102',
    email: 'rescatista@petlink.test',
    role: 'RESCATISTA',
    isActive: true,
  },
  administrador: {
    id: '00000000-0000-4000-8000-000000000103',
    supabaseUid: '11111111-1111-4111-8111-111111111103',
    email: 'admin@petlink.test',
    role: 'ADMINISTRADOR',
    isActive: true,
  },
  inactivo: {
    id: '00000000-0000-4000-8000-000000000104',
    supabaseUid: '11111111-1111-4111-8111-111111111104',
    email: 'inactivo@petlink.test',
    role: 'ADMINISTRADOR',
    isActive: false,
  },
} satisfies Record<string, TestDbUser>;

/** UID de Supabase válido que no existe en public.users. */
export const UNREGISTERED_SUPABASE_UID = '11111111-1111-4111-8111-111111111199';

/** Mock mínimo de PrismaService (solo lectura de `user.findUnique`). */
export function createPrismaMock(
  seed: TestDbUser[] = Object.values(TEST_USERS),
) {
  // Copia para que las altas de una suite no afecten a otras.
  const users: TestDbUser[] = seed.map((u) => ({ ...u }));
  const profiles: Array<Record<string, unknown>> = [];
  return {
    users,
    profiles,
    user: {
      create: jest.fn(
        async ({
          data,
        }: {
          data: {
            supabaseUid: string;
            email: string;
            profile?: { create: Record<string, unknown> };
          };
        }) => {
          if (
            users.some(
              (u) =>
                u.supabaseUid === data.supabaseUid || u.email === data.email,
            )
          ) {
            throw Object.assign(new Error('Unique constraint failed'), {
              code: 'P2002',
            });
          }
          const created: TestDbUser = {
            id: crypto.randomUUID(),
            supabaseUid: data.supabaseUid,
            email: data.email,
            role: 'USUARIO', // valor por defecto de la BD
            isActive: true,
          };
          users.push(created);
          if (data.profile) {
            profiles.push({ userId: created.id, ...data.profile.create });
          }
          return { ...created };
        },
      ),
      findUnique: jest.fn(
        async ({ where }: { where: { supabaseUid?: string; id?: string } }) => {
          const found = users.find(
            (u) =>
              (where.supabaseUid !== undefined &&
                u.supabaseUid === where.supabaseUid) ||
              (where.id !== undefined && u.id === where.id),
          );
          return found ? { ...found } : null;
        },
      ),
    },
  };
}

/** ConfigService de prueba: solo SUPABASE_URL (sin secretos). */
export function createConfigMock(overrides: Record<string, unknown> = {}) {
  const values: Record<string, unknown> = {
    NODE_ENV: 'test',
    SUPABASE_URL: TEST_SUPABASE_URL,
    ...overrides,
  };
  return {
    get: jest.fn((key: string, defaultValue?: unknown) =>
      key in values ? values[key] : defaultValue,
    ),
  };
}

/** Proveedores de autenticación reales con dependencias externas simuladas. */
export function authTestProviders(
  prismaMock = createPrismaMock(),
  configMock = createConfigMock(),
) {
  return [
    SupabaseJwtVerifier,
    JwtAuthGuard,
    RolesGuard,
    { provide: SUPABASE_JWT_KEY_RESOLVER, useValue: testKeyResolver },
    { provide: PrismaService, useValue: prismaMock },
    { provide: ConfigService, useValue: configMock },
  ];
}

// ─── Controlador de prueba ─────────────────────────────────────────────────

/**
 *   GET /api/v1/test/public    → sin guards (200 siempre)
 *   GET /api/v1/test/me        → JwtAuthGuard
 *   GET /api/v1/test/admin     → JwtAuthGuard + RolesGuard(ADMINISTRADOR)
 *   GET /api/v1/test/rescuer   → JwtAuthGuard + RolesGuard(RESCATISTA)
 */
@Controller('test')
export class TestController {
  @Get('public')
  getPublic() {
    return { status: 'ok', message: 'Endpoint público sin autenticación' };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  getMe(@Request() req: { user: AuthenticatedUser }) {
    return { status: 'ok', user: req.user };
  }

  @Get('admin')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMINISTRADOR')
  getAdminOnly() {
    return { status: 'ok', message: 'Acceso exclusivo ADMINISTRADOR' };
  }

  @Get('rescuer')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('RESCATISTA')
  getRescuerOnly() {
    return { status: 'ok', message: 'Acceso exclusivo RESCATISTA' };
  }
}

@Module({
  controllers: [TestController],
  providers: authTestProviders(),
})
export class AppTestModule {}
