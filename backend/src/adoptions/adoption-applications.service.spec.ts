import {
  BadRequestException,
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

const ADMIN_USER: AuthenticatedUser = {
  sub: '11111111-1111-4111-8111-111111111104',
  userId: '00000000-0000-4000-8000-000000000104',
  email: 'admin@petlink.test',
  role: 'ADMINISTRADOR',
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
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        count: jest.fn().mockResolvedValue(0),
      },
      adoptionFollowUp: {
        create: jest.fn(),
        findMany: jest.fn(),
      },
      $queryRaw: jest.fn().mockResolvedValue([{ id: SHELTER_ID }]),
      $transaction: jest.fn((fn: (tx: any) => Promise<any>) => fn(prismaMock)),
    };

    service = new AdoptionsService(prismaMock as unknown as PrismaService);
  });

  it('crea solicitud de adopción en estado PENDIENTE para mascota DISPONIBLE de refugio APROBADO (RF-08, RF-10)', async () => {
    prismaMock.adoptionPet.findUnique.mockResolvedValue({
      id: PET_ID,
      shelterId: SHELTER_ID,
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
    expect(prismaMock.$queryRaw).toHaveBeenCalledTimes(2);
  });

  it('rechaza solicitud duplicada activa con ConflictException', async () => {
    prismaMock.adoptionPet.findUnique.mockResolvedValue({
      id: PET_ID,
      shelterId: SHELTER_ID,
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

  it('al APROBAR una solicitud, bloquea Shelter->Pet, actualiza mascota a ADOPTADO y rechaza solicitudes competidoras (RF-09, RB-05)', async () => {
    prismaMock.adoptionApplication.findUnique
      .mockResolvedValueOnce({
        id: APPLICATION_ID,
        pet: { id: PET_ID, shelterId: SHELTER_ID },
      })
      .mockResolvedValueOnce({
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
    prismaMock.adoptionApplication.findFirst.mockResolvedValue(null);
    prismaMock.adoptionApplication.update.mockResolvedValue({
      id: APPLICATION_ID,
      status: 'APROBADA',
      reviewerNotes: 'Hogar verificado y apto',
    });
    prismaMock.adoptionPet.update.mockResolvedValue({
      id: PET_ID,
      status: 'ADOPTADO',
    });
    prismaMock.adoptionApplication.updateMany.mockResolvedValue({ count: 2 });

    const updated = await service.reviewApplication(
      APPLICATION_ID,
      { status: 'APROBADA', reviewerNotes: 'Hogar verificado y apto' },
      OWNER_USER,
    );

    expect(updated.status).toBe('APROBADA');
    expect(prismaMock.$queryRaw).toHaveBeenCalledTimes(2);
    expect(prismaMock.adoptionPet.update).toHaveBeenCalledWith({
      where: { id: PET_ID },
      data: { status: 'ADOPTADO' },
    });
    expect(prismaMock.adoptionApplication.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          petId: PET_ID,
          id: { not: APPLICATION_ID },
          status: { in: ['PENDIENTE', 'EN_REVISION'] },
        },
        data: expect.objectContaining({ status: 'RECHAZADA' }),
      }),
    );
  });

  it('impide doble aprobación si la mascota ya está ADOPTADO o existe otra solicitud APROBADA', async () => {
    prismaMock.adoptionApplication.findUnique
      .mockResolvedValueOnce({
        id: APPLICATION_ID,
        pet: { id: PET_ID, shelterId: SHELTER_ID },
      })
      .mockResolvedValueOnce({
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
    prismaMock.adoptionApplication.findFirst.mockResolvedValue({
      id: '88888888-8888-4888-8888-888888888899',
    });

    await expect(
      service.reviewApplication(
        APPLICATION_ID,
        { status: 'APROBADA' },
        OWNER_USER,
      ),
    ).rejects.toThrow(ConflictException);
    expect(prismaMock.adoptionApplication.update).not.toHaveBeenCalled();
  });

  it('revierte pet.status a DISPONIBLE si se rechaza o cancela la única solicitud en EN_REVISION', async () => {
    prismaMock.adoptionApplication.findUnique
      .mockResolvedValueOnce({
        id: APPLICATION_ID,
        pet: { id: PET_ID, shelterId: SHELTER_ID },
      })
      .mockResolvedValueOnce({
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
      status: 'CANCELADA',
    });
    prismaMock.adoptionApplication.count.mockResolvedValue(0);

    await service.reviewApplication(
      APPLICATION_ID,
      { status: 'CANCELADA' },
      APPLICANT_USER,
    );

    expect(prismaMock.adoptionPet.update).toHaveBeenCalledWith({
      where: { id: PET_ID },
      data: { status: 'DISPONIBLE' },
    });
  });

  it('restringe la evaluación exclusivamente al Responsable Principal (RB-05) y exige refugio APROBADO (RB-22)', async () => {
    prismaMock.adoptionApplication.findUnique
      .mockResolvedValueOnce({
        id: APPLICATION_ID,
        pet: { id: PET_ID, shelterId: SHELTER_ID },
      })
      .mockResolvedValueOnce({
        id: APPLICATION_ID,
        applicantId: APPLICANT_USER.userId,
        status: 'PENDIENTE',
        reviewerNotes: null,
        pet: {
          id: PET_ID,
          status: 'DISPONIBLE',
          shelter: {
            id: SHELTER_ID,
            ownerId: OWNER_USER.userId,
            status: 'APROBADO',
          },
        },
      });

    await expect(
      service.reviewApplication(
        APPLICATION_ID,
        { status: 'APROBADA' },
        ADMIN_USER,
      ),
    ).rejects.toThrow(ForbiddenException);

    prismaMock.adoptionApplication.findUnique
      .mockResolvedValueOnce({
        id: APPLICATION_ID,
        pet: { id: PET_ID, shelterId: SHELTER_ID },
      })
      .mockResolvedValueOnce({
        id: APPLICATION_ID,
        applicantId: APPLICANT_USER.userId,
        status: 'PENDIENTE',
        reviewerNotes: null,
        pet: {
          id: PET_ID,
          status: 'DISPONIBLE',
          shelter: {
            id: SHELTER_ID,
            ownerId: OWNER_USER.userId,
            status: 'SUSPENDIDO',
          },
        },
      });

    await expect(
      service.reviewApplication(
        APPLICATION_ID,
        { status: 'APROBADA' },
        OWNER_USER,
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('permite seguimiento postadopción únicamente en solicitudes APROBADAS y valida photoPaths contra Supabase Storage (RF-12)', async () => {
    prismaMock.adoptionApplication.findUnique.mockResolvedValueOnce({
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

    // Rechaza URLs externas o maliciosas
    await expect(
      service.createFollowUp(
        APPLICATION_ID,
        {
          notes: 'Visita de control al primer mes de adopción',
          photoPaths: ['javascript:alert(1)'],
        },
        OWNER_USER,
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.createFollowUp(
        APPLICATION_ID,
        {
          notes: 'Visita de control al primer mes de adopción',
          photoPaths: ['https://evil.example.com/photo.jpg'],
        },
        OWNER_USER,
      ),
    ).rejects.toThrow(BadRequestException);

    // Acepta ruta válida de Supabase Storage en la carpeta del autor
    const validPath = `adopciones-mascotas/${OWNER_USER.sub}/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg`;
    prismaMock.adoptionApplication.findUnique.mockResolvedValueOnce({
      id: APPLICATION_ID,
      applicantId: APPLICANT_USER.userId,
      status: 'APROBADA',
      pet: { shelter: { ownerId: OWNER_USER.userId } },
    });
    prismaMock.adoptionFollowUp.create.mockResolvedValueOnce({
      id: '99999999-9999-4999-8999-999999999901',
      applicationId: APPLICATION_ID,
      photoPaths: [validPath],
    });

    const createdFollowUp = await service.createFollowUp(
      APPLICATION_ID,
      {
        notes: 'Mascota adaptada en perfecto estado de salud',
        photoPaths: [validPath],
      },
      OWNER_USER,
    );
    expect(createdFollowUp.photoPaths).toEqual([validPath]);
  });
});
