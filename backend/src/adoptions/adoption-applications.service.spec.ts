import {
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import type { AuthenticatedUser } from '../auth/jwt-auth.guard';
import { AdoptionsService } from './adoptions.service';

const OWNER_USER: AuthenticatedUser = {
  sub: '11111111-1111-4111-8111-111111111101',
  userId: '00000000-0000-4000-8000-000000000101',
  email: 'refugio@petlink.test',
  role: 'USUARIO',
};

const APPLICANT_USER: AuthenticatedUser = {
  sub: '11111111-1111-4111-8111-111111111102',
  userId: '00000000-0000-4000-8000-000000000102',
  email: 'adoptante@petlink.test',
  role: 'USUARIO',
};

const OTHER_USER: AuthenticatedUser = {
  sub: '11111111-1111-4111-8111-111111111103',
  userId: '00000000-0000-4000-8000-000000000103',
  email: 'tercero@petlink.test',
  role: 'RESCATISTA',
};

const SHELTER_ID = '33333333-3333-4333-8333-333333333301';
const PET_ID = '66666666-6666-4666-8666-666666666601';
const APPLICATION_ID = '88888888-8888-4888-8888-888888888801';

describe('AdoptionsService — Solicitudes y Seguimiento (TAREA-S4-03)', () => {
  let service: AdoptionsService;
  let prismaMock: any;

  const validApplyDto = {
    housingType: 'Casa propia',
    hasYard: true,
    householdConditions:
      'Casa con patio cercado, vivimos 2 adultos sin otras mascotas y con disponibilidad diaria.',
    petExperience:
      'Hemos cuidado dos perros adoptados durante más de 8 años con vacunas y veterinario al día.',
    commitmentStatement:
      'Me comprometo a brindar cuidados veterinarios, alimentación y seguimiento postadopción.',
  };

  beforeEach(() => {
    prismaMock = {
      adoptionPet: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      shelter: {
        findUnique: jest.fn(),
      },
      adoptionApplication: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      adoptionFollowUp: {
        create: jest.fn(),
        findMany: jest.fn(),
      },
      $transaction: jest.fn((fn: (tx: any) => Promise<any>) => fn(prismaMock)),
    };

    service = new AdoptionsService(prismaMock as unknown as PrismaService);
  });

  it('crea solicitud de adopción en estado PENDIENTE para mascota DISPONIBLE de refugio APROBADO (RF-08, RF-10)', async () => {
    prismaMock.adoptionPet.findUnique.mockResolvedValue({
      id: PET_ID,
      status: 'DISPONIBLE',
      shelter: { id: SHELTER_ID, status: 'APROBADO', ownerId: OWNER_USER.userId },
    });
    prismaMock.adoptionApplication.findFirst.mockResolvedValue(null);
    prismaMock.adoptionApplication.create.mockResolvedValue({
      id: APPLICATION_ID,
      petId: PET_ID,
      applicantId: APPLICANT_USER.userId,
      ...validApplyDto,
      status: 'PENDIENTE',
    });

    const created = await service.applyForAdoption(
      PET_ID,
      validApplyDto,
      APPLICANT_USER,
    );

    expect(created.status).toBe('PENDIENTE');
    expect(created.applicantId).toBe(APPLICANT_USER.userId);
  });

  it('rechaza solicitud duplicada activa con ConflictException', async () => {
    prismaMock.adoptionPet.findUnique.mockResolvedValue({
      id: PET_ID,
      status: 'DISPONIBLE',
      shelter: { id: SHELTER_ID, status: 'APROBADO', ownerId: OWNER_USER.userId },
    });
    prismaMock.adoptionApplication.findFirst.mockResolvedValue({
      id: APPLICATION_ID,
      status: 'PENDIENTE',
    });

    await expect(
      service.applyForAdoption(PET_ID, validApplyDto, APPLICANT_USER),
    ).rejects.toThrow(ConflictException);
  });

  it('protege privacidad de solicitantes: solo Responsable Principal o Admin pueden ver solicitudes del refugio (RF-11, RNF-03)', async () => {
    prismaMock.shelter.findUnique.mockResolvedValue({
      id: SHELTER_ID,
      ownerId: OWNER_USER.userId,
    });

    await expect(
      service.findApplicationsByShelter(SHELTER_ID, OTHER_USER),
    ).rejects.toThrow(ForbiddenException);
  });

  it('al APROBAR una solicitud, el refugio actualiza la mascota a ADOPTADO en transacción (RF-09, RB-05)', async () => {
    prismaMock.adoptionApplication.findUnique.mockResolvedValue({
      id: APPLICATION_ID,
      applicantId: APPLICANT_USER.userId,
      status: 'EN_REVISION',
      reviewerNotes: null,
      pet: {
        id: PET_ID,
        status: 'EN_PROCESO',
        shelter: {
          id: SHELTER_ID,
          ownerId: OWNER_USER.userId,
          status: 'APROBADO',
        },
      },
    });
    prismaMock.adoptionApplication.update.mockResolvedValue({
      id: APPLICATION_ID,
      status: 'APROBADA',
      reviewerNotes: 'Hogar verificado y apto',
    });
    prismaMock.adoptionPet.update.mockResolvedValue({
      id: PET_ID,
      status: 'ADOPTADO',
    });

    const updated = await service.reviewApplication(
      APPLICATION_ID,
      { status: 'APROBADA', reviewerNotes: 'Hogar verificado y apto' },
      OWNER_USER,
    );

    expect(updated.status).toBe('APROBADA');
    expect(prismaMock.adoptionPet.update).toHaveBeenCalledWith({
      where: { id: PET_ID },
      data: { status: 'ADOPTADO' },
    });
  });

  it('permite seguimiento postadopción únicamente en solicitudes APROBADAS (RF-12)', async () => {
    prismaMock.adoptionApplication.findUnique.mockResolvedValue({
      id: APPLICATION_ID,
      applicantId: APPLICANT_USER.userId,
      status: 'PENDIENTE',
      pet: { shelter: { ownerId: OWNER_USER.userId } },
    });

    await expect(
      service.createFollowUp(
        APPLICATION_ID,
        { notes: 'Visita de control al primer mes de adopción' },
        OWNER_USER,
      ),
    ).rejects.toThrow(ConflictException);
  });
});
