import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { extractP2002TargetIdentifiers } from '../prisma/prisma-concurrency.util';
import type { AuthenticatedUser } from '../auth/jwt-auth.guard';
import { RescuersService, StorageSignerFn } from './rescuers.service';
import {
  assertOwnedRescuerInePath,
  parseStoredRescuerInePath,
} from './rescuer-ine.policy';
import { ShelterAffiliationsService } from '../shelters/shelter-affiliations.service';

const USER_1: AuthenticatedUser = {
  sub: '11111111-1111-4111-8111-111111111101',
  userId: '00000000-0000-4000-8000-000000000101',
  email: 'usuario@petlink.test',
  role: 'USUARIO',
};

const RESCUER_1: AuthenticatedUser = {
  sub: '11111111-1111-4111-8111-111111111102',
  userId: '00000000-0000-4000-8000-000000000102',
  email: 'rescatista@petlink.test',
  role: 'RESCATISTA',
};

const ADMIN_1: AuthenticatedUser = {
  sub: '11111111-1111-4111-8111-111111111103',
  userId: '00000000-0000-4000-8000-000000000103',
  email: 'admin@petlink.test',
  role: 'ADMINISTRADOR',
};

const REQUEST_ID = '44444444-4444-4444-8444-444444444401';
const SHELTER_ID = '33333333-3333-4333-8333-333333333301';
const AFFILIATION_ID = '55555555-5555-4555-8555-555555555501';
const FILE_UUID = '123e4567-e89b-42d3-a456-426614174000';

describe('RescuersService, ShelterAffiliationsService & rescuer-ine.policy (TAREA-S3-02)', () => {
  describe('assertOwnedRescuerInePath() & parseStoredRescuerInePath()', () => {
    it('acepta una ruta de objeto válida en el bucket privado rescuers-ine/<uid>/<uuid>.<ext>', () => {
      const validPath = `rescuers-ine/${USER_1.sub}/${FILE_UUID}.pdf`;
      expect(assertOwnedRescuerInePath(validPath, USER_1.sub)).toBe(validPath);
      expect(parseStoredRescuerInePath(validPath)).toEqual({
        bucket: 'rescuers-ine',
        objectPath: `${USER_1.sub}/${FILE_UUID}.pdf`,
      });
    });

    it.each([
      ['vacío', '   '],
      ['URL http externa', 'https://malicioso.test/ine.pdf'],
      [
        'URL pública de Supabase Storage',
        `https://proj.supabase.co/storage/v1/object/public/rescuers-ine/${USER_1.sub}/${FILE_UUID}.pdf`,
      ],
      [
        'carpeta de otro usuario',
        `rescuers-ine/${ADMIN_1.sub}/${FILE_UUID}.pdf`,
      ],
      ['otro bucket', `evidencias-refugios/${USER_1.sub}/${FILE_UUID}.pdf`],
      [
        'path traversal (..)',
        `rescuers-ine/${USER_1.sub}/../${ADMIN_1.sub}/${FILE_UUID}.pdf`,
      ],
      [
        'extensión no permitida (.exe)',
        `rescuers-ine/${USER_1.sub}/${FILE_UUID}.exe`,
      ],
    ])('rechaza %s con BadRequestException', (_label, badPath) => {
      expect(() => assertOwnedRescuerInePath(badPath, USER_1.sub)).toThrow(
        BadRequestException,
      );
    });
  });

  describe('extractP2002TargetIdentifiers()', () => {
    it('extrae metadatos tanto de meta.target como de driverAdapterError.cause.constraint y modelName', () => {
      const adapterErr = {
        code: 'P2002',
        meta: {
          modelName: 'ShelterAffiliation',
          driverAdapterError: {
            cause: {
              constraint: 'shelter_affiliations_one_open_per_pair_idx',
              table: 'shelter_affiliations',
            },
          },
        },
      };
      expect(extractP2002TargetIdentifiers(adapterErr)).toEqual([
        'shelteraffiliation',
        'shelter_affiliations_one_open_per_pair_idx',
        'shelter_affiliations',
      ]);
    });
  });

  describe('RescuersService (unit)', () => {
    let service: RescuersService;
    let signerMock: jest.MockedFunction<StorageSignerFn>;
    let callOrder: string[];
    let prismaMock: any;

    const configMock = {
      get: jest.fn((key: string) => {
        if (key === 'SUPABASE_URL')
          return 'https://petlinktestprojectref.supabase.co';
        if (key === 'SUPABASE_SERVICE_ROLE_KEY') return 'srv-role-secret-test';
        return undefined;
      }),
    } as unknown as ConfigService;

    beforeEach(() => {
      callOrder = [];
      signerMock = jest.fn(
        async ({ origin, bucket, objectPath }) =>
          `${origin}/storage/v1/object/sign/${bucket}/${objectPath}?token=signed-ephemeral`,
      );

      prismaMock = {
        $queryRaw: jest.fn(
          async (strings: TemplateStringsArray, id: string) => {
            const sql = strings.join('?');
            if (sql.includes('"users"')) callOrder.push(`LOCK_USER:${id}`);
            if (sql.includes('"rescuer_requests"'))
              callOrder.push(`LOCK_REQUEST:${id}`);
            return [{ id }];
          },
        ),
        user: {
          findUnique: jest.fn(async () => {
            callOrder.push('FIND_USER');
            return {
              id: USER_1.userId,
              role: 'USUARIO',
              isActive: true,
              profile: { firstName: 'Ana', lastName: 'López' },
            };
          }),
          update: jest.fn(async ({ data }) => {
            callOrder.push(`UPDATE_USER_ROLE:${data.role}`);
            return { id: USER_1.userId, role: data.role, isActive: true };
          }),
        },
        rescuerRequest: {
          findMany: jest.fn().mockResolvedValue([]),
          findUnique: jest.fn(),
          create: jest.fn(),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        rescuerRequestReview: {
          create: jest.fn(async ({ data }) => {
            callOrder.push(`CREATE_REVIEW:${data.newStatus}`);
            return { id: 'rev-1', ...data };
          }),
        },
        $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) =>
          cb(prismaMock),
        ),
      };

      service = new RescuersService(prismaMock, configMock, signerMock);
    });

    it('rechaza solicitud con 400 BadRequest si Profile.firstName o Profile.lastName están incompletos', async () => {
      prismaMock.user.findUnique.mockResolvedValueOnce({
        id: USER_1.userId,
        role: 'USUARIO',
        isActive: true,
        profile: { firstName: 'Ana', lastName: '   ' },
      });

      await expect(
        service.createRequest(
          {
            phone: '4431234567',
            inePath: `rescuers-ine/${USER_1.sub}/${FILE_UUID}.pdf`,
            motivation: 'Quiero apoyar en rescates comunitarios de Morelia',
          },
          USER_1,
        ),
      ).rejects.toThrow(BadRequestException);
      expect(prismaMock.rescuerRequest.create).not.toHaveBeenCalled();
    });

    it('bloquea permanentemente nuevas solicitudes si existe una solicitud previa en estado REVOCADA (RB-20)', async () => {
      prismaMock.rescuerRequest.findMany.mockResolvedValueOnce([
        { id: REQUEST_ID, status: 'REVOCADA' },
      ]);

      await expect(
        service.createRequest(
          {
            phone: '4431234567',
            inePath: `rescuers-ine/${USER_1.sub}/${FILE_UUID}.pdf`,
            motivation: 'Intento volver a solicitar tras revocación definitiva',
          },
          USER_1,
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(prismaMock.rescuerRequest.create).not.toHaveBeenCalled();
    });

    it('reviewRequest() cumple el orden estricto: 1) lookup userId -> 2) lock User -> 3) lock y relectura de RescuerRequest -> 4) review y actualización de rol', async () => {
      prismaMock.rescuerRequest.findUnique
        .mockImplementationOnce(async () => {
          callOrder.push('LOOKUP_REQUEST_USER_ID');
          return { id: REQUEST_ID, userId: USER_1.userId };
        })
        .mockImplementationOnce(async () => {
          callOrder.push('REREAD_REQUEST_STATE');
          return {
            id: REQUEST_ID,
            userId: USER_1.userId,
            status: 'PENDIENTE',
          };
        })
        .mockImplementationOnce(async () => ({
          id: REQUEST_ID,
          userId: USER_1.userId,
          status: 'APROBADA',
        }));

      await service.reviewRequest(
        REQUEST_ID,
        { status: 'APROBADA', reason: 'Identidad verificada' },
        ADMIN_1,
      );

      expect(callOrder).toEqual([
        'LOOKUP_REQUEST_USER_ID',
        `LOCK_USER:${USER_1.userId}`,
        'FIND_USER',
        `LOCK_REQUEST:${REQUEST_ID}`,
        'REREAD_REQUEST_STATE',
        'CREATE_REVIEW:APROBADA',
        'UPDATE_USER_ROLE:RESCATISTA',
      ]);
    });

    it('maneja reintentos acotados ante P2034 (Serialization failure) y tiene éxito en el reintento', async () => {
      let txCalls = 0;
      prismaMock.$transaction.mockImplementation(
        async (cb: (tx: any) => Promise<any>) => {
          txCalls += 1;
          if (txCalls === 1) {
            throw Object.assign(new Error('Serialization failure'), {
              code: 'P2034',
            });
          }
          return cb(prismaMock);
        },
      );
      prismaMock.rescuerRequest.create.mockResolvedValue({
        id: REQUEST_ID,
        status: 'PENDIENTE',
      });

      const res = await service.createRequest(
        {
          phone: '4431234567',
          inePath: `rescuers-ine/${USER_1.sub}/${FILE_UUID}.pdf`,
          motivation: 'Apoyo voluntario en rescates comunitarios de mascotas',
        },
        USER_1,
      );

      expect(txCalls).toBe(2);
      expect(res.status).toBe('PENDIENTE');
    });

    it('diferencia P2002 esperado (incluyendo driverAdapterError -> 409 Conflict) de un P2002 inesperado (500 InternalServerError)', async () => {
      // 1. P2002 de la restricción esperada mediante driverAdapterError.cause.constraint -> 409 Conflict
      prismaMock.rescuerRequest.create.mockRejectedValueOnce(
        Object.assign(new Error('Unique constraint'), {
          code: 'P2002',
          meta: {
            driverAdapterError: {
              cause: {
                constraint: 'rescuer_requests_one_active_per_user_idx',
              },
            },
          },
        }),
      );

      await expect(
        service.createRequest(
          {
            phone: '4431234567',
            inePath: `rescuers-ine/${USER_1.sub}/${FILE_UUID}.pdf`,
            motivation: 'Apoyo voluntario en rescates comunitarios de mascotas',
          },
          USER_1,
        ),
      ).rejects.toThrow(ConflictException);

      // 2. P2002 de una restricción ajena/inesperada -> 500 InternalServerErrorException (no 503 ni 409)
      prismaMock.rescuerRequest.create.mockRejectedValueOnce(
        Object.assign(new Error('Unique constraint on internal_audit_table'), {
          code: 'P2002',
          meta: {
            modelName: 'UnrelatedAuditModel',
            driverAdapterError: {
              cause: {
                constraint: 'unrelated_table_secret_key',
              },
            },
          },
        }),
      );

      await expect(
        service.createRequest(
          {
            phone: '4431234567',
            inePath: `rescuers-ine/${USER_1.sub}/${FILE_UUID}.pdf`,
            motivation: 'Apoyo voluntario en rescates comunitarios de mascotas',
          },
          USER_1,
        ),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('getIneSignedUrl() genera URL firmada privada de 60 s y rechaza URLs con origen, bucket o ruta incorrectos o timeout', async () => {
      const validInePath = `rescuers-ine/${USER_1.sub}/${FILE_UUID}.pdf`;
      prismaMock.rescuerRequest.findUnique.mockResolvedValue({
        id: REQUEST_ID,
        inePath: validInePath,
      });

      const result = await service.getIneSignedUrl(REQUEST_ID);
      expect(result).toEqual({
        requestId: REQUEST_ID,
        expiresIn: 60,
        signedUrl: `https://petlinktestprojectref.supabase.co/storage/v1/object/sign/rescuers-ine/${USER_1.sub}/${FILE_UUID}.pdf?token=signed-ephemeral`,
      });
      expect(result.signedUrl).not.toContain('/object/public/');
      expect(result).not.toHaveProperty('inePath');

      // Rechaza si el signer devuelve un origen distinto
      signerMock.mockResolvedValueOnce(
        `https://evil.supabase.co/storage/v1/object/sign/rescuers-ine/${USER_1.sub}/${FILE_UUID}.pdf?token=abc`,
      );
      await expect(service.getIneSignedUrl(REQUEST_ID)).rejects.toThrow(
        ServiceUnavailableException,
      );

      // Rechaza si el signer devuelve otro bucket
      signerMock.mockResolvedValueOnce(
        `https://petlinktestprojectref.supabase.co/storage/v1/object/sign/otro-bucket/${USER_1.sub}/${FILE_UUID}.pdf?token=abc`,
      );
      await expect(service.getIneSignedUrl(REQUEST_ID)).rejects.toThrow(
        ServiceUnavailableException,
      );

      // Rechaza si el signer devuelve otra ruta de objeto
      signerMock.mockResolvedValueOnce(
        `https://petlinktestprojectref.supabase.co/storage/v1/object/sign/rescuers-ine/${ADMIN_1.sub}/${FILE_UUID}.pdf?token=abc`,
      );
      await expect(service.getIneSignedUrl(REQUEST_ID)).rejects.toThrow(
        ServiceUnavailableException,
      );

      // Rechaza si el signer devuelve URL pública (/object/public/)
      signerMock.mockResolvedValueOnce(
        `https://petlinktestprojectref.supabase.co/storage/v1/object/public/rescuers-ine/${USER_1.sub}/${FILE_UUID}.pdf?token=abc`,
      );
      await expect(service.getIneSignedUrl(REQUEST_ID)).rejects.toThrow(
        ServiceUnavailableException,
      );
    });

    it('defaultSupabaseStorageSigner pasa AbortSignal.timeout(5000) a fetch y maneja errores de timeout', async () => {
      const serviceWithDefaultSigner = new RescuersService(
        prismaMock,
        configMock,
      );
      prismaMock.rescuerRequest.findUnique.mockResolvedValueOnce({
        id: REQUEST_ID,
        inePath: `rescuers-ine/${USER_1.sub}/${FILE_UUID}.pdf`,
      });

      const fetchSpy = jest
        .spyOn(global, 'fetch')
        .mockRejectedValueOnce(
          new DOMException('The operation was aborted', 'TimeoutError'),
        );

      try {
        await expect(
          serviceWithDefaultSigner.getIneSignedUrl(REQUEST_ID),
        ).rejects.toThrow(ServiceUnavailableException);

        expect(fetchSpy).toHaveBeenCalledWith(
          `https://petlinktestprojectref.supabase.co/storage/v1/object/sign/rescuers-ine/${USER_1.sub}/${FILE_UUID}.pdf`,
          expect.objectContaining({
            method: 'POST',
            signal: expect.any(AbortSignal),
          }),
        );
      } finally {
        fetchSpy.mockRestore();
      }
    });
  });

  describe('ShelterAffiliationsService (unit)', () => {
    let service: ShelterAffiliationsService;
    let lockSequence: string[];
    let prismaMock: any;

    beforeEach(() => {
      lockSequence = [];
      prismaMock = {
        $queryRaw: jest.fn(
          async (strings: TemplateStringsArray, id: string) => {
            const sql = strings.join('?');
            if (sql.includes('"shelters"'))
              lockSequence.push(`LOCK_SHELTER:${id}`);
            if (sql.includes('"users"')) lockSequence.push(`LOCK_USER:${id}`);
            if (sql.includes('"shelter_affiliations"'))
              lockSequence.push(`LOCK_AFFILIATION:${id}`);
            return [{ id }];
          },
        ),
        shelter: {
          findUnique: jest.fn().mockResolvedValue({
            id: SHELTER_ID,
            ownerId: USER_1.userId,
            status: 'APROBADO',
          }),
        },
        user: {
          findUnique: jest.fn().mockResolvedValue({
            id: RESCUER_1.userId,
            role: 'RESCATISTA',
            isActive: true,
          }),
        },
        shelterAffiliation: {
          findMany: jest.fn().mockResolvedValue([]),
          findUnique: jest.fn(),
          create: jest.fn(async ({ data }) => ({
            id: AFFILIATION_ID,
            ...data,
          })),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        shelterAffiliationHistory: {
          create: jest.fn(async ({ data }) => ({
            id: 'hist-1',
            ...data,
          })),
        },
        $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) =>
          cb(prismaMock),
        ),
      };

      service = new ShelterAffiliationsService(
        prismaMock as unknown as PrismaService,
      );
    });

    it('adquiere bloqueos FOR UPDATE en el orden canónico estricto: Shelter -> User en createAffiliation, y Shelter -> User -> ShelterAffiliation en reviewAffiliation y withdrawMyAffiliation', async () => {
      await service.createAffiliation(
        SHELTER_ID,
        { message: 'Solicitud de afiliación' },
        RESCUER_1,
      );

      expect(lockSequence).toEqual([
        `LOCK_SHELTER:${SHELTER_ID}`,
        `LOCK_USER:${RESCUER_1.userId}`,
      ]);

      // Ahora probamos reviewAffiliation: Shelter -> User -> ShelterAffiliation
      lockSequence = [];
      prismaMock.shelterAffiliation.findUnique.mockResolvedValue({
        id: AFFILIATION_ID,
        shelterId: SHELTER_ID,
        rescuerId: RESCUER_1.userId,
        status: 'PENDIENTE',
        rejectedAt: null,
      });

      await service.reviewAffiliation(
        SHELTER_ID,
        AFFILIATION_ID,
        { status: 'APROBADA' },
        USER_1,
      );

      expect(lockSequence).toEqual([
        `LOCK_SHELTER:${SHELTER_ID}`,
        `LOCK_USER:${RESCUER_1.userId}`,
        `LOCK_AFFILIATION:${AFFILIATION_ID}`,
      ]);

      // Ahora probamos withdrawMyAffiliation: Shelter -> User -> ShelterAffiliation
      lockSequence = [];
      prismaMock.shelterAffiliation.findMany.mockResolvedValueOnce([
        { id: AFFILIATION_ID, status: 'APROBADA' },
      ]);
      prismaMock.shelterAffiliation.findUnique.mockResolvedValue({
        id: AFFILIATION_ID,
        shelterId: SHELTER_ID,
        rescuerId: RESCUER_1.userId,
        status: 'APROBADA',
      });

      await service.withdrawMyAffiliation(SHELTER_ID, RESCUER_1);

      expect(lockSequence).toEqual([
        `LOCK_SHELTER:${SHELTER_ID}`,
        `LOCK_USER:${RESCUER_1.userId}`,
        `LOCK_AFFILIATION:${AFFILIATION_ID}`,
      ]);
    });

    it('calcula el bloqueo de 30 días tomando el rejectedAt más reciente entre múltiples registros históricos', async () => {
      const fortyDaysAgo = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000);
      const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);

      prismaMock.shelterAffiliation.findMany.mockResolvedValueOnce([
        { id: 'aff-old', status: 'RECHAZADA', rejectedAt: fortyDaysAgo },
        { id: 'aff-ret', status: 'RETIRADA', rejectedAt: null },
        { id: 'aff-recent', status: 'RECHAZADA', rejectedAt: tenDaysAgo },
      ]);

      await expect(
        service.createAffiliation(SHELTER_ID, {}, RESCUER_1),
      ).rejects.toThrow(ConflictException);

      const thirtyOneDaysAgo = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
      prismaMock.shelterAffiliation.findMany.mockResolvedValueOnce([
        { id: 'aff-old', status: 'RECHAZADA', rejectedAt: fortyDaysAgo },
        { id: 'aff-31', status: 'RECHAZADA', rejectedAt: thirtyOneDaysAgo },
        { id: 'aff-ret', status: 'RETIRADA', rejectedAt: null },
      ]);

      const created = await service.createAffiliation(
        SHELTER_ID,
        { message: 'Reintento tras 31 días' },
        RESCUER_1,
      );
      expect(created.status).toBe('PENDIENTE');
    });

    it('isEffectiveAffiliate() devuelve false inmediatamente cuando el rol global del rescatista pasa a USUARIO (suspendido/revocado), aunque la afiliación siga APROBADA', async () => {
      prismaMock.user.findUnique.mockResolvedValueOnce({
        isActive: true,
        role: 'USUARIO',
      });
      prismaMock.shelter.findUnique.mockResolvedValueOnce({
        status: 'APROBADO',
      });
      prismaMock.shelterAffiliation.findMany.mockResolvedValueOnce([
        { id: AFFILIATION_ID, status: 'APROBADA' },
      ]);

      await expect(
        service.isEffectiveAffiliate(SHELTER_ID, RESCUER_1.userId),
      ).resolves.toBe(false);
    });

    it('findByShelterForOwnerOrAdmin() lanza NotFoundException si el refugio no existe', async () => {
      prismaMock.shelter.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.findByShelterForOwnerOrAdmin(SHELTER_ID, USER_1),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
