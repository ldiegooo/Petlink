import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  lockShelterRow,
  runSerializableTransaction,
} from '../prisma/prisma-concurrency.util';
import type { Prisma } from '../generated/prisma/client';
import type { AuthenticatedUser } from '../auth/jwt-auth.guard';
import { assertOwnedAdoptionPhotoPaths } from './adoption-photos.policy';
import type { CreateAdoptionPetDto } from './dto/create-adoption-pet.dto';
import type { UpdateAdoptionPetDto } from './dto/update-adoption-pet.dto';
import type { QueryAdoptionsDto } from './dto/query-adoptions.dto';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Proyección pública de `MedicalRecord` (RF-06, RNF-05).
 * JAMÁS expone `vaccinationDetails`, `dewormingDetails` ni `internalNotes`.
 */
export const PUBLIC_MEDICAL_RECORD_SELECT = {
  id: true,
  petId: true,
  vaccinated: true,
  dewormed: true,
  sterilized: true,
  healthConditions: true,
  specialCare: true,
  updatedAt: true,
} as const;

/**
 * Proyección privada de `MedicalRecord` exclusiva para el Responsable Principal
 * del refugio (`ownerId`) y `ADMINISTRADOR`.
 */
export const OWNER_MEDICAL_RECORD_SELECT = {
  ...PUBLIC_MEDICAL_RECORD_SELECT,
  vaccinationDetails: true,
  dewormingDetails: true,
  internalNotes: true,
  createdAt: true,
} as const;

/**
 * Datos públicos del refugio embebidos en las fichas de adopción públicas.
 * Nunca expone `ownerId`, `evidencePaths` ni `verifications`.
 */
export const PUBLIC_ADOPTION_SHELTER_SELECT = {
  id: true,
  name: true,
  city: true,
  state: true,
  contactEmail: true,
  contactPhone: true,
  websiteUrl: true,
  verifiedAt: true,
} as const;

const ADOPTION_PET_BASE_FIELDS = {
  id: true,
  shelterId: true,
  name: true,
  species: true,
  breed: true,
  sex: true,
  size: true,
  ageCategory: true,
  ageMonths: true,
  description: true,
  photoPaths: true,
  energyLevel: true,
  handlingLevel: true,
  trainingLevel: true,
  goodWithPeople: true,
  goodWithKids: true,
  goodWithDogs: true,
  goodWithCats: true,
  apartmentFriendly: true,
  yardRequired: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} as const;

export const PUBLIC_ADOPTION_PET_SELECT = {
  ...ADOPTION_PET_BASE_FIELDS,
  shelter: {
    select: PUBLIC_ADOPTION_SHELTER_SELECT,
  },
  medicalRecord: {
    select: PUBLIC_MEDICAL_RECORD_SELECT,
  },
} as const;

export const OWNER_ADOPTION_PET_SELECT = {
  ...ADOPTION_PET_BASE_FIELDS,
  shelter: {
    select: PUBLIC_ADOPTION_SHELTER_SELECT,
  },
  medicalRecord: {
    select: OWNER_MEDICAL_RECORD_SELECT,
  },
} as const;

@Injectable()
export class AdoptionsService {
  private readonly logger = new Logger(AdoptionsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Publica una nueva mascota en adopción junto con su `MedicalRecord` (1:1)
   * en una sola transacción `Serializable` (POST /api/v1/adoptions).
   * - Adquiere primero `lockShelterRow` (`SELECT ... FOR UPDATE`) para evitar
   *   carreras con una suspensión administrativa concurrente del refugio.
   * - Solo el Responsable Principal (`shelter.ownerId === user.userId`) puede publicar
   *   (los rescatistas afiliados reciben 403 Forbidden según RB-02 y RB-04).
   * - El refugio debe estar en estado `APROBADO` (`409 Conflict` si no lo está, RF-04, RB-22).
   */
  async create(dto: CreateAdoptionPetDto, user: AuthenticatedUser) {
    const validatedPhotoPaths = assertOwnedAdoptionPhotoPaths(
      dto.photoPaths,
      user.sub,
    );

    return runSerializableTransaction(
      this.prisma,
      async (tx) => {
        // 1. Bloquear primero Shelter (orden canónico: Shelter -> Entidad hija)
        await lockShelterRow(tx, dto.shelterId);

        const shelter = await tx.shelter.findUnique({
          where: { id: dto.shelterId },
          select: { id: true, ownerId: true, status: true },
        });

        if (!shelter) {
          throw new NotFoundException('Refugio no encontrado');
        }

        if (shelter.ownerId !== user.userId) {
          throw new ForbiddenException(
            'Solo el Responsable Principal del refugio puede publicar y administrar mascotas en adopción (RB-02, RB-04)',
          );
        }

        if (shelter.status !== 'APROBADO') {
          throw new ConflictException(
            `El refugio no puede publicar mascotas en adopción porque su estado actual es ${shelter.status} (RF-04, RB-22)`,
          );
        }

        return tx.adoptionPet.create({
          data: {
            shelterId: dto.shelterId,
            name: dto.name,
            species: dto.species,
            breed: dto.breed ?? 'Mestizo',
            sex: dto.sex,
            size: dto.size,
            ageCategory: dto.ageCategory,
            ageMonths: dto.ageMonths ?? null,
            description: dto.description,
            photoPaths: validatedPhotoPaths,
            energyLevel: dto.energyLevel,
            handlingLevel: dto.handlingLevel,
            trainingLevel: dto.trainingLevel,
            goodWithPeople: dto.goodWithPeople,
            goodWithKids: dto.goodWithKids,
            goodWithDogs: dto.goodWithDogs,
            goodWithCats: dto.goodWithCats,
            apartmentFriendly: dto.apartmentFriendly,
            yardRequired: dto.yardRequired,
            status: 'DISPONIBLE',
            medicalRecord: {
              create: {
                vaccinated: dto.medicalRecord.vaccinated,
                vaccinationDetails:
                  dto.medicalRecord.vaccinationDetails ?? null,
                dewormed: dto.medicalRecord.dewormed,
                dewormingDetails: dto.medicalRecord.dewormingDetails ?? null,
                sterilized: dto.medicalRecord.sterilized,
                healthConditions: dto.medicalRecord.healthConditions ?? null,
                specialCare: dto.medicalRecord.specialCare ?? null,
                internalNotes: dto.medicalRecord.internalNotes ?? null,
              },
            },
          },
          select: OWNER_ADOPTION_PET_SELECT,
        });
      },
      {
        logger: this.logger,
        operationErrorMessage:
          'No fue posible publicar la ficha de adopción en este momento.',
      },
    );
  }

  /**
   * Consulta pública filtrada y paginada del catálogo de adopciones
   * (GET /api/v1/adoptions) (RF-05, RNF-05, RB-22, RB-23).
   * - Solo devuelve mascotas con `status === 'DISPONIBLE'` cuyo refugio esté `APROBADO`.
   * - Nunca expone campos médicos privados (`vaccinationDetails`, `dewormingDetails`, `internalNotes`).
   */
  async findAllPublic(query: QueryAdoptionsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 12;
    const skip = (page - 1) * limit;

    const where: Prisma.AdoptionPetWhereInput = {
      status: 'DISPONIBLE',
      shelter: {
        status: 'APROBADO',
      },
      ...(query.shelterId !== undefined ? { shelterId: query.shelterId } : {}),
      ...(query.species !== undefined ? { species: query.species } : {}),
      ...(query.sex !== undefined ? { sex: query.sex } : {}),
      ...(query.size !== undefined ? { size: query.size } : {}),
      ...(query.ageCategory !== undefined
        ? { ageCategory: query.ageCategory }
        : {}),
      ...(query.energyLevel !== undefined
        ? { energyLevel: query.energyLevel }
        : {}),
      ...(query.handlingLevel !== undefined
        ? { handlingLevel: query.handlingLevel }
        : {}),
      ...(query.trainingLevel !== undefined
        ? { trainingLevel: query.trainingLevel }
        : {}),
      ...(query.goodWithPeople !== undefined
        ? { goodWithPeople: query.goodWithPeople }
        : {}),
      ...(query.goodWithKids !== undefined
        ? { goodWithKids: query.goodWithKids }
        : {}),
      ...(query.goodWithDogs !== undefined
        ? { goodWithDogs: query.goodWithDogs }
        : {}),
      ...(query.goodWithCats !== undefined
        ? { goodWithCats: query.goodWithCats }
        : {}),
      ...(query.apartmentFriendly !== undefined
        ? { apartmentFriendly: query.apartmentFriendly }
        : {}),
      ...(query.yardRequired !== undefined
        ? { yardRequired: query.yardRequired }
        : {}),
    };

    if (
      query.vaccinated !== undefined ||
      query.dewormed !== undefined ||
      query.sterilized !== undefined
    ) {
      where.medicalRecord = {
        ...(query.vaccinated !== undefined
          ? { vaccinated: query.vaccinated }
          : {}),
        ...(query.dewormed !== undefined ? { dewormed: query.dewormed } : {}),
        ...(query.sterilized !== undefined
          ? { sterilized: query.sterilized }
          : {}),
      };
    }

    try {
      const [items, total] = await Promise.all([
        this.prisma.adoptionPet.findMany({
          where,
          select: PUBLIC_ADOPTION_PET_SELECT,
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
        }),
        this.prisma.adoptionPet.count({ where }),
      ]);

      return {
        items,
        meta: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      };
    } catch {
      this.logger.error('Error al consultar el catálogo público de adopciones');
      throw new ServiceUnavailableException(
        'No fue posible consultar el catálogo de adopciones en este momento.',
      );
    }
  }

  /**
   * Consulta pública de la ficha detallada de una mascota en adopción
   * (GET /api/v1/adoptions/:id).
   * - Solo visible si la mascota está `DISPONIBLE` o `EN_PROCESO` y su refugio está `APROBADO`.
   * - Si el refugio está `SUSPENDIDO`, `PENDIENTE` o `RECHAZADO`, responde 404 (RB-22, RB-23).
   * - Usa estrictamente `PUBLIC_ADOPTION_PET_SELECT` (sin campos médicos privados).
   */
  async findPublicById(petId: string) {
    if (!UUID_REGEX.test(petId)) {
      throw new BadRequestException('Identificador de mascota inválido');
    }

    let pet: {
      id: string;
      status: string;
      shelter: { status: string };
      data: Record<string, unknown>;
    } | null = null;

    try {
      const found = await this.prisma.adoptionPet.findUnique({
        where: { id: petId },
        select: {
          ...PUBLIC_ADOPTION_PET_SELECT,
          shelter: {
            select: {
              ...PUBLIC_ADOPTION_SHELTER_SELECT,
              status: true,
            },
          },
        },
      });

      if (found) {
        const { status: shelterStatus, ...publicShelter } = found.shelter;
        pet = {
          id: found.id,
          status: found.status,
          shelter: { status: shelterStatus },
          data: {
            ...found,
            shelter: publicShelter,
          },
        };
      }
    } catch {
      this.logger.error('Error al consultar la ficha pública de adopción');
      throw new ServiceUnavailableException(
        'No fue posible consultar la ficha de adopción en este momento.',
      );
    }

    if (
      !pet ||
      pet.shelter.status !== 'APROBADO' ||
      (pet.status !== 'DISPONIBLE' && pet.status !== 'EN_PROCESO')
    ) {
      throw new NotFoundException(
        'Mascota en adopción no encontrada o no disponible públicamente',
      );
    }

    return pet.data;
  }

  /**
   * Actualización de una ficha de adopción y su `MedicalRecord` por el Responsable Principal
   * (PATCH /api/v1/adoptions/:id).
   * - Bloquea primero `Shelter` (`lockShelterRow`) dentro de `runSerializableTransaction`.
   * - Solo el Responsable Principal (`shelter.ownerId === user.userId`) está autorizado (RB-02, RB-04).
   * - Solo refugios `APROBADO` pueden modificar fichas normalmente (`409 Conflict` si está suspendido o no aprobado, RB-22).
   */
  async update(
    petId: string,
    dto: UpdateAdoptionPetDto,
    user: AuthenticatedUser,
  ) {
    if (!UUID_REGEX.test(petId)) {
      throw new BadRequestException('Identificador de mascota inválido');
    }

    const validatedPhotoPaths =
      dto.photoPaths !== undefined
        ? assertOwnedAdoptionPhotoPaths(dto.photoPaths, user.sub)
        : undefined;

    const petUpdateData: Prisma.AdoptionPetUpdateInput = {};
    if (dto.name !== undefined) petUpdateData.name = dto.name;
    if (dto.species !== undefined) petUpdateData.species = dto.species;
    if (dto.breed !== undefined) petUpdateData.breed = dto.breed;
    if (dto.sex !== undefined) petUpdateData.sex = dto.sex;
    if (dto.size !== undefined) petUpdateData.size = dto.size;
    if (dto.ageCategory !== undefined)
      petUpdateData.ageCategory = dto.ageCategory;
    if (dto.ageMonths !== undefined) petUpdateData.ageMonths = dto.ageMonths;
    if (dto.description !== undefined)
      petUpdateData.description = dto.description;
    if (validatedPhotoPaths !== undefined)
      petUpdateData.photoPaths = validatedPhotoPaths;
    if (dto.energyLevel !== undefined)
      petUpdateData.energyLevel = dto.energyLevel;
    if (dto.handlingLevel !== undefined)
      petUpdateData.handlingLevel = dto.handlingLevel;
    if (dto.trainingLevel !== undefined)
      petUpdateData.trainingLevel = dto.trainingLevel;
    if (dto.goodWithPeople !== undefined)
      petUpdateData.goodWithPeople = dto.goodWithPeople;
    if (dto.goodWithKids !== undefined)
      petUpdateData.goodWithKids = dto.goodWithKids;
    if (dto.goodWithDogs !== undefined)
      petUpdateData.goodWithDogs = dto.goodWithDogs;
    if (dto.goodWithCats !== undefined)
      petUpdateData.goodWithCats = dto.goodWithCats;
    if (dto.apartmentFriendly !== undefined)
      petUpdateData.apartmentFriendly = dto.apartmentFriendly;
    if (dto.yardRequired !== undefined)
      petUpdateData.yardRequired = dto.yardRequired;
    if (dto.status !== undefined) petUpdateData.status = dto.status;

    if (dto.medicalRecord !== undefined) {
      const med = dto.medicalRecord;
      const medUpdate: Prisma.MedicalRecordUpdateWithoutPetInput = {};
      if (med.vaccinated !== undefined) medUpdate.vaccinated = med.vaccinated;
      if (med.vaccinationDetails !== undefined)
        medUpdate.vaccinationDetails = med.vaccinationDetails;
      if (med.dewormed !== undefined) medUpdate.dewormed = med.dewormed;
      if (med.dewormingDetails !== undefined)
        medUpdate.dewormingDetails = med.dewormingDetails;
      if (med.sterilized !== undefined) medUpdate.sterilized = med.sterilized;
      if (med.healthConditions !== undefined)
        medUpdate.healthConditions = med.healthConditions;
      if (med.specialCare !== undefined)
        medUpdate.specialCare = med.specialCare;
      if (med.internalNotes !== undefined)
        medUpdate.internalNotes = med.internalNotes;

      if (Object.keys(medUpdate).length > 0) {
        petUpdateData.medicalRecord = {
          upsert: {
            update: medUpdate,
            create: {
              vaccinated: med.vaccinated ?? false,
              vaccinationDetails: med.vaccinationDetails ?? null,
              dewormed: med.dewormed ?? false,
              dewormingDetails: med.dewormingDetails ?? null,
              sterilized: med.sterilized ?? false,
              healthConditions: med.healthConditions ?? null,
              specialCare: med.specialCare ?? null,
              internalNotes: med.internalNotes ?? null,
            },
          },
        };
      }
    }

    if (Object.keys(petUpdateData).length === 0) {
      throw new BadRequestException(
        'Debe proporcionar al menos un campo válido para actualizar la ficha de adopción',
      );
    }

    return runSerializableTransaction(
      this.prisma,
      async (tx) => {
        // Lookup inicial para conocer el shelterId de la mascota
        const lookupPet = await tx.adoptionPet.findUnique({
          where: { id: petId },
          select: { id: true, shelterId: true },
        });

        if (!lookupPet) {
          throw new NotFoundException('Ficha de adopción no encontrada');
        }

        // 1. Bloquear primero Shelter (orden canónico: Shelter -> Entidad hija)
        await lockShelterRow(tx, lookupPet.shelterId);

        const shelter = await tx.shelter.findUnique({
          where: { id: lookupPet.shelterId },
          select: { id: true, ownerId: true, status: true },
        });

        if (!shelter) {
          throw new NotFoundException('Refugio no encontrado');
        }

        if (shelter.ownerId !== user.userId) {
          throw new ForbiddenException(
            'Solo el Responsable Principal del refugio puede modificar sus fichas de adopción (RB-02, RB-04)',
          );
        }

        if (shelter.status !== 'APROBADO') {
          throw new ConflictException(
            `No se pueden modificar las publicaciones de adopción mientras el refugio se encuentra en estado ${shelter.status} (RB-22)`,
          );
        }

        return tx.adoptionPet.update({
          where: { id: petId },
          data: petUpdateData,
          select: OWNER_ADOPTION_PET_SELECT,
        });
      },
      {
        logger: this.logger,
        operationErrorMessage:
          'No fue posible actualizar la ficha de adopción en este momento.',
      },
    );
  }

  /**
   * Consulta privada del inventario de mascotas de un refugio
   * (GET /api/v1/shelters/:id/adoptions).
   * - Accesible exclusivamente por el Responsable Principal (`shelter.ownerId`)
   *   o por un `ADMINISTRADOR`.
   * - Conserva acceso de lectura aunque el refugio esté `SUSPENDIDO` o no aprobado (RB-22, RB-23).
   * - Incluye los campos médicos privados (`OWNER_ADOPTION_PET_SELECT`).
   */
  async findByShelterForOwnerOrAdmin(
    shelterId: string,
    user: AuthenticatedUser,
  ) {
    if (!UUID_REGEX.test(shelterId)) {
      throw new BadRequestException('Identificador de refugio inválido');
    }

    let shelter: { id: string; ownerId: string } | null;
    try {
      shelter = await this.prisma.shelter.findUnique({
        where: { id: shelterId },
        select: { id: true, ownerId: true },
      });
    } catch {
      this.logger.error('Error al consultar refugio para inventario privado');
      throw new ServiceUnavailableException(
        'No fue posible consultar el inventario de adopciones del refugio.',
      );
    }

    if (!shelter) {
      throw new NotFoundException('Refugio no encontrado');
    }

    if (shelter.ownerId !== user.userId && user.role !== 'ADMINISTRADOR') {
      throw new ForbiddenException(
        'Solo el Responsable Principal del refugio o un Administrador pueden consultar su inventario privado de adopciones (RB-02, RB-04)',
      );
    }

    try {
      return await this.prisma.adoptionPet.findMany({
        where: { shelterId },
        select: OWNER_ADOPTION_PET_SELECT,
        orderBy: { createdAt: 'desc' },
      });
    } catch {
      this.logger.error('Error al listar inventario privado de adopciones');
      throw new ServiceUnavailableException(
        'No fue posible consultar el inventario de adopciones del refugio.',
      );
    }
  }
}
