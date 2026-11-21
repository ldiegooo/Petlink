import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthenticatedUser } from '../auth/jwt-auth.guard';
import { SheltersService } from './shelters.service';
import { assertOwnedShelterEvidencePaths } from './shelter-evidence.policy';

const USER_1: AuthenticatedUser = {
  sub: '11111111-1111-4111-8111-111111111101',
  userId: '00000000-0000-4000-8000-000000000101',
  email: 'usuario@petlink.test',
  role: 'USUARIO',
};

const ADMIN_1: AuthenticatedUser = {
  sub: '11111111-1111-4111-8111-111111111103',
  userId: '00000000-0000-4000-8000-000000000103',
  email: 'admin@petlink.test',
  role: 'ADMINISTRADOR',
};

const SHELTER_ID = '33333333-3333-4333-8333-333333333301';
const FILE_UUID = '123e4567-e89b-42d3-a456-426614174000';

describe('SheltersService & shelter-evidence.policy (TAREA-S3-01)', () => {
  describe('assertOwnedShelterEvidencePaths()', () => {
    it('acepta rutas de objetos de Supabase Storage dentro de la carpeta del propio usuario', () => {
      const paths = [
        `evidencias-refugios/${USER_1.sub}/${FILE_UUID}.pdf`,
        `evidencias-refugios/${USER_1.sub}/${FILE_UUID}.jpg`,
      ];
      expect(assertOwnedShelterEvidencePaths(paths, USER_1.sub)).toEqual(paths);
      expect(assertOwnedShelterEvidencePaths(undefined, USER_1.sub)).toEqual(
        [],
      );
    });

    it.each([
      ['URL http externa', ['https://example.com/acta.pdf']],
      [
        'URL completa de Supabase Storage',
        [
          `https://proj.supabase.co/storage/v1/object/public/evidencias-refugios/${USER_1.sub}/${FILE_UUID}.pdf`,
        ],
      ],
      [
        'carpeta de otro usuario',
        [`evidencias-refugios/${ADMIN_1.sub}/${FILE_UUID}.pdf`],
      ],
      ['otro bucket', [`reportes-mascotas/${USER_1.sub}/${FILE_UUID}.jpg`]],
      [
        'path traversal',
        [
          `evidencias-refugios/${USER_1.sub}/../${ADMIN_1.sub}/${FILE_UUID}.pdf`,
        ],
      ],
      [
        'extensión no permitida (.exe)',
        [`evidencias-refugios/${USER_1.sub}/${FILE_UUID}.exe`],
      ],
      [
        'rutas duplicadas en la misma solicitud',
        [
          `evidencias-refugios/${USER_1.sub}/${FILE_UUID}.pdf`,
          `evidencias-refugios/${USER_1.sub}/${FILE_UUID}.pdf`,
        ],
      ],
    ])('rechaza %s con BadRequestException', (_label, invalidPaths) => {
      expect(() =>
        assertOwnedShelterEvidencePaths(invalidPaths, USER_1.sub),
      ).toThrow(BadRequestException);
    });
  });

  describe('SheltersService (unit)', () => {
    let service: SheltersService;
    let prismaMock: {
      shelter: {
        create: jest.Mock;
        findMany: jest.Mock;
        findUnique: jest.Mock;
        update: jest.Mock;
        updateMany: jest.Mock;
      };
      shelterVerification: {
        create: jest.Mock;
      };
      $transaction: jest.Mock;
    };

    beforeEach(() => {
      prismaMock = {
        shelter: {
          create: jest.fn(),
          findMany: jest.fn(),
          findUnique: jest.fn(),
          update: jest.fn(),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        shelterVerification: {
          create: jest.fn(),
        },
        $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) =>
          cb(prismaMock),
        ),
      };
      service = new SheltersService(prismaMock as unknown as PrismaService);
    });

    it('register() crea el refugio con estado PENDIENTE y ownerId del usuario autenticado', async () => {
      const evidencePath = `evidencias-refugios/${USER_1.sub}/${FILE_UUID}.pdf`;
      prismaMock.shelter.create.mockResolvedValue({
        id: SHELTER_ID,
        ownerId: USER_1.userId,
        name: 'Refugio San Francisco',
        status: 'PENDIENTE',
        evidencePaths: [evidencePath],
      });

      const res = await service.register(
        {
          name: '  Refugio San Francisco  ',
          description: 'Rescate y adopción responsable en Morelia',
          address: 'Av. Madero Poniente 1200',
          contactEmail: 'CONTACTO@Refugio.org',
          contactPhone: '4431112233',
          evidencePaths: [evidencePath],
        },
        USER_1,
      );

      expect(res.status).toBe('PENDIENTE');
      expect(prismaMock.shelter.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            ownerId: USER_1.userId,
            name: 'Refugio San Francisco',
            contactEmail: 'contacto@refugio.org',
            status: 'PENDIENTE',
            evidencePaths: [evidencePath],
          }),
        }),
      );
    });

    it('verifyShelter() rechaza transiciones redundantes con ConflictException (409) sin escribir ni insertar auditoría', async () => {
      prismaMock.shelter.findUnique.mockResolvedValue({
        id: SHELTER_ID,
        status: 'APROBADO',
        verifiedAt: new Date('2026-11-18T10:00:00.000Z'),
      });

      await expect(
        service.verifyShelter(SHELTER_ID, { status: 'APROBADO' }, ADMIN_1),
      ).rejects.toThrow(ConflictException);
      expect(prismaMock.shelter.updateMany).not.toHaveBeenCalled();
      expect(prismaMock.shelterVerification.create).not.toHaveBeenCalled();
    });

    it('verifyShelter() detecta condición de carrera (updateMany count === 0) y lanza 409 Conflict sin insertar auditoría duplicada', async () => {
      prismaMock.shelter.findUnique.mockResolvedValueOnce({
        id: SHELTER_ID,
        status: 'PENDIENTE',
        verifiedAt: null,
      });
      // Otro administrador modificó el estado entre la lectura y el updateMany
      prismaMock.shelter.updateMany.mockResolvedValueOnce({ count: 0 });

      await expect(
        service.verifyShelter(SHELTER_ID, { status: 'APROBADO' }, ADMIN_1),
      ).rejects.toThrow(ConflictException);

      expect(prismaMock.shelter.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: SHELTER_ID, status: 'PENDIENTE' },
        }),
      );
      expect(prismaMock.shelterVerification.create).not.toHaveBeenCalled();
    });

    it('verifyShelter() establece verifiedAt al aprobar, lo conserva al suspender/rechazar y lo actualiza al re-aprobar', async () => {
      let currentState: {
        id: string;
        status: 'PENDIENTE' | 'APROBADO' | 'RECHAZADO' | 'SUSPENDIDO';
        verifiedAt: Date | null;
      } = {
        id: SHELTER_ID,
        status: 'PENDIENTE',
        verifiedAt: null,
      };

      prismaMock.shelter.findUnique.mockImplementation(async () => ({
        ...currentState,
      }));
      prismaMock.shelter.updateMany.mockImplementation(async ({ data }) => {
        currentState = {
          ...currentState,
          status: data.status,
          verifiedAt: data.verifiedAt,
        };
        return { count: 1 };
      });
      prismaMock.shelterVerification.create.mockImplementation(
        async ({ data }) => ({
          id: 'ver-1',
          ...data,
        }),
      );

      // 1) PENDIENTE -> APROBADO: establece verifiedAt
      const firstApproval = await service.verifyShelter(
        SHELTER_ID,
        { status: 'APROBADO', reason: 'Documentación validada correctamente' },
        ADMIN_1,
      );
      const firstVerifiedAt = firstApproval.shelter!.verifiedAt as Date;
      expect(firstVerifiedAt).toBeInstanceOf(Date);

      // 2) APROBADO -> SUSPENDIDO: conserva exactamente el último verifiedAt
      const suspension = await service.verifyShelter(
        SHELTER_ID,
        {
          status: 'SUSPENDIDO',
          reason: 'Revisión preventiva de instalaciones reportadas',
        },
        ADMIN_1,
      );
      expect(suspension.shelter!.status).toBe('SUSPENDIDO');
      expect(suspension.shelter!.verifiedAt).toBe(firstVerifiedAt);

      // 3) SUSPENDIDO -> APROBADO: actualiza verifiedAt a una nueva marca temporal
      const olderVerifiedAt = new Date('2026-11-01T00:00:00.000Z');
      currentState.verifiedAt = olderVerifiedAt;

      const reApproval = await service.verifyShelter(
        SHELTER_ID,
        {
          status: 'APROBADO',
          reason: 'Inspección superada satisfactoriamente',
        },
        ADMIN_1,
      );
      expect(reApproval.shelter!.status).toBe('APROBADO');
      expect(
        (reApproval.shelter!.verifiedAt as Date).getTime(),
      ).toBeGreaterThan(olderVerifiedAt.getTime());
    });

    it('findPublicById() lanza NotFoundException si el refugio no está APROBADO', async () => {
      prismaMock.shelter.findUnique.mockResolvedValueOnce({
        id: SHELTER_ID,
        status: 'PENDIENTE',
      });
      await expect(service.findPublicById(SHELTER_ID)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('maneja errores de base de datos lanzando ServiceUnavailableException (503)', async () => {
      prismaMock.shelter.findMany.mockRejectedValueOnce(new Error('DB down'));
      await expect(service.findPendingForAdmin()).rejects.toThrow(
        ServiceUnavailableException,
      );
    });
  });
});
