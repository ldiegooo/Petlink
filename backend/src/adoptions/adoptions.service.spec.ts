import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthenticatedUser } from '../auth/jwt-auth.guard';
import { AdoptionsService } from './adoptions.service';
import { assertOwnedAdoptionPhotoPaths } from './adoption-photos.policy';

const OWNER_USER: AuthenticatedUser = {
  sub: '11111111-1111-4111-8111-111111111101',
  userId: '00000000-0000-4000-8000-000000000101',
  email: 'usuario@petlink.test',
  role: 'USUARIO',
};

const AFFILIATED_RESCUER: AuthenticatedUser = {
  sub: '11111111-1111-4111-8111-111111111102',
  userId: '00000000-0000-4000-8000-000000000102',
  email: 'rescatista@petlink.test',
  role: 'RESCATISTA',
};

const SHELTER_ID = '33333333-3333-4333-8333-333333333301';
const PET_ID = '66666666-6666-4666-8666-666666666601';
const FILE_UUID = '123e4567-e89b-42d3-a456-426614174000';

describe('AdoptionsService & adoption-photos.policy (TAREA-S3-03)', () => {
  describe('assertOwnedAdoptionPhotoPaths()', () => {
    it('acepta entre 1 y 5 rutas de objetos en el bucket adopciones-mascotas/<uid>/<uuid>.(jpg|png|webp)', () => {
      const validPaths = [
        `adopciones-mascotas/${OWNER_USER.sub}/${FILE_UUID}.jpg`,
        `adopciones-mascotas/${OWNER_USER.sub}/${FILE_UUID}.webp`,
      ];
      expect(assertOwnedAdoptionPhotoPaths(validPaths, OWNER_USER.sub)).toEqual(
        validPaths,
      );
    });

    it.each([
      ['arreglo vacío', []],
      ['URL http externa', ['https://unsplash.com/perro.jpg']],
      [
        'URL completa de Supabase Storage',
        [
          `https://proj.supabase.co/storage/v1/object/public/adopciones-mascotas/${OWNER_USER.sub}/${FILE_UUID}.jpg`,
        ],
      ],
      [
        'carpeta de otro usuario',
        [`adopciones-mascotas/${AFFILIATED_RESCUER.sub}/${FILE_UUID}.jpg`],
      ],
      ['otro bucket', [`reportes-mascotas/${OWNER_USER.sub}/${FILE_UUID}.jpg`]],
      [
        'path traversal (..)',
        [
          `adopciones-mascotas/${OWNER_USER.sub}/../${AFFILIATED_RESCUER.sub}/${FILE_UUID}.jpg`,
        ],
      ],
      [
        'extensión no permitida (.pdf)',
        [`adopciones-mascotas/${OWNER_USER.sub}/${FILE_UUID}.pdf`],
      ],
      [
        'rutas duplicadas',
        [
          `adopciones-mascotas/${OWNER_USER.sub}/${FILE_UUID}.jpg`,
          `adopciones-mascotas/${OWNER_USER.sub}/${FILE_UUID}.jpg`,
        ],
      ],
    ])('rechaza %s con BadRequestException', (_label, badPaths) => {
      expect(() =>
        assertOwnedAdoptionPhotoPaths(badPaths, OWNER_USER.sub),
      ).toThrow(BadRequestException);
    });
  });

  describe('AdoptionsService (unit)', () => {
    let service: AdoptionsService;
    let lockSequence: string[];
    let prismaMock: any;

    const validCreateDto = () => ({
      shelterId: SHELTER_ID,
      name: 'Milo',
      species: 'PERRO' as const,
      breed: 'Labrador Mestizo',
      sex: 'MACHO' as const,
      size: 'MEDIANO' as const,
      ageCategory: 'ADULTO' as const,
      ageMonths: 24,
      description: 'Perro sociable, tranquilo y acostumbrado a paseos diarios',
      photoPaths: [`adopciones-mascotas/${OWNER_USER.sub}/${FILE_UUID}.jpg`],
      energyLevel: 'MEDIO' as const,
      handlingLevel: 'FACIL' as const,
      trainingLevel: 'BASICO' as const,
      goodWithPeople: true,
      goodWithKids: true,
      goodWithDogs: true,
      goodWithCats: false,
      apartmentFriendly: true,
      yardRequired: false,
      medicalRecord: {
        vaccinated: true,
        vaccinationDetails: 'Quíntuple lote 99812 en Clínica Morelia',
        dewormed: true,
        dewormingDetails: 'Drontal Plus 15/10/2026',
        sterilized: true,
        healthConditions: 'Sano, sin alergias conocidas',
        specialCare: 'Cepillado semanal',
        internalNotes: 'Rescatado con leve desnutrición ya superada',
      },
    });

    beforeEach(() => {
      lockSequence = [];
      prismaMock = {
        $queryRaw: jest.fn(
          async (strings: TemplateStringsArray, id: string) => {
            const sql = strings.join('?');
            if (sql.includes('"shelters"'))
              lockSequence.push(`LOCK_SHELTER:${id}`);
            return [{ id }];
          },
        ),
        shelter: {
          findUnique: jest.fn().mockResolvedValue({
            id: SHELTER_ID,
            ownerId: OWNER_USER.userId,
            status: 'APROBADO',
          }),
        },
        adoptionPet: {
          create: jest.fn(async ({ data }) => ({
            id: PET_ID,
            ...data,
            medicalRecord: {
              id: 'med-1',
              petId: PET_ID,
              ...data.medicalRecord.create,
            },
          })),
          findMany: jest.fn().mockResolvedValue([]),
          count: jest.fn().mockResolvedValue(0),
          findUnique: jest.fn(),
          update: jest.fn(async ({ data }) => ({
            id: PET_ID,
            ...data,
          })),
        },
        $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) =>
          cb(prismaMock),
        ),
      };

      service = new AdoptionsService(prismaMock as unknown as PrismaService);
    });

    it('create() bloquea primero Shelter (lockShelterRow) y crea atómicamente AdoptionPet + MedicalRecord (1:1)', async () => {
      const created = await service.create(validCreateDto(), OWNER_USER);

      expect(lockSequence).toEqual([`LOCK_SHELTER:${SHELTER_ID}`]);
      expect(created.id).toBe(PET_ID);
      expect(prismaMock.adoptionPet.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            shelterId: SHELTER_ID,
            name: 'Milo',
            status: 'DISPONIBLE',
            medicalRecord: {
              create: expect.objectContaining({
                vaccinated: true,
                sterilized: true,
                internalNotes: 'Rescatado con leve desnutrición ya superada',
              }),
            },
          }),
        }),
      );
    });

    it('create() rechaza con 403 Forbidden si un rescatista afiliado (no ownerId) intenta publicar', async () => {
      await expect(
        service.create(
          {
            ...validCreateDto(),
            photoPaths: [
              `adopciones-mascotas/${AFFILIATED_RESCUER.sub}/${FILE_UUID}.jpg`,
            ],
          },
          AFFILIATED_RESCUER,
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(prismaMock.adoptionPet.create).not.toHaveBeenCalled();
    });

    it('create() rechaza con 409 Conflict si el refugio está PENDIENTE, RECHAZADO o SUSPENDIDO', async () => {
      prismaMock.shelter.findUnique.mockResolvedValueOnce({
        id: SHELTER_ID,
        ownerId: OWNER_USER.userId,
        status: 'SUSPENDIDO',
      });

      await expect(
        service.create(validCreateDto(), OWNER_USER),
      ).rejects.toThrow(ConflictException);
      expect(prismaMock.adoptionPet.create).not.toHaveBeenCalled();
    });

    it('findPublicById() lanza 404 NotFoundException si el refugio pasa a SUSPENDIDO', async () => {
      prismaMock.adoptionPet.findUnique.mockResolvedValueOnce({
        id: PET_ID,
        status: 'DISPONIBLE',
        shelter: {
          id: SHELTER_ID,
          name: 'Refugio Morelia',
          status: 'SUSPENDIDO',
        },
      });

      await expect(service.findPublicById(PET_ID)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('update() rechaza con 400 BadRequest un PATCH vacío (o con medicalRecord vacío) antes de iniciar la transacción', async () => {
      await expect(service.update(PET_ID, {}, OWNER_USER)).rejects.toThrow(
        BadRequestException,
      );
      await expect(
        service.update(PET_ID, { medicalRecord: {} }, OWNER_USER),
      ).rejects.toThrow(BadRequestException);

      expect(prismaMock.$transaction).not.toHaveBeenCalled();
      expect(lockSequence).toHaveLength(0);
    });

    it('update() utiliza medicalRecord.upsert con valores por defecto al crear el registro faltante', async () => {
      prismaMock.adoptionPet.findUnique.mockResolvedValueOnce({
        id: PET_ID,
        shelterId: SHELTER_ID,
      });

      await service.update(
        PET_ID,
        {
          medicalRecord: {
            sterilized: true,
            specialCare: 'Dieta blanda',
          },
        },
        OWNER_USER,
      );

      expect(lockSequence).toEqual([`LOCK_SHELTER:${SHELTER_ID}`]);
      expect(prismaMock.adoptionPet.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: PET_ID },
          data: {
            medicalRecord: {
              upsert: {
                update: {
                  sterilized: true,
                  specialCare: 'Dieta blanda',
                },
                create: {
                  vaccinated: false,
                  vaccinationDetails: null,
                  dewormed: false,
                  dewormingDetails: null,
                  sterilized: true,
                  healthConditions: null,
                  specialCare: 'Dieta blanda',
                  internalNotes: null,
                },
              },
            },
          },
        }),
      );
    });

    it('maneja errores de base de datos lanzando ServiceUnavailableException (503)', async () => {
      prismaMock.adoptionPet.findMany.mockRejectedValueOnce(
        new Error('DB error'),
      );
      await expect(
        service.findAllPublic({ page: 1, limit: 12 }),
      ).rejects.toThrow(ServiceUnavailableException);
    });
  });
});
