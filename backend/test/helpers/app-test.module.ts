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

export type TestShelterStatus =
  'PENDIENTE' | 'APROBADO' | 'RECHAZADO' | 'SUSPENDIDO';

export interface TestDbShelter {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  address: string;
  city: string;
  state: string;
  contactEmail: string;
  contactPhone: string;
  websiteUrl: string | null;
  evidencePaths: string[];
  status: TestShelterStatus;
  verifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface TestDbShelterVerification {
  id: string;
  shelterId: string;
  reviewerId: string;
  previousStatus: TestShelterStatus;
  newStatus: TestShelterStatus;
  reason: string | null;
  createdAt: Date;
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

/** Mock en memoria de PrismaService para pruebas aisladas sin tocar PostgreSQL. */
export function createPrismaMock(
  seed: TestDbUser[] = Object.values(TEST_USERS),
) {
  // Copia para que las altas de una suite no afecten a otras.
  const users: TestDbUser[] = seed.map((u) => ({ ...u }));
  const profiles: Array<Record<string, unknown>> = [];
  const shelters: TestDbShelter[] = [];
  const shelterVerifications: TestDbShelterVerification[] = [];

  const projectShelter = (
    shelter: TestDbShelter,
    select?: Record<string, unknown>,
  ): Record<string, unknown> => {
    if (!select) return { ...shelter };
    const projected: Record<string, unknown> = {};
    for (const [key, enabled] of Object.entries(select)) {
      if (!enabled) continue;
      if (key === 'owner') {
        const owner = users.find((u) => u.id === shelter.ownerId) ?? null;
        projected.owner = owner ? { ...owner } : null;
      } else if (key === 'verifications') {
        projected.verifications = shelterVerifications
          .filter((v) => v.shelterId === shelter.id)
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .map((v) => ({ ...v }));
      } else if (key in shelter) {
        projected[key] = (shelter as unknown as Record<string, unknown>)[key];
      }
    }
    return projected;
  };

  const baseMock = {
    users,
    profiles,
    shelters,
    shelterVerifications,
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
    shelter: {
      create: jest.fn(
        async ({
          data,
          select,
        }: {
          data: Partial<TestDbShelter> & {
            ownerId: string;
            name: string;
            description: string;
            address: string;
            contactEmail: string;
            contactPhone: string;
          };
          select?: Record<string, unknown>;
        }) => {
          const now = new Date();
          const created: TestDbShelter = {
            id: crypto.randomUUID(),
            ownerId: data.ownerId,
            name: data.name,
            description: data.description,
            address: data.address,
            city: data.city ?? 'Morelia',
            state: data.state ?? 'Michoacán',
            contactEmail: data.contactEmail,
            contactPhone: data.contactPhone,
            websiteUrl: data.websiteUrl ?? null,
            evidencePaths: [...(data.evidencePaths ?? [])],
            status: data.status ?? 'PENDIENTE',
            verifiedAt: data.verifiedAt ?? null,
            createdAt: now,
            updatedAt: now,
          };
          shelters.push(created);
          return projectShelter(created, select);
        },
      ),
      findMany: jest.fn(
        async ({
          where,
          select,
        }: {
          where?: { ownerId?: string; status?: TestShelterStatus };
          select?: Record<string, unknown>;
        } = {}) => {
          return shelters
            .filter(
              (s) =>
                (where?.ownerId === undefined || s.ownerId === where.ownerId) &&
                (where?.status === undefined || s.status === where.status),
            )
            .map((s) => projectShelter(s, select));
        },
      ),
      findUnique: jest.fn(
        async ({
          where,
          select,
        }: {
          where: { id: string };
          select?: Record<string, unknown>;
        }) => {
          const found = shelters.find((s) => s.id === where.id);
          return found ? projectShelter(found, select) : null;
        },
      ),
      update: jest.fn(
        async ({
          where,
          data,
          select,
        }: {
          where: { id: string };
          data: Partial<TestDbShelter>;
          select?: Record<string, unknown>;
        }) => {
          const found = shelters.find((s) => s.id === where.id);
          if (!found) {
            throw Object.assign(new Error('Record not found'), {
              code: 'P2025',
            });
          }
          if (data.status !== undefined) found.status = data.status;
          if (data.verifiedAt !== undefined) found.verifiedAt = data.verifiedAt;
          found.updatedAt = new Date();
          return projectShelter(found, select);
        },
      ),
      updateMany: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { id?: string; status?: TestShelterStatus };
          data: Partial<TestDbShelter>;
        }) => {
          let count = 0;
          for (const s of shelters) {
            if (
              (where.id === undefined || s.id === where.id) &&
              (where.status === undefined || s.status === where.status)
            ) {
              if (data.status !== undefined) s.status = data.status;
              if (data.verifiedAt !== undefined) s.verifiedAt = data.verifiedAt;
              s.updatedAt = new Date();
              count += 1;
            }
          }
          return { count };
        },
      ),
    },
    shelterVerification: {
      create: jest.fn(
        async ({
          data,
        }: {
          data: {
            shelterId: string;
            reviewerId: string;
            previousStatus: TestShelterStatus;
            newStatus: TestShelterStatus;
            reason?: string | null;
          };
        }) => {
          const created: TestDbShelterVerification = {
            id: crypto.randomUUID(),
            shelterId: data.shelterId,
            reviewerId: data.reviewerId,
            previousStatus: data.previousStatus,
            newStatus: data.newStatus,
            reason: data.reason ?? null,
            createdAt: new Date(),
          };
          shelterVerifications.push(created);
          return { ...created };
        },
      ),
    },
  };

  return {
    ...baseMock,
    $transaction: jest.fn(
      async <T>(cb: (tx: typeof baseMock) => Promise<T>): Promise<T> =>
        cb(baseMock),
    ),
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
