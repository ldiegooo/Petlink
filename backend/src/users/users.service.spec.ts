import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthenticatedUser } from '../auth/jwt-auth.guard';
import type { GlobalRole } from '../generated/prisma/enums';
import { UsersService } from './users.service';

const ADMIN_ID = '00000000-0000-4000-8000-000000000301';
const ADMIN_2_ID = '00000000-0000-4000-8000-000000000302';
const USER_ID = '00000000-0000-4000-8000-000000000303';
const INACTIVE_ID = '00000000-0000-4000-8000-000000000304';

const ADMIN_ACTOR: AuthenticatedUser = {
  sub: '11111111-1111-4111-8111-111111111301',
  userId: ADMIN_ID,
  email: 'admin1@petlink.test',
  role: 'ADMINISTRADOR',
};

interface FakeUser {
  id: string;
  email: string;
  role: GlobalRole;
  isActive: boolean;
  activeSessionId: string | null;
  activeSessionStartedAt: Date | null;
  activeDeviceLabel: string | null;
  createdAt: Date;
  updatedAt: Date;
  profile: { firstName: string; lastName: string; phone: string | null };
  _count: {
    ownedShelters: number;
    rescuerRequests: number;
    shelterAffiliations: number;
  };
}

function makeTransactionalPrisma(initialUsers: FakeUser[]) {
  const state = {
    users: initialUsers.map((u) => ({ ...u })),
    auditLogs: [] as Array<Record<string, unknown>>,
    lockCalls: [] as string[],
  };

  const makeClient = (working: {
    users: FakeUser[];
    auditLogs: Array<Record<string, unknown>>;
  }) => ({
    $queryRaw: jest.fn(async (_strings: TemplateStringsArray, id: string) => {
      state.lockCalls.push(`LOCK_USER:${id}`);
      return [{ id }];
    }),
    user: {
      findMany: jest.fn(async () => working.users.map((u) => ({ ...u }))),
      count: jest.fn(
        async ({
          where,
        }: { where?: { role?: GlobalRole; isActive?: boolean } } = {}) =>
          working.users.filter(
            (u) =>
              (where?.role === undefined || u.role === where.role) &&
              (where?.isActive === undefined || u.isActive === where.isActive),
          ).length,
      ),
      findUnique: jest.fn(async ({ where }: { where: { id: string } }) => {
        const found = working.users.find((u) => u.id === where.id);
        return found ? { ...found } : null;
      }),
      update: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Partial<FakeUser>;
        }) => {
          const found = working.users.find((u) => u.id === where.id);
          if (!found) throw new Error('Not found');
          Object.assign(found, data);
          return { ...found };
        },
      ),
    },
    userAuditLog: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: 'audit-1', createdAt: new Date(), ...data };
        working.auditLogs.push(row);
        return row;
      }),
      findMany: jest.fn(async ({ where }: { where?: { userId?: string } }) =>
        working.auditLogs.filter((l) => l.userId === where?.userId),
      ),
    },
  });

  const rootClient = makeClient(state);
  let failAuditOnce = false;

  const prisma = {
    ...rootClient,
    state,
    failNextAuditCreate: () => {
      failAuditOnce = true;
    },
    $transaction: jest.fn(
      async <T>(cb: (tx: any) => Promise<T>): Promise<T> => {
        // Snapshot para simular rollback atómico real de PostgreSQL si falla la auditoría
        const working = {
          users: state.users.map((u) => ({ ...u })),
          auditLogs: state.auditLogs.map((l) => ({ ...l })),
        };
        const txClient = makeClient(working);
        if (failAuditOnce) {
          failAuditOnce = false;
          txClient.userAuditLog.create.mockRejectedValueOnce(
            new Error('Simulated audit log write failure'),
          );
        }
        const res = await cb(txClient);
        // Commit solo si el callback terminó sin error
        state.users = working.users;
        state.auditLogs = working.auditLogs;
        return res;
      },
    ),
  };

  return prisma;
}

function buildSeed(twoAdmins = false): FakeUser[] {
  const now = new Date();
  const list: FakeUser[] = [
    {
      id: ADMIN_ID,
      email: 'admin1@petlink.test',
      role: 'ADMINISTRADOR',
      isActive: true,
      activeSessionId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      activeSessionStartedAt: now,
      activeDeviceLabel: 'Chrome · Windows',
      createdAt: now,
      updatedAt: now,
      profile: { firstName: 'Admin', lastName: 'Uno', phone: null },
      _count: { ownedShelters: 0, rescuerRequests: 0, shelterAffiliations: 0 },
    },
    {
      id: USER_ID,
      email: 'user@petlink.test',
      role: 'USUARIO',
      isActive: true,
      activeSessionId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      activeSessionStartedAt: now,
      activeDeviceLabel: 'Safari · iOS',
      createdAt: now,
      updatedAt: now,
      profile: { firstName: 'Ana', lastName: 'Pérez', phone: '4431112222' },
      _count: { ownedShelters: 1, rescuerRequests: 0, shelterAffiliations: 0 },
    },
    {
      id: INACTIVE_ID,
      email: 'inactive@petlink.test',
      role: 'USUARIO',
      isActive: false,
      activeSessionId: null,
      activeSessionStartedAt: null,
      activeDeviceLabel: null,
      createdAt: now,
      updatedAt: now,
      profile: { firstName: 'Carlos', lastName: 'Inactivo', phone: null },
      _count: { ownedShelters: 0, rescuerRequests: 0, shelterAffiliations: 0 },
    },
  ];
  if (twoAdmins) {
    list.push({
      id: ADMIN_2_ID,
      email: 'admin2@petlink.test',
      role: 'ADMINISTRADOR',
      isActive: true,
      activeSessionId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      activeSessionStartedAt: now,
      activeDeviceLabel: 'Firefox · Linux',
      createdAt: now,
      updatedAt: now,
      profile: { firstName: 'Admin', lastName: 'Dos', phone: null },
      _count: { ownedShelters: 0, rescuerRequests: 0, shelterAffiliations: 0 },
    });
  }
  return list;
}

describe('UsersService (unit — Sprint 4 Bloque 4)', () => {
  it('cambia rol con bloqueo de fila y registra auditoría ROLE_CHANGED sin exponer activeSessionId', async () => {
    const prisma = makeTransactionalPrisma(buildSeed());
    const service = new UsersService(prisma as unknown as PrismaService);

    const updated = await service.updateUserRole(
      USER_ID,
      { role: 'RESCATISTA', reason: 'Verificación extraordinaria completada' },
      ADMIN_ACTOR,
    );

    expect(updated.role).toBe('RESCATISTA');
    expect(updated.hasActiveSession).toBe(true);
    expect(updated).not.toHaveProperty('activeSessionId');
    expect(updated).not.toHaveProperty('supabaseUid');
    expect(prisma.state.lockCalls).toContain(`LOCK_USER:${USER_ID}`);
    expect(prisma.state.auditLogs).toHaveLength(1);
    expect(prisma.state.auditLogs[0]).toMatchObject({
      userId: USER_ID,
      actorId: ADMIN_ID,
      action: 'ROLE_CHANGED',
      previousRole: 'USUARIO',
      newRole: 'RESCATISTA',
    });
  });

  it('impide autodegradación y autodesactivación del administrador', async () => {
    const prisma = makeTransactionalPrisma(buildSeed(true));
    const service = new UsersService(prisma as unknown as PrismaService);

    await expect(
      service.updateUserRole(
        ADMIN_ID,
        { role: 'USUARIO', reason: 'Intento de autodegradación' },
        ADMIN_ACTOR,
      ),
    ).rejects.toThrow(ConflictException);

    await expect(
      service.updateUserStatus(
        ADMIN_ID,
        { isActive: false, reason: 'Intento de autodesactivación' },
        ADMIN_ACTOR,
      ),
    ).rejects.toThrow(ConflictException);

    expect(prisma.state.auditLogs).toHaveLength(0);
  });

  it('impide degradar o desactivar al último administrador activo (protección de lockout)', async () => {
    const prisma = makeTransactionalPrisma(buildSeed(false));
    const service = new UsersService(prisma as unknown as PrismaService);
    const otherActor: AuthenticatedUser = {
      sub: '11111111-1111-4111-8111-111111111399',
      userId: '00000000-0000-4000-8000-000000000399',
      email: 'otro@petlink.test',
      role: 'ADMINISTRADOR',
    };

    await expect(
      service.updateUserRole(
        ADMIN_ID,
        { role: 'USUARIO', reason: 'Intento de degradar último admin' },
        otherActor,
      ),
    ).rejects.toThrow(ConflictException);

    await expect(
      service.updateUserStatus(
        ADMIN_ID,
        { isActive: false, reason: 'Intento de desactivar último admin' },
        otherActor,
      ),
    ).rejects.toThrow(ConflictException);

    expect(prisma.state.auditLogs).toHaveLength(0);
  });

  it('desactivar revoca la sesión activa y registra DEACTIVATED; activar restaura acceso y registra ACTIVATED', async () => {
    const prisma = makeTransactionalPrisma(buildSeed());
    const service = new UsersService(prisma as unknown as PrismaService);

    const deactivated = await service.updateUserStatus(
      USER_ID,
      { isActive: false, reason: 'Incumplimiento grave de políticas' },
      ADMIN_ACTOR,
    );
    expect(deactivated.isActive).toBe(false);
    expect(deactivated.hasActiveSession).toBe(false);
    expect(
      prisma.state.users.find((u) => u.id === USER_ID)?.activeSessionId,
    ).toBeNull();
    expect(prisma.state.auditLogs[0]).toMatchObject({
      action: 'DEACTIVATED',
      previousIsActive: true,
      newIsActive: false,
    });

    const activated = await service.updateUserStatus(
      USER_ID,
      { isActive: true, reason: 'Aclaración aprobada por administración' },
      ADMIN_ACTOR,
    );
    expect(activated.isActive).toBe(true);
    expect(prisma.state.auditLogs[1]).toMatchObject({
      action: 'ACTIVATED',
      previousIsActive: false,
      newIsActive: true,
    });
  });

  it('revocar sesión limpia activeSessionId sin desactivar la cuenta y registra SESSION_REVOKED', async () => {
    const prisma = makeTransactionalPrisma(buildSeed());
    const service = new UsersService(prisma as unknown as PrismaService);

    const result = await service.revokeUserSession(
      USER_ID,
      { reason: 'Cierre preventivo por reporte de robo de dispositivo' },
      ADMIN_ACTOR,
    );

    expect(result.hadActiveSession).toBe(true);
    expect(result.user.isActive).toBe(true);
    expect(result.user.hasActiveSession).toBe(false);
    expect(prisma.state.auditLogs[0]).toMatchObject({
      action: 'SESSION_REVOKED',
      userId: USER_ID,
      actorId: ADMIN_ID,
    });
  });

  it('rollback atómico: si falla el registro de auditoría, el cambio en User NO se persiste (sin inconsistencias)', async () => {
    const prisma = makeTransactionalPrisma(buildSeed());
    const service = new UsersService(prisma as unknown as PrismaService);

    prisma.failNextAuditCreate();

    await expect(
      service.updateUserRole(
        USER_ID,
        { role: 'RESCATISTA', reason: 'Cambio que fallará al auditar' },
        ADMIN_ACTOR,
      ),
    ).rejects.toThrow(ServiceUnavailableException);

    // El rol del usuario sigue siendo USUARIO y no quedó auditoría huérfana
    expect(prisma.state.users.find((u) => u.id === USER_ID)?.role).toBe(
      'USUARIO',
    );
    expect(prisma.state.auditLogs).toHaveLength(0);
  });

  it('valida UUID inválido (400), motivo insuficiente (400) y usuario inexistente (404)', async () => {
    const prisma = makeTransactionalPrisma(buildSeed());
    const service = new UsersService(prisma as unknown as PrismaService);

    await expect(service.findByIdForAdmin('no-uuid')).rejects.toThrow(
      BadRequestException,
    );
    await expect(
      service.findByIdForAdmin('00000000-0000-4000-8000-000000000999'),
    ).rejects.toThrow(NotFoundException);
    await expect(
      service.updateUserStatus(
        USER_ID,
        { isActive: false, reason: 'corto' },
        ADMIN_ACTOR,
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
