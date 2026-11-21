import {
  BadRequestException,
  ConflictException,
  ExecutionContext,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthenticatedUser } from './jwt-auth.guard';
import { ShelterOwnerGuard } from './shelter-owner.guard';
import { ShelterAffiliateGuard } from './shelter-affiliate.guard';
import type { ShelterIdSourceConfig } from './shelter-id-source.decorator';

const OWNER_USER: AuthenticatedUser = {
  sub: '11111111-1111-4111-8111-111111111101',
  userId: '00000000-0000-4000-8000-000000000101',
  email: 'usuario@petlink.test',
  role: 'USUARIO',
};

const RESCUER_USER: AuthenticatedUser = {
  sub: '11111111-1111-4111-8111-111111111102',
  userId: '00000000-0000-4000-8000-000000000102',
  email: 'rescatista@petlink.test',
  role: 'RESCATISTA',
};

const ADMIN_USER: AuthenticatedUser = {
  sub: '11111111-1111-4111-8111-111111111103',
  userId: '00000000-0000-4000-8000-000000000103',
  email: 'admin@petlink.test',
  role: 'ADMINISTRADOR',
};

const SHELTER_ID = '33333333-3333-4333-8333-333333333301';

function createHttpContext(req: {
  user?: AuthenticatedUser;
  params?: Record<string, unknown>;
  body?: Record<string, unknown>;
  shelter?: unknown;
}): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => req,
    }),
  } as unknown as ExecutionContext;
}

describe('ShelterOwnerGuard & ShelterAffiliateGuard (TAREA-S3-04)', () => {
  let reflector: Reflector;
  let prismaMock: {
    user: { findUnique: jest.Mock };
    shelter: { findUnique: jest.Mock };
    shelterAffiliation: { findMany: jest.Mock };
  };

  beforeEach(() => {
    reflector = new Reflector();
    prismaMock = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: RESCUER_USER.userId,
          role: 'RESCATISTA',
          isActive: true,
        }),
      },
      shelter: { findUnique: jest.fn() },
      shelterAffiliation: { findMany: jest.fn() },
    };
  });

  describe('ShelterOwnerGuard', () => {
    let guard: ShelterOwnerGuard;

    beforeEach(() => {
      guard = new ShelterOwnerGuard(
        reflector,
        prismaMock as unknown as PrismaService,
      );
    });

    it('permite acceso (true) al Responsable Principal (ownerId === req.user.userId) aunque su rol global sea USUARIO', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
      prismaMock.shelter.findUnique.mockResolvedValueOnce({
        id: SHELTER_ID,
        ownerId: OWNER_USER.userId,
        status: 'APROBADO',
      });

      const req: any = {
        user: OWNER_USER,
        params: { shelterId: SHELTER_ID },
      };
      await expect(guard.canActivate(createHttpContext(req))).resolves.toBe(
        true,
      );
      expect(req.shelter).toEqual({
        id: SHELTER_ID,
        ownerId: OWNER_USER.userId,
        status: 'APROBADO',
      });
    });

    it('extrae shelterId desde body.shelterId cuando @ShelterIdSource("body", "shelterId") está configurado', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue({
        from: 'body',
        field: 'shelterId',
      } satisfies ShelterIdSourceConfig);
      prismaMock.shelter.findUnique.mockResolvedValueOnce({
        id: SHELTER_ID,
        ownerId: OWNER_USER.userId,
        status: 'APROBADO',
      });

      const req: any = {
        user: OWNER_USER,
        params: {},
        body: { shelterId: SHELTER_ID },
      };
      await expect(guard.canActivate(createHttpContext(req))).resolves.toBe(
        true,
      );
      expect(prismaMock.shelter.findUnique).toHaveBeenCalledWith({
        where: { id: SHELTER_ID },
        select: { id: true, ownerId: true, status: true },
      });
    });

    it('lanza 400 BadRequestException si el shelterId falta o no es un UUID válido', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
      const req = {
        user: OWNER_USER,
        params: { shelterId: 'no-es-un-uuid' },
      };
      await expect(guard.canActivate(createHttpContext(req))).rejects.toThrow(
        BadRequestException,
      );
      expect(prismaMock.shelter.findUnique).not.toHaveBeenCalled();
    });

    it('lanza 404 NotFoundException si el refugio no existe', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
      prismaMock.shelter.findUnique.mockResolvedValueOnce(null);

      const req = {
        user: OWNER_USER,
        params: { shelterId: SHELTER_ID },
      };
      await expect(guard.canActivate(createHttpContext(req))).rejects.toThrow(
        NotFoundException,
      );
    });

    it('lanza 403 ForbiddenException si el usuario es un rescatista afiliado o un ADMINISTRADOR que no es ownerId (RB-02, RB-04)', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
      prismaMock.shelter.findUnique.mockResolvedValue({
        id: SHELTER_ID,
        ownerId: OWNER_USER.userId,
        status: 'APROBADO',
      });

      await expect(
        guard.canActivate(
          createHttpContext({
            user: RESCUER_USER,
            params: { shelterId: SHELTER_ID },
          }),
        ),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        guard.canActivate(
          createHttpContext({
            user: ADMIN_USER,
            params: { shelterId: SHELTER_ID },
          }),
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('lanza 503 ServiceUnavailableException ante error de conexión en PostgreSQL', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
      prismaMock.shelter.findUnique.mockRejectedValueOnce(
        new Error('Connection lost'),
      );

      await expect(
        guard.canActivate(
          createHttpContext({
            user: OWNER_USER,
            params: { shelterId: SHELTER_ID },
          }),
        ),
      ).rejects.toThrow(ServiceUnavailableException);
    });
  });

  describe('ShelterAffiliateGuard', () => {
    let guard: ShelterAffiliateGuard;

    beforeEach(() => {
      guard = new ShelterAffiliateGuard(
        reflector,
        prismaMock as unknown as PrismaService,
      );
    });

    it('permite acceso (true) cuando el usuario tiene rol global RESCATISTA, afiliación APROBADA vigente y el refugio está APROBADO', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
      prismaMock.shelter.findUnique.mockResolvedValueOnce({
        id: SHELTER_ID,
        ownerId: OWNER_USER.userId,
        status: 'APROBADO',
      });
      prismaMock.shelterAffiliation.findMany.mockResolvedValueOnce([
        { id: 'aff-1' },
      ]);

      const req: any = {
        user: RESCUER_USER,
        params: { shelterId: SHELTER_ID },
      };
      await expect(guard.canActivate(createHttpContext(req))).resolves.toBe(
        true,
      );
    });

    it('lanza 403 ForbiddenException si el usuario tiene rol USUARIO (p. ej. rescatista suspendido/revocado globalmente, RB-20) sin consultar la BD', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);

      await expect(
        guard.canActivate(
          createHttpContext({
            user: OWNER_USER,
            params: { shelterId: SHELTER_ID },
          }),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(prismaMock.shelter.findUnique).not.toHaveBeenCalled();
    });

    it('lanza 404 NotFoundException si el refugio no existe', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
      prismaMock.shelter.findUnique.mockResolvedValueOnce(null);
      prismaMock.shelterAffiliation.findMany.mockResolvedValueOnce([]);

      await expect(
        guard.canActivate(
          createHttpContext({
            user: RESCUER_USER,
            params: { shelterId: SHELTER_ID },
          }),
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('lanza 403 ForbiddenException si el rescatista no tiene afiliación APROBADA en ese refugio', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
      prismaMock.shelter.findUnique.mockResolvedValueOnce({
        id: SHELTER_ID,
        ownerId: OWNER_USER.userId,
        status: 'APROBADO',
      });
      prismaMock.shelterAffiliation.findMany.mockResolvedValueOnce([]);

      await expect(
        guard.canActivate(
          createHttpContext({
            user: RESCUER_USER,
            params: { shelterId: SHELTER_ID },
          }),
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('lanza 409 ConflictException si el rescatista está afiliado pero el refugio fue SUSPENDIDO (RB-22)', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
      prismaMock.shelter.findUnique.mockResolvedValueOnce({
        id: SHELTER_ID,
        ownerId: OWNER_USER.userId,
        status: 'SUSPENDIDO',
      });
      prismaMock.shelterAffiliation.findMany.mockResolvedValueOnce([
        { id: 'aff-1' },
      ]);

      await expect(
        guard.canActivate(
          createHttpContext({
            user: RESCUER_USER,
            params: { shelterId: SHELTER_ID },
          }),
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('lanza 403 ForbiddenException si req.user está ausente en el contexto', async () => {
      await expect(
        guard.canActivate(
          createHttpContext({
            params: { shelterId: SHELTER_ID },
          }),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(prismaMock.user.findUnique).not.toHaveBeenCalled();
    });

    it('lanza 403 ForbiddenException cuando la consulta directa a User en PostgreSQL devuelve usuario inexistente, inactivo o con rol distinto a RESCATISTA', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
      prismaMock.shelter.findUnique.mockResolvedValue({
        id: SHELTER_ID,
        ownerId: OWNER_USER.userId,
        status: 'APROBADO',
      });
      prismaMock.shelterAffiliation.findMany.mockResolvedValue([
        { id: 'aff-1' },
      ]);

      // Caso 1: Usuario no existe en PostgreSQL
      prismaMock.user.findUnique.mockResolvedValueOnce(null);
      await expect(
        guard.canActivate(
          createHttpContext({
            user: RESCUER_USER,
            params: { shelterId: SHELTER_ID },
          }),
        ),
      ).rejects.toThrow(ForbiddenException);

      // Caso 2: Usuario inactivo en PostgreSQL
      prismaMock.user.findUnique.mockResolvedValueOnce({
        id: RESCUER_USER.userId,
        role: 'RESCATISTA',
        isActive: false,
      });
      await expect(
        guard.canActivate(
          createHttpContext({
            user: RESCUER_USER,
            params: { shelterId: SHELTER_ID },
          }),
        ),
      ).rejects.toThrow(ForbiddenException);

      // Caso 3: Rol en PostgreSQL degradado a USUARIO (suspensión/revocación concurrente)
      prismaMock.user.findUnique.mockResolvedValueOnce({
        id: RESCUER_USER.userId,
        role: 'USUARIO',
        isActive: true,
      });
      await expect(
        guard.canActivate(
          createHttpContext({
            user: RESCUER_USER,
            params: { shelterId: SHELTER_ID },
          }),
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('lanza 503 ServiceUnavailableException ante error inesperado de PostgreSQL en Promise.all', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
      prismaMock.shelter.findUnique.mockRejectedValueOnce(
        new Error('Database timeout'),
      );

      await expect(
        guard.canActivate(
          createHttpContext({
            user: RESCUER_USER,
            params: { shelterId: SHELTER_ID },
          }),
        ),
      ).rejects.toThrow(ServiceUnavailableException);
    });

    it('preserva y relanza una HttpException conocida sin convertirla en 503', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
      prismaMock.shelter.findUnique.mockRejectedValueOnce(
        new BadRequestException('Excepción HTTP explícita'),
      );

      await expect(
        guard.canActivate(
          createHttpContext({
            user: RESCUER_USER,
            params: { shelterId: SHELTER_ID },
          }),
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
