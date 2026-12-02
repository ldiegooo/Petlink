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
  lockAdoptionPetRow,
  lockShelterRow,
  runSerializableTransaction,
} from '../prisma/prisma-concurrency.util';
import type { Prisma } from '../generated/prisma/client';
import type { AuthenticatedUser } from '../auth/jwt-auth.guard';
import { assertOwnedAdoptionPhotoPaths } from './adoption-photos.policy';
import type { CreateAdoptionPetDto } from './dto/create-adoption-pet.dto';
import type { UpdateAdoptionPetDto } from './dto/update-adoption-pet.dto';
import type { QueryAdoptionsDto } from './dto/query-adoptions.dto';
import type { CreateAdoptionApplicationDto } from './dto/create-adoption-application.dto';
import type { ReviewAdoptionApplicationDto } from './dto/review-adoption-application.dto';
import type { CreateAdoptionFollowUpDto } from './dto/create-adoption-followup.dto';

const ALLOWED_APPLICATION_TRANSITIONS: Record<string, string[]> = {
  PENDIENTE: ['EN_REVISION', 'APROBADA', 'RECHAZADA', 'CANCELADA'],
  EN_REVISION: ['APROBADA', 'RECHAZADA', 'CANCELADA'],
  APROBADA: [],
  RECHAZADA: [],
  CANCELADA: [],
};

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

  /**
   * TAREA-S4-03 (RF-08, RF-10, RF-11, RNF-03, RB-05):
   * Registra una solicitud privada de adopción responsable para una mascota DISPONIBLE
   * perteneciente a un refugio APROBADO dentro de una transacción Serializable con
   * bloqueos en orden canónico (Shelter -> AdoptionPet).
   */
  async applyForAdoption(
    petId: string,
    dto: CreateAdoptionApplicationDto,
    user: AuthenticatedUser,
  ) {
    if (!UUID_REGEX.test(petId)) {
      throw new BadRequestException('Identificador de mascota inválido');
    }

    return runSerializableTransaction(
      this.prisma,
      async (tx) => {
        const lookupPet = await tx.adoptionPet.findUnique({
          where: { id: petId },
          select: { id: true, shelterId: true },
        });

        if (!lookupPet) {
          throw new NotFoundException('Mascota en adopción no encontrada');
        }

        // Orden canónico de bloqueos: Shelter -> AdoptionPet
        await lockShelterRow(tx, lookupPet.shelterId);
        await lockAdoptionPetRow(tx, petId);

        const pet = await tx.adoptionPet.findUnique({
          where: { id: petId },
          select: {
            id: true,
            status: true,
            shelter: {
              select: {
                id: true,
                status: true,
                ownerId: true,
              },
            },
          },
        });

        if (!pet) {
          throw new NotFoundException('Mascota en adopción no encontrada');
        }

        if (pet.shelter.status !== 'APROBADO') {
          throw new ConflictException(
            'No es posible solicitar adopción: el refugio responsable no se encuentra APROBADO.',
          );
        }

        if (pet.status !== 'DISPONIBLE') {
          throw new ConflictException(
            `Esta mascota no está disponible para nuevas solicitudes (estado actual: ${pet.status}).`,
          );
        }

        if (pet.shelter.ownerId === user.userId) {
          throw new ForbiddenException(
            'El Responsable Principal del refugio no puede enviarse una solicitud de adopción a sí mismo.',
          );
        }

        const existingActive = await tx.adoptionApplication.findFirst({
          where: {
            petId,
            applicantId: user.userId,
            status: { in: ['PENDIENTE', 'EN_REVISION'] },
          },
          select: { id: true, status: true },
        });

        if (existingActive) {
          throw new ConflictException(
            'Ya tienes una solicitud activa para esta mascota.',
          );
        }

        return tx.adoptionApplication.create({
          data: {
            petId,
            applicantId: user.userId,
            housingType: dto.housingType.trim(),
            hasYard: dto.hasYard,
            householdConditions: dto.householdConditions.trim(),
            petExperience: dto.petExperience.trim(),
            commitmentStatement: dto.commitmentStatement.trim(),
            status: 'PENDIENTE',
          },
        });
      },
      {
        logger: this.logger,
        operationErrorMessage:
          'No fue posible registrar la solicitud de adopción en este momento.',
      },
    );
  }

  /**
   * Consulta de solicitudes propias del usuario autenticado.
   */
  async findMyApplications(user: AuthenticatedUser) {
    return this.prisma.adoptionApplication.findMany({
      where: { applicantId: user.userId },
      orderBy: { createdAt: 'desc' },
      include: {
        pet: {
          select: {
            id: true,
            name: true,
            species: true,
            breed: true,
            status: true,
            shelter: {
              select: {
                id: true,
                name: true,
                city: true,
                state: true,
              },
            },
          },
        },
      },
    });
  }

  /**
   * Consulta privada de solicitudes recibidas por un refugio (RF-11, RNF-03).
   * Exclusivo del Responsable Principal del refugio (`ownerId`) o `ADMINISTRADOR`.
   */
  async findApplicationsByShelter(
    shelterId: string,
    user: AuthenticatedUser,
  ) {
    if (!UUID_REGEX.test(shelterId)) {
      throw new BadRequestException('Identificador de refugio inválido');
    }

    const shelter = await this.prisma.shelter.findUnique({
      where: { id: shelterId },
      select: { id: true, ownerId: true },
    });

    if (!shelter) {
      throw new NotFoundException('Refugio no encontrado');
    }

    if (shelter.ownerId !== user.userId && user.role !== 'ADMINISTRADOR') {
      throw new ForbiddenException(
        'Los datos de solicitantes de adopción son privados y accesibles únicamente por el Responsable Principal del refugio (RF-11, RNF-03).',
      );
    }

    return this.prisma.adoptionApplication.findMany({
      where: { pet: { shelterId } },
      orderBy: { createdAt: 'desc' },
      include: {
        pet: {
          select: {
            id: true,
            name: true,
            species: true,
            status: true,
          },
        },
        applicant: {
          select: {
            id: true,
            email: true,
            profile: {
              select: {
                firstName: true,
                lastName: true,
                phone: true,
              },
            },
          },
        },
        followUps: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });
  }

  /**
   * Evaluación de solicitud por el Responsable Principal del refugio (RF-09, RB-05)
   * o cancelación voluntaria por el propio solicitante.
   *
   * Ejecuta toda la validación y actualización en una transacción `Serializable`
   * adquiriendo bloqueos en orden canónico (`Shelter -> AdoptionPet`) para:
   * - Evitar aprobaciones simultáneas de dos solicitudes para la misma mascota.
   * - Rechazar automáticamente solicitudes competidoras (`PENDIENTE` / `EN_REVISION`) al aprobar una.
   * - Revertir `pet.status` a `DISPONIBLE` si se rechaza o cancela la última solicitud `EN_REVISION`.
   */
  async reviewApplication(
    applicationId: string,
    dto: ReviewAdoptionApplicationDto,
    user: AuthenticatedUser,
  ) {
    if (!UUID_REGEX.test(applicationId)) {
      throw new BadRequestException('Identificador de solicitud inválido');
    }

    return runSerializableTransaction(
      this.prisma,
      async (tx) => {
        const lookup = await tx.adoptionApplication.findUnique({
          where: { id: applicationId },
          select: {
            id: true,
            pet: {
              select: {
                id: true,
                shelterId: true,
              },
            },
          },
        });

        if (!lookup) {
          throw new NotFoundException('Solicitud de adopción no encontrada');
        }

        // Bloqueo en orden canónico: Shelter -> AdoptionPet
        await lockShelterRow(tx, lookup.pet.shelterId);
        await lockAdoptionPetRow(tx, lookup.pet.id);

        const application = await tx.adoptionApplication.findUnique({
          where: { id: applicationId },
          include: {
            pet: {
              select: {
                id: true,
                status: true,
                shelter: {
                  select: {
                    id: true,
                    ownerId: true,
                    status: true,
                  },
                },
              },
            },
          },
        });

        if (!application) {
          throw new NotFoundException('Solicitud de adopción no encontrada');
        }

        const isOwner = application.pet.shelter.ownerId === user.userId;
        const isApplicant = application.applicantId === user.userId;

        if (dto.status === 'CANCELADA') {
          if (!isApplicant && !isOwner) {
            throw new ForbiddenException(
              'No tienes autorización para cancelar esta solicitud de adopción.',
            );
          }
        } else if (!isOwner) {
          // RB-05: exclusivamente el Responsable Principal del refugio evalúa solicitudes
          throw new ForbiddenException(
            'Solo el Responsable Principal del refugio puede evaluar solicitudes de adopción (RF-09, RB-05).',
          );
        }

        if (
          (dto.status === 'EN_REVISION' || dto.status === 'APROBADA') &&
          application.pet.shelter.status !== 'APROBADO'
        ) {
          throw new ConflictException(
            `No se puede avanzar la adopción mientras el refugio se encuentra en estado ${application.pet.shelter.status} (RB-22).`,
          );
        }

        const allowedNext =
          ALLOWED_APPLICATION_TRANSITIONS[application.status] ?? [];
        if (!allowedNext.includes(dto.status)) {
          throw new ConflictException(
            `Transición de estado no permitida: ${application.status} -> ${dto.status}.`,
          );
        }

        const now = new Date();

        if (dto.status === 'APROBADA') {
          if (application.pet.status === 'ADOPTADO') {
            throw new ConflictException(
              'Esta mascota ya fue adoptada y no puede aprobarse otra solicitud.',
            );
          }

          const alreadyApproved = await tx.adoptionApplication.findFirst({
            where: {
              petId: application.pet.id,
              status: 'APROBADA',
              id: { not: applicationId },
            },
            select: { id: true },
          });

          if (alreadyApproved) {
            throw new ConflictException(
              'Esta mascota ya cuenta con una solicitud de adopción aprobada.',
            );
          }
        }

        const updated = await tx.adoptionApplication.update({
          where: { id: applicationId },
          data: {
            status: dto.status,
            reviewerNotes:
              dto.reviewerNotes?.trim() || application.reviewerNotes,
            reviewedAt: now,
          },
        });

        if (dto.status === 'APROBADA') {
          await tx.adoptionPet.update({
            where: { id: application.pet.id },
            data: { status: 'ADOPTADO' },
          });

          // Rechazar automáticamente las demás solicitudes competidoras activas
          await tx.adoptionApplication.updateMany({
            where: {
              petId: application.pet.id,
              id: { not: applicationId },
              status: { in: ['PENDIENTE', 'EN_REVISION'] },
            },
            data: {
              status: 'RECHAZADA',
              reviewerNotes:
                'La mascota fue adoptada mediante otra solicitud aprobada.',
              reviewedAt: now,
            },
          });
        } else if (
          dto.status === 'EN_REVISION' &&
          application.pet.status === 'DISPONIBLE'
        ) {
          await tx.adoptionPet.update({
            where: { id: application.pet.id },
            data: { status: 'EN_PROCESO' },
          });
        } else if (
          (dto.status === 'RECHAZADA' || dto.status === 'CANCELADA') &&
          application.pet.status === 'EN_PROCESO'
        ) {
          const remainingInReview = await tx.adoptionApplication.count({
            where: {
              petId: application.pet.id,
              id: { not: applicationId },
              status: 'EN_REVISION',
            },
          });

          if (remainingInReview === 0) {
            await tx.adoptionPet.update({
              where: { id: application.pet.id },
              data: { status: 'DISPONIBLE' },
            });
          }
        }

        return updated;
      },
      {
        logger: this.logger,
        operationErrorMessage:
          'No fue posible actualizar la solicitud de adopción en este momento.',
      },
    );
  }

  /**
   * Registro de seguimiento postadopción con notas y fotos (RF-12).
   * Solo disponible para solicitudes en estado APROBADA.
   * Valida que `photoPaths` pertenezca al bucket `adopciones-mascotas` dentro
   * de la carpeta del usuario autenticado (`assertOwnedAdoptionPhotoPaths`).
   */
  async createFollowUp(
    applicationId: string,
    dto: CreateAdoptionFollowUpDto,
    user: AuthenticatedUser,
  ) {
    if (!UUID_REGEX.test(applicationId)) {
      throw new BadRequestException('Identificador de solicitud inválido');
    }

    const validatedPhotos = assertOwnedAdoptionPhotoPaths(
      dto.photoPaths ?? [],
      user.sub,
      { allowEmpty: true },
    );

    const application = await this.prisma.adoptionApplication.findUnique({
      where: { id: applicationId },
      include: {
        pet: {
          select: {
            shelter: {
              select: { ownerId: true },
            },
          },
        },
      },
    });

    if (!application) {
      throw new NotFoundException('Solicitud de adopción no encontrada');
    }

    const isOwner = application.pet.shelter.ownerId === user.userId;
    const isAdmin = user.role === 'ADMINISTRADOR';
    if (!isOwner && !isAdmin) {
      throw new ForbiddenException(
        'Solo el Responsable Principal del refugio o un Administrador pueden registrar seguimientos postadopción (RF-12).',
      );
    }

    if (application.status !== 'APROBADA') {
      throw new ConflictException(
        'El seguimiento postadopción solo puede registrarse sobre solicitudes APROBADAS.',
      );
    }

    return this.prisma.adoptionFollowUp.create({
      data: {
        applicationId,
        authorId: user.userId,
        notes: dto.notes.trim(),
        photoPaths: validatedPhotos,
      },
    });
  }

  /**
   * Consulta del historial de seguimiento postadopción (RF-12).
   * Accesible únicamente para el Responsable Principal, el adoptante de la solicitud o ADMINISTRADOR.
   */
  async findFollowUps(applicationId: string, user: AuthenticatedUser) {
    if (!UUID_REGEX.test(applicationId)) {
      throw new BadRequestException('Identificador de solicitud inválido');
    }

    const application = await this.prisma.adoptionApplication.findUnique({
      where: { id: applicationId },
      include: {
        pet: {
          select: {
            shelter: {
              select: { ownerId: true },
            },
          },
        },
      },
    });

    if (!application) {
      throw new NotFoundException('Solicitud de adopción no encontrada');
    }

    const isOwner = application.pet.shelter.ownerId === user.userId;
    const isApplicant = application.applicantId === user.userId;
    const isAdmin = user.role === 'ADMINISTRADOR';

    if (!isOwner && !isApplicant && !isAdmin) {
      throw new ForbiddenException(
        'No tienes autorización para consultar el seguimiento de esta adopción.',
      );
    }

    return this.prisma.adoptionFollowUp.findMany({
      where: { applicationId },
      orderBy: { createdAt: 'desc' },
    });
  }
}
