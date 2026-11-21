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
import { ShelterOwnerGuard } from '../../src/auth/shelter-owner.guard';
import { ShelterAffiliateGuard } from '../../src/auth/shelter-affiliate.guard';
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

export type TestRescuerRequestStatus =
  'PENDIENTE' | 'APROBADA' | 'RECHAZADA' | 'SUSPENDIDA' | 'REVOCADA';

export interface TestDbRescuerRequest {
  id: string;
  userId: string;
  phone: string;
  inePath: string;
  motivation: string;
  experience: string | null;
  status: TestRescuerRequestStatus;
  reviewedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface TestDbRescuerRequestReview {
  id: string;
  requestId: string;
  reviewerId: string;
  previousStatus: TestRescuerRequestStatus;
  newStatus: TestRescuerRequestStatus;
  reason: string | null;
  createdAt: Date;
}

export type TestAffiliationStatus =
  'PENDIENTE' | 'APROBADA' | 'RECHAZADA' | 'REVOCADA' | 'RETIRADA';

export type TestAffiliationActorRole =
  'TITULAR_AFILIACION' | 'RESPONSABLE_REFUGIO';

export interface TestDbShelterAffiliation {
  id: string;
  shelterId: string;
  rescuerId: string;
  message: string | null;
  status: TestAffiliationStatus;
  resolvedAt: Date | null;
  rejectedAt: Date | null;
  withdrawnAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface TestDbShelterAffiliationHistory {
  id: string;
  affiliationId: string;
  actorId: string;
  actorRole: TestAffiliationActorRole;
  actorGlobalRole: TestRole;
  previousStatus: TestAffiliationStatus;
  newStatus: TestAffiliationStatus;
  reason: string | null;
  createdAt: Date;
}

export type TestAdoptionPetStatus =
  'DISPONIBLE' | 'EN_PROCESO' | 'ADOPTADO' | 'PAUSADO';

export interface TestDbMedicalRecord {
  id: string;
  petId: string;
  vaccinated: boolean;
  vaccinationDetails: string | null;
  dewormed: boolean;
  dewormingDetails: string | null;
  sterilized: boolean;
  healthConditions: string | null;
  specialCare: string | null;
  internalNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface TestDbAdoptionPet {
  id: string;
  shelterId: string;
  name: string;
  species: 'PERRO' | 'GATO' | 'OTRO';
  breed: string;
  sex: 'MACHO' | 'HEMBRA';
  size: 'PEQUENO' | 'MEDIANO' | 'GRANDE';
  ageCategory: 'CACHORRO' | 'JOVEN' | 'ADULTO' | 'SENIOR';
  ageMonths: number | null;
  description: string;
  photoPaths: string[];
  energyLevel: 'BAJO' | 'MEDIO' | 'ALTO';
  handlingLevel: 'FACIL' | 'MODERADO' | 'REQUIERE_EXPERIENCIA';
  trainingLevel: 'NINGUNO' | 'BASICO' | 'AVANZADO';
  goodWithPeople: boolean;
  goodWithKids: boolean;
  goodWithDogs: boolean;
  goodWithCats: boolean;
  apartmentFriendly: boolean;
  yardRequired: boolean;
  status: TestAdoptionPetStatus;
  createdAt: Date;
  updatedAt: Date;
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
  const rescuerRequests: TestDbRescuerRequest[] = [];
  const rescuerRequestReviews: TestDbRescuerRequestReview[] = [];
  const shelterAffiliations: TestDbShelterAffiliation[] = [];
  const shelterAffiliationHistory: TestDbShelterAffiliationHistory[] = [];
  const adoptionPets: TestDbAdoptionPet[] = [];
  const medicalRecords: TestDbMedicalRecord[] = [];
  const lockCalls: string[] = [];

  const projectUser = (
    user: TestDbUser,
    select?: Record<string, unknown>,
  ): Record<string, unknown> => {
    const profile = profiles.find((p) => p.userId === user.id) ?? {
      userId: user.id,
      firstName: 'Nombre',
      lastName: 'Apellido',
      phone: '4431234567',
      avatarUrl: null,
    };
    if (!select) return { ...user };
    const projected: Record<string, unknown> = {};
    for (const [key, enabled] of Object.entries(select)) {
      if (!enabled) continue;
      if (key === 'profile') {
        projected.profile = profile ? { ...profile } : null;
      } else if (key in user) {
        projected[key] = (user as unknown as Record<string, unknown>)[key];
      }
    }
    return projected;
  };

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

  const projectRescuerRequest = (
    reqItem: TestDbRescuerRequest,
    select?: Record<string, unknown>,
  ): Record<string, unknown> => {
    if (!select) return { ...reqItem };
    const projected: Record<string, unknown> = {};
    for (const [key, enabled] of Object.entries(select)) {
      if (!enabled) continue;
      if (key === 'user') {
        const u = users.find((usr) => usr.id === reqItem.userId) ?? null;
        const userSelect =
          typeof enabled === 'object' && enabled !== null
            ? ((enabled as { select?: Record<string, unknown> }).select ??
              undefined)
            : undefined;
        projected.user = u ? projectUser(u, userSelect) : null;
      } else if (key === 'reviews') {
        projected.reviews = rescuerRequestReviews
          .filter((r) => r.requestId === reqItem.id)
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .map((r) => ({ ...r }));
      } else if (key in reqItem) {
        projected[key] = (reqItem as unknown as Record<string, unknown>)[key];
      }
    }
    return projected;
  };

  const projectAffiliation = (
    aff: TestDbShelterAffiliation,
    select?: Record<string, unknown>,
  ): Record<string, unknown> => {
    if (!select) return { ...aff };
    const projected: Record<string, unknown> = {};
    for (const [key, enabled] of Object.entries(select)) {
      if (!enabled) continue;
      if (key === 'shelter') {
        const sh = shelters.find((s) => s.id === aff.shelterId) ?? null;
        projected.shelter = sh ? { ...sh } : null;
      } else if (key === 'rescuer') {
        const u = users.find((usr) => usr.id === aff.rescuerId) ?? null;
        const userSelect =
          typeof enabled === 'object' && enabled !== null
            ? ((enabled as { select?: Record<string, unknown> }).select ??
              undefined)
            : undefined;
        projected.rescuer = u ? projectUser(u, userSelect) : null;
      } else if (key === 'history') {
        projected.history = shelterAffiliationHistory
          .filter((h) => h.affiliationId === aff.id)
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .map((h) => ({ ...h }));
      } else if (key in aff) {
        projected[key] = (aff as unknown as Record<string, unknown>)[key];
      }
    }
    return projected;
  };

  const projectMedicalRecord = (
    med: TestDbMedicalRecord,
    select?: Record<string, unknown>,
  ): Record<string, unknown> => {
    if (!select) return { ...med };
    const projected: Record<string, unknown> = {};
    for (const [key, enabled] of Object.entries(select)) {
      if (!enabled) continue;
      if (key in med) {
        projected[key] = (med as unknown as Record<string, unknown>)[key];
      }
    }
    return projected;
  };

  const projectAdoptionPet = (
    pet: TestDbAdoptionPet,
    select?: Record<string, unknown>,
  ): Record<string, unknown> => {
    const shelter = shelters.find((s) => s.id === pet.shelterId) ?? null;
    const med = medicalRecords.find((m) => m.petId === pet.id) ?? null;
    if (!select) return { ...pet, shelter, medicalRecord: med };
    const projected: Record<string, unknown> = {};
    for (const [key, enabled] of Object.entries(select)) {
      if (!enabled) continue;
      if (key === 'shelter') {
        const shSelect =
          typeof enabled === 'object' && enabled !== null
            ? ((enabled as { select?: Record<string, unknown> }).select ??
              undefined)
            : undefined;
        projected.shelter = shelter ? projectShelter(shelter, shSelect) : null;
      } else if (key === 'medicalRecord') {
        const medSelect =
          typeof enabled === 'object' && enabled !== null
            ? ((enabled as { select?: Record<string, unknown> }).select ??
              undefined)
            : undefined;
        projected.medicalRecord = med
          ? projectMedicalRecord(med, medSelect)
          : null;
      } else if (key in pet) {
        projected[key] = (pet as unknown as Record<string, unknown>)[key];
      }
    }
    return projected;
  };

  const matchesAdoptionWhere = (
    pet: TestDbAdoptionPet,
    where?: Record<string, any>,
  ): boolean => {
    if (!where) return true;
    const shelter = shelters.find((s) => s.id === pet.shelterId);
    const med = medicalRecords.find((m) => m.petId === pet.id);

    for (const [key, expected] of Object.entries(where)) {
      if (expected === undefined) continue;
      if (key === 'shelter') {
        if (!shelter) return false;
        if (
          expected.status !== undefined &&
          shelter.status !== expected.status
        ) {
          return false;
        }
      } else if (key === 'medicalRecord') {
        if (!med) return false;
        for (const [mKey, mVal] of Object.entries(expected)) {
          if (
            mVal !== undefined &&
            (med as unknown as Record<string, unknown>)[mKey] !== mVal
          ) {
            return false;
          }
        }
      } else if (
        (pet as unknown as Record<string, unknown>)[key] !== expected
      ) {
        return false;
      }
    }
    return true;
  };

  const baseMock = {
    users,
    profiles,
    shelters,
    shelterVerifications,
    rescuerRequests,
    rescuerRequestReviews,
    shelterAffiliations,
    shelterAffiliationHistoryIdMap: shelterAffiliationHistory,
    adoptionPets,
    medicalRecords,
    lockCalls,
    $queryRaw: jest.fn(async (strings: TemplateStringsArray, id: string) => {
      const sql = strings.join('?');
      if (sql.includes('"shelters"')) lockCalls.push(`LOCK_SHELTER:${id}`);
      if (sql.includes('"users"')) lockCalls.push(`LOCK_USER:${id}`);
      if (sql.includes('"rescuer_requests"'))
        lockCalls.push(`LOCK_REQUEST:${id}`);
      if (sql.includes('"shelter_affiliations"'))
        lockCalls.push(`LOCK_AFFILIATION:${id}`);
      return [{ id }];
    }),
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
        async ({
          where,
          select,
        }: {
          where: { supabaseUid?: string; id?: string };
          select?: Record<string, unknown>;
        }) => {
          const found = users.find(
            (u) =>
              (where.supabaseUid !== undefined &&
                u.supabaseUid === where.supabaseUid) ||
              (where.id !== undefined && u.id === where.id),
          );
          return found ? projectUser(found, select) : null;
        },
      ),
      update: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Partial<TestDbUser>;
        }) => {
          const found = users.find((u) => u.id === where.id);
          if (!found) {
            throw Object.assign(new Error('Record not found'), {
              code: 'P2025',
            });
          }
          if (data.role !== undefined) found.role = data.role;
          if (data.isActive !== undefined) found.isActive = data.isActive;
          return { ...found };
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
    rescuerRequest: {
      create: jest.fn(
        async ({
          data,
          select,
        }: {
          data: {
            userId: string;
            phone: string;
            inePath: string;
            motivation: string;
            experience?: string | null;
            status?: TestRescuerRequestStatus;
          };
          select?: Record<string, unknown>;
        }) => {
          const now = new Date();
          const created: TestDbRescuerRequest = {
            id: crypto.randomUUID(),
            userId: data.userId,
            phone: data.phone,
            inePath: data.inePath,
            motivation: data.motivation,
            experience: data.experience ?? null,
            status: data.status ?? 'PENDIENTE',
            reviewedAt: null,
            createdAt: now,
            updatedAt: now,
          };
          rescuerRequests.push(created);
          return projectRescuerRequest(created, select);
        },
      ),
      findMany: jest.fn(
        async ({
          where,
          select,
        }: {
          where?: { userId?: string; status?: TestRescuerRequestStatus };
          select?: Record<string, unknown>;
        } = {}) => {
          return rescuerRequests
            .filter(
              (r) =>
                (where?.userId === undefined || r.userId === where.userId) &&
                (where?.status === undefined || r.status === where.status),
            )
            .map((r) => projectRescuerRequest(r, select));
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
          const found = rescuerRequests.find((r) => r.id === where.id);
          return found ? projectRescuerRequest(found, select) : null;
        },
      ),
      updateMany: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { id?: string; status?: TestRescuerRequestStatus };
          data: Partial<TestDbRescuerRequest>;
        }) => {
          let count = 0;
          for (const r of rescuerRequests) {
            if (
              (where.id === undefined || r.id === where.id) &&
              (where.status === undefined || r.status === where.status)
            ) {
              if (data.status !== undefined) r.status = data.status;
              if (data.reviewedAt !== undefined) r.reviewedAt = data.reviewedAt;
              r.updatedAt = new Date();
              count += 1;
            }
          }
          return { count };
        },
      ),
    },
    rescuerRequestReview: {
      create: jest.fn(
        async ({
          data,
        }: {
          data: {
            requestId: string;
            reviewerId: string;
            previousStatus: TestRescuerRequestStatus;
            newStatus: TestRescuerRequestStatus;
            reason?: string | null;
          };
        }) => {
          const created: TestDbRescuerRequestReview = {
            id: crypto.randomUUID(),
            requestId: data.requestId,
            reviewerId: data.reviewerId,
            previousStatus: data.previousStatus,
            newStatus: data.newStatus,
            reason: data.reason ?? null,
            createdAt: new Date(),
          };
          rescuerRequestReviews.push(created);
          return { ...created };
        },
      ),
    },
    shelterAffiliation: {
      create: jest.fn(
        async ({
          data,
          select,
        }: {
          data: {
            shelterId: string;
            rescuerId: string;
            message?: string | null;
            status?: TestAffiliationStatus;
          };
          select?: Record<string, unknown>;
        }) => {
          const now = new Date();
          const created: TestDbShelterAffiliation = {
            id: crypto.randomUUID(),
            shelterId: data.shelterId,
            rescuerId: data.rescuerId,
            message: data.message ?? null,
            status: data.status ?? 'PENDIENTE',
            resolvedAt: null,
            rejectedAt: null,
            withdrawnAt: null,
            createdAt: now,
            updatedAt: now,
          };
          shelterAffiliations.push(created);
          return projectAffiliation(created, select);
        },
      ),
      findMany: jest.fn(
        async ({
          where,
          select,
        }: {
          where?: {
            shelterId?: string;
            rescuerId?: string;
            status?: TestAffiliationStatus;
          };
          select?: Record<string, unknown>;
        } = {}) => {
          return shelterAffiliations
            .filter(
              (a) =>
                (where?.shelterId === undefined ||
                  a.shelterId === where.shelterId) &&
                (where?.rescuerId === undefined ||
                  a.rescuerId === where.rescuerId) &&
                (where?.status === undefined || a.status === where.status),
            )
            .map((a) => projectAffiliation(a, select));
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
          const found = shelterAffiliations.find((a) => a.id === where.id);
          return found ? projectAffiliation(found, select) : null;
        },
      ),
      updateMany: jest.fn(
        async ({
          where,
          data,
        }: {
          where: {
            id?: string;
            shelterId?: string;
            status?: TestAffiliationStatus;
          };
          data: Partial<TestDbShelterAffiliation>;
        }) => {
          let count = 0;
          for (const a of shelterAffiliations) {
            if (
              (where.id === undefined || a.id === where.id) &&
              (where.shelterId === undefined ||
                a.shelterId === where.shelterId) &&
              (where.status === undefined || a.status === where.status)
            ) {
              if (data.status !== undefined) a.status = data.status;
              if (data.resolvedAt !== undefined) a.resolvedAt = data.resolvedAt;
              if (data.rejectedAt !== undefined) a.rejectedAt = data.rejectedAt;
              if (data.withdrawnAt !== undefined)
                a.withdrawnAt = data.withdrawnAt;
              a.updatedAt = new Date();
              count += 1;
            }
          }
          return { count };
        },
      ),
    },
    shelterAffiliationHistory: {
      create: jest.fn(
        async ({
          data,
        }: {
          data: {
            affiliationId: string;
            actorId: string;
            actorRole: TestAffiliationActorRole;
            actorGlobalRole: TestRole;
            previousStatus: TestAffiliationStatus;
            newStatus: TestAffiliationStatus;
            reason?: string | null;
          };
        }) => {
          const created: TestDbShelterAffiliationHistory = {
            id: crypto.randomUUID(),
            affiliationId: data.affiliationId,
            actorId: data.actorId,
            actorRole: data.actorRole,
            actorGlobalRole: data.actorGlobalRole,
            previousStatus: data.previousStatus,
            newStatus: data.newStatus,
            reason: data.reason ?? null,
            createdAt: new Date(),
          };
          shelterAffiliationHistory.push(created);
          return { ...created };
        },
      ),
    },
    adoptionPet: {
      create: jest.fn(
        async ({
          data,
          select,
        }: {
          data: Omit<TestDbAdoptionPet, 'id' | 'createdAt' | 'updatedAt'> & {
            medicalRecord?: {
              create: Omit<
                TestDbMedicalRecord,
                'id' | 'petId' | 'createdAt' | 'updatedAt'
              >;
            };
          };
          select?: Record<string, unknown>;
        }) => {
          const now = new Date();
          const petId = crypto.randomUUID();
          const createdPet: TestDbAdoptionPet = {
            id: petId,
            shelterId: data.shelterId,
            name: data.name,
            species: data.species,
            breed: data.breed ?? 'Mestizo',
            sex: data.sex,
            size: data.size,
            ageCategory: data.ageCategory,
            ageMonths: data.ageMonths ?? null,
            description: data.description,
            photoPaths: [...(data.photoPaths ?? [])],
            energyLevel: data.energyLevel,
            handlingLevel: data.handlingLevel,
            trainingLevel: data.trainingLevel,
            goodWithPeople: data.goodWithPeople,
            goodWithKids: data.goodWithKids,
            goodWithDogs: data.goodWithDogs,
            goodWithCats: data.goodWithCats,
            apartmentFriendly: data.apartmentFriendly,
            yardRequired: data.yardRequired,
            status: data.status ?? 'DISPONIBLE',
            createdAt: now,
            updatedAt: now,
          };
          adoptionPets.push(createdPet);

          if (data.medicalRecord?.create) {
            const medData = data.medicalRecord.create;
            medicalRecords.push({
              id: crypto.randomUUID(),
              petId,
              vaccinated: medData.vaccinated,
              vaccinationDetails: medData.vaccinationDetails ?? null,
              dewormed: medData.dewormed,
              dewormingDetails: medData.dewormingDetails ?? null,
              sterilized: medData.sterilized,
              healthConditions: medData.healthConditions ?? null,
              specialCare: medData.specialCare ?? null,
              internalNotes: medData.internalNotes ?? null,
              createdAt: now,
              updatedAt: now,
            });
          }

          return projectAdoptionPet(createdPet, select);
        },
      ),
      findMany: jest.fn(
        async ({
          where,
          select,
          skip = 0,
          take,
        }: {
          where?: Record<string, any>;
          select?: Record<string, unknown>;
          skip?: number;
          take?: number;
        } = {}) => {
          const filtered = adoptionPets.filter((p) =>
            matchesAdoptionWhere(p, where),
          );
          const sliced =
            take !== undefined ? filtered.slice(skip, skip + take) : filtered;
          return sliced.map((p) => projectAdoptionPet(p, select));
        },
      ),
      count: jest.fn(
        async ({ where }: { where?: Record<string, any> } = {}) => {
          return adoptionPets.filter((p) => matchesAdoptionWhere(p, where))
            .length;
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
          const found = adoptionPets.find((p) => p.id === where.id);
          return found ? projectAdoptionPet(found, select) : null;
        },
      ),
      update: jest.fn(
        async ({
          where,
          data,
          select,
        }: {
          where: { id: string };
          data: Record<string, any>;
          select?: Record<string, unknown>;
        }) => {
          const found = adoptionPets.find((p) => p.id === where.id);
          if (!found) {
            throw Object.assign(new Error('Record not found'), {
              code: 'P2025',
            });
          }
          for (const [k, v] of Object.entries(data)) {
            if (k === 'medicalRecord') {
              const med = medicalRecords.find((m) => m.petId === found.id);
              if (v?.upsert) {
                if (med) {
                  Object.assign(med, v.upsert.update, {
                    updatedAt: new Date(),
                  });
                } else {
                  const now = new Date();
                  const c = v.upsert.create;
                  medicalRecords.push({
                    id: crypto.randomUUID(),
                    petId: found.id,
                    vaccinated: c.vaccinated ?? false,
                    vaccinationDetails: c.vaccinationDetails ?? null,
                    dewormed: c.dewormed ?? false,
                    dewormingDetails: c.dewormingDetails ?? null,
                    sterilized: c.sterilized ?? false,
                    healthConditions: c.healthConditions ?? null,
                    specialCare: c.specialCare ?? null,
                    internalNotes: c.internalNotes ?? null,
                    createdAt: now,
                    updatedAt: now,
                  });
                }
              } else if (v?.update && med) {
                Object.assign(med, v.update, { updatedAt: new Date() });
              }
            } else if (v !== undefined && k in found) {
              (found as unknown as Record<string, unknown>)[k] = v;
            }
          }
          found.updatedAt = new Date();
          return projectAdoptionPet(found, select);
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
    ShelterOwnerGuard,
    ShelterAffiliateGuard,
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
