import * as net from 'node:net';
import * as tls from 'node:tls';

jest.mock('../database/mongoose.module', () => ({
  DatabaseModule: {
    forRoot: () => ({
      module: class MockDatabaseModule {},
    }),
  },
}));

jest.mock('../reports/reports.module', () => ({
  ReportsModule: class MockReportsModule {},
}));

jest.mock('../sightings/sightings.module', () => ({
  SightingsModule: class MockSightingsModule {},
}));

jest.mock('../interventions/interventions.module', () => ({
  InterventionsModule: class MockInterventionsModule {},
}));

jest.mock('../abuse-reports/abuse-reports.module', () => ({
  AbuseReportsModule: class MockAbuseReportsModule {},
}));

jest.mock('../unlawful-removals/unlawful-removals.module', () => ({
  UnlawfulRemovalsModule: class MockUnlawfulRemovalsModule {},
}));

jest.mock('../ai/ai.module', () => ({
  AiModule: class MockAiModule {},
}));

import { Injectable, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../app.module';
import {
  AdoptionApplicationStatus,
  AdoptionPetStatus,
  AffiliationActorRole,
  AffiliationStatus,
  BackupScope,
  BackupStatus,
  EnergyLevel,
  GlobalRole,
  HandlingLevel,
  PetAgeCategory,
  PetSex,
  PetSize,
  PetSpecies,
  Prisma,
  RescuerRequestStatus,
  ShelterStatus,
  TrainingLevel,
  UserAuditAction,
} from '../generated/prisma/client';
import { PrismaModule } from './prisma.module';
import { PrismaService } from './prisma.service';

const SYNTHETIC_DATABASE_URL =
  'postgresql://postgres:synthetic_offline_secret@127.0.0.1:5432/petlink_unit_test?schema=public';

describe('PrismaService & PrismaModule (ACT-F04-01)', () => {
  let netConnectSpy: jest.SpyInstance;
  let tlsConnectSpy: jest.SpyInstance;

  beforeEach(() => {
    netConnectSpy = jest.spyOn(net.Socket.prototype, 'connect');
    tlsConnectSpy = jest.spyOn(tls, 'connect');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Pruebas unitarias de PrismaService (validación explícita de configuración)', () => {
    it('1. debe rechazar explícitamente la inicialización cuando DATABASE_URL no está definida (sin usar "" silencioso)', () => {
      const mockConfigService = {
        get: jest.fn().mockReturnValue(undefined),
      } as unknown as ConfigService;

      expect(() => new PrismaService(mockConfigService)).toThrow(
        /\[PrismaService\] Configuración inválida: DATABASE_URL no está definida o está vacía/,
      );
      expect(netConnectSpy).not.toHaveBeenCalled();
    });

    it('2. debe rechazar explícitamente la inicialización cuando DATABASE_URL es cadena vacía o solo espacios', () => {
      const emptyConfigService = {
        get: jest.fn().mockReturnValue('   '),
      } as unknown as ConfigService;

      expect(() => new PrismaService(emptyConfigService)).toThrow(
        /\[PrismaService\] Configuración inválida: DATABASE_URL no está definida o está vacía/,
      );
      expect(netConnectSpy).not.toHaveBeenCalled();
    });

    it('3. debe rechazar protocolos inválidos sin filtrar el valor sensible en el mensaje de error', () => {
      const secretInvalidValue =
        'mysql://usuario_secreto:clave_secreta@host/db';
      const invalidProtocolConfig = {
        get: jest.fn().mockReturnValue(secretInvalidValue),
      } as unknown as ConfigService;

      let capturedError: Error | undefined;
      try {
        new PrismaService(invalidProtocolConfig);
      } catch (err) {
        capturedError = err as Error;
      }

      expect(capturedError).toBeDefined();
      expect(capturedError?.message).toMatch(
        /DATABASE_URL debe comenzar con el protocolo postgresql:\/\/ o postgres:\/\//,
      );
      expect(capturedError?.message).not.toContain('clave_secreta');
      expect(netConnectSpy).not.toHaveBeenCalled();
    });

    it('4. debe instanciarse correctamente con una DATABASE_URL válida sin abrir conexiones TCP y ejecutar $disconnect en onModuleDestroy', async () => {
      const validConfigService = {
        get: jest.fn().mockReturnValue(SYNTHETIC_DATABASE_URL),
      } as unknown as ConfigService;

      const service = new PrismaService(validConfigService);
      expect(service).toBeDefined();
      expect(service.constructor).toBe(PrismaService);
      expect(typeof service.$connect).toBe('function');
      expect(typeof service.$disconnect).toBe('function');
      expect(typeof service.onModuleDestroy).toBe('function');
      expect(netConnectSpy).not.toHaveBeenCalled();
      expect(tlsConnectSpy).not.toHaveBeenCalled();

      const disconnectSpy = jest
        .spyOn(service, '$disconnect')
        .mockResolvedValue(undefined);

      await service.onModuleDestroy();
      expect(disconnectSpy).toHaveBeenCalledTimes(1);
      expect(netConnectSpy).not.toHaveBeenCalled();
    });
  });

  describe('Pruebas de integración DI con NestJS (PrismaModule y AppModule sin conexión TCP)', () => {
    const originalDatabaseUrl = process.env.DATABASE_URL;

    beforeEach(() => {
      process.env.DATABASE_URL = SYNTHETIC_DATABASE_URL;
    });

    afterEach(() => {
      if (originalDatabaseUrl === undefined) {
        delete process.env.DATABASE_URL;
      } else {
        process.env.DATABASE_URL = originalDatabaseUrl;
      }
    });

    it('5. debe exponer PrismaService globalmente a otros módulos vía PrismaModule sin abrir sockets TCP', async () => {
      @Injectable()
      class ConsumerTestService {
        constructor(public readonly prisma: PrismaService) {}
      }

      @Module({
        providers: [ConsumerTestService],
      })
      class ConsumerTestModule {}

      const moduleRef: TestingModule = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({
            isGlobal: true,
            ignoreEnvFile: true,
            load: [() => ({ DATABASE_URL: SYNTHETIC_DATABASE_URL })],
          }),
          PrismaModule,
          ConsumerTestModule,
        ],
      }).compile();

      await moduleRef.init();

      const consumer = moduleRef.get(ConsumerTestService);
      expect(consumer.prisma).toBeDefined();
      expect(consumer.prisma.constructor).toBe(PrismaService);
      expect(typeof consumer.prisma.$disconnect).toBe('function');
      expect(netConnectSpy).not.toHaveBeenCalled();
      expect(tlsConnectSpy).not.toHaveBeenCalled();

      await moduleRef.close();
      expect(netConnectSpy).not.toHaveBeenCalled();
    });

    it(
      '6. debe inicializar y cerrar AppModule completo resolviendo PrismaService sin conexiones TCP',
      async () => {
        const moduleRef: TestingModule = await Test.createTestingModule({
          imports: [AppModule],
        }).compile();

        try {
          await moduleRef.init();

          const prismaService = moduleRef.get(PrismaService);
          expect(prismaService).toBeDefined();
          expect(prismaService.constructor).toBe(PrismaService);
          expect(netConnectSpy).not.toHaveBeenCalled();
          expect(tlsConnectSpy).not.toHaveBeenCalled();

          const disconnectSpy = jest.spyOn(prismaService, '$disconnect');
          await moduleRef.close();

          expect(disconnectSpy).toHaveBeenCalledTimes(1);
          expect(netConnectSpy).not.toHaveBeenCalled();
          expect(tlsConnectSpy).not.toHaveBeenCalled();
        } finally {
          await moduleRef.close().catch(() => undefined);
        }
      },
      20000,
    );
  });

  describe('Pruebas de modelos y tipos generados (ACT-F04-02: User, Profile, GlobalRole)', () => {
    it('7. debe definir estrictamente los 3 roles globales aprobados (USUARIO, RESCATISTA, ADMINISTRADOR) sin COLABORADOR', () => {
      const roles = Object.values(GlobalRole);
      expect(roles).toEqual(['USUARIO', 'RESCATISTA', 'ADMINISTRADOR']);
      expect(roles).toHaveLength(3);
      expect(roles).not.toContain('COLABORADOR');
      expect(roles).not.toContain('RESPONSABLE_PRINCIPAL');
    });

    it('8. debe definir en User los campos exactos del esquema sin almacenar contraseñas (RF-01, RNF-01)', () => {
      const userFields = Object.values(Prisma.UserScalarFieldEnum);
      expect(userFields).toEqual([
        'id',
        'supabaseUid',
        'email',
        'role',
        'isActive',
        'activeSessionId',
        'activeSessionStartedAt',
        'activeDeviceLabel',
        'createdAt',
        'updatedAt',
      ]);
      expect(userFields).not.toContain('password');
      expect(userFields).not.toContain('passwordHash');
    });

    it('9. debe definir en Profile los campos exactos sin requerir INE ni fecha de nacimiento en registro general', () => {
      const profileFields = Object.values(Prisma.ProfileScalarFieldEnum);
      expect(profileFields).toEqual([
        'id',
        'userId',
        'firstName',
        'lastName',
        'phone',
        'avatarUrl',
        'createdAt',
        'updatedAt',
      ]);
      expect(profileFields).not.toContain('ine');
      expect(profileFields).not.toContain('birthDate');
    });

    it('10. debe exponer los delegados user y profile en PrismaService y validar tipos de creación 1:0..1 sin abrir conexiones TCP', () => {
      const validConfigService = {
        get: jest.fn().mockReturnValue(SYNTHETIC_DATABASE_URL),
      } as unknown as ConfigService;

      const service = new PrismaService(validConfigService);
      expect(service.user).toBeDefined();
      expect(typeof service.user.findUnique).toBe('function');
      expect(typeof service.user.create).toBe('function');
      expect(service.profile).toBeDefined();
      expect(typeof service.profile.findUnique).toBe('function');
      expect(typeof service.profile.upsert).toBe('function');

      const validUserWithProfileInput: Prisma.UserCreateInput = {
        supabaseUid: '00000000-0000-4000-8000-000000000001',
        email: 'usuario@petlink.edu.mx',
        profile: {
          create: {
            firstName: 'María',
            lastName: 'Hernández',
          },
        },
      };

      const validProfileOptionalFields: Prisma.ProfileCreateWithoutUserInput = {
        firstName: 'Carlos',
        lastName: 'López',
        phone: null,
        avatarUrl: null,
      };

      expect(validUserWithProfileInput.role).toBeUndefined();
      expect(validUserWithProfileInput.profile?.create).toBeDefined();
      expect(validProfileOptionalFields.phone).toBeNull();
      expect(netConnectSpy).not.toHaveBeenCalled();
      expect(tlsConnectSpy).not.toHaveBeenCalled();
    });
  });

  describe('Pruebas de modelos y tipos generados (ACT-F04-03: Shelter, ShelterVerification, ShelterStatus)', () => {
    it('11. debe definir estrictamente los 4 estados de verificación de refugio en ShelterStatus', () => {
      const statuses = Object.values(ShelterStatus);
      expect(statuses).toEqual([
        'PENDIENTE',
        'APROBADO',
        'RECHAZADO',
        'SUSPENDIDO',
      ]);
      expect(statuses).toHaveLength(4);
    });

    it('12. debe definir en Shelter y ShelterVerification los campos exactos del esquema con evidencePaths y auditoría inmutable', () => {
      const shelterFields = Object.values(Prisma.ShelterScalarFieldEnum);
      expect(shelterFields).toEqual([
        'id',
        'ownerId',
        'name',
        'description',
        'address',
        'city',
        'state',
        'contactEmail',
        'contactPhone',
        'websiteUrl',
        'evidencePaths',
        'status',
        'verifiedAt',
        'createdAt',
        'updatedAt',
      ]);

      const verificationFields = Object.values(
        Prisma.ShelterVerificationScalarFieldEnum,
      );
      expect(verificationFields).toEqual([
        'id',
        'shelterId',
        'reviewerId',
        'previousStatus',
        'newStatus',
        'reason',
        'createdAt',
      ]);
    });

    it('13. debe exponer los delegados shelter y shelterVerification en PrismaService sin abrir conexiones TCP', () => {
      const validConfigService = {
        get: jest.fn().mockReturnValue(SYNTHETIC_DATABASE_URL),
      } as unknown as ConfigService;

      const service = new PrismaService(validConfigService);
      expect(service.shelter).toBeDefined();
      expect(typeof service.shelter.create).toBe('function');
      expect(typeof service.shelter.findMany).toBe('function');
      expect(typeof service.shelter.findUnique).toBe('function');
      expect(typeof service.shelter.update).toBe('function');
      expect(service.shelterVerification).toBeDefined();
      expect(typeof service.shelterVerification.create).toBe('function');
      expect(netConnectSpy).not.toHaveBeenCalled();
      expect(tlsConnectSpy).not.toHaveBeenCalled();
    });
  });

  describe('Pruebas de modelos y tipos generados (ACT-F04-04: RescuerRequest, RescuerRequestReview, ShelterAffiliation, ShelterAffiliationHistory)', () => {
    it('14. debe definir estrictamente los enums RescuerRequestStatus, AffiliationStatus y AffiliationActorRole', () => {
      expect(Object.values(RescuerRequestStatus)).toEqual([
        'PENDIENTE',
        'APROBADA',
        'RECHAZADA',
        'SUSPENDIDA',
        'REVOCADA',
      ]);
      expect(Object.values(AffiliationStatus)).toEqual([
        'PENDIENTE',
        'APROBADA',
        'RECHAZADA',
        'REVOCADA',
        'RETIRADA',
      ]);
      expect(Object.values(AffiliationActorRole)).toEqual([
        'TITULAR_AFILIACION',
        'RESPONSABLE_REFUGIO',
      ]);
    });

    it('15. debe definir los campos exactos en RescuerRequest, RescuerRequestReview, ShelterAffiliation y ShelterAffiliationHistory', () => {
      expect(Object.values(Prisma.RescuerRequestScalarFieldEnum)).toEqual([
        'id',
        'userId',
        'phone',
        'inePath',
        'motivation',
        'experience',
        'status',
        'reviewedAt',
        'createdAt',
        'updatedAt',
      ]);

      expect(Object.values(Prisma.RescuerRequestReviewScalarFieldEnum)).toEqual(
        [
          'id',
          'requestId',
          'reviewerId',
          'previousStatus',
          'newStatus',
          'reason',
          'createdAt',
        ],
      );

      expect(Object.values(Prisma.ShelterAffiliationScalarFieldEnum)).toEqual([
        'id',
        'shelterId',
        'rescuerId',
        'message',
        'status',
        'resolvedAt',
        'rejectedAt',
        'withdrawnAt',
        'createdAt',
        'updatedAt',
      ]);

      expect(
        Object.values(Prisma.ShelterAffiliationHistoryScalarFieldEnum),
      ).toEqual([
        'id',
        'affiliationId',
        'actorId',
        'actorRole',
        'actorGlobalRole',
        'previousStatus',
        'newStatus',
        'reason',
        'createdAt',
      ]);
    });

    it('16. debe exponer los delegados rescuerRequest, rescuerRequestReview, shelterAffiliation y shelterAffiliationHistory sin abrir conexiones TCP', () => {
      const validConfigService = {
        get: jest.fn().mockReturnValue(SYNTHETIC_DATABASE_URL),
      } as unknown as ConfigService;

      const service = new PrismaService(validConfigService);
      expect(service.rescuerRequest).toBeDefined();
      expect(typeof service.rescuerRequest.create).toBe('function');
      expect(service.rescuerRequestReview).toBeDefined();
      expect(typeof service.rescuerRequestReview.create).toBe('function');
      expect(service.shelterAffiliation).toBeDefined();
      expect(typeof service.shelterAffiliation.create).toBe('function');
      expect(service.shelterAffiliationHistory).toBeDefined();
      expect(typeof service.shelterAffiliationHistory.create).toBe('function');
      expect(netConnectSpy).not.toHaveBeenCalled();
      expect(tlsConnectSpy).not.toHaveBeenCalled();
    });
  });

  describe('Pruebas de modelos y tipos generados (ACT-F04-05: AdoptionPet, MedicalRecord, AdoptionApplication)', () => {
    it('17. debe definir estrictamente los enums de catálogo de adopción, conducta y solicitudes', () => {
      expect(Object.values(PetSpecies)).toEqual(['PERRO', 'GATO', 'OTRO']);
      expect(Object.values(PetSex)).toEqual(['MACHO', 'HEMBRA']);
      expect(Object.values(PetSize)).toEqual(['PEQUENO', 'MEDIANO', 'GRANDE']);
      expect(Object.values(PetAgeCategory)).toEqual([
        'CACHORRO',
        'JOVEN',
        'ADULTO',
        'SENIOR',
      ]);
      expect(Object.values(EnergyLevel)).toEqual(['BAJO', 'MEDIO', 'ALTO']);
      expect(Object.values(HandlingLevel)).toEqual([
        'FACIL',
        'MODERADO',
        'REQUIERE_EXPERIENCIA',
      ]);
      expect(Object.values(TrainingLevel)).toEqual([
        'NINGUNO',
        'BASICO',
        'AVANZADO',
      ]);
      expect(Object.values(AdoptionPetStatus)).toEqual([
        'DISPONIBLE',
        'EN_PROCESO',
        'ADOPTADO',
        'PAUSADO',
      ]);
      expect(Object.values(AdoptionApplicationStatus)).toEqual([
        'PENDIENTE',
        'EN_REVISION',
        'APROBADA',
        'RECHAZADA',
        'CANCELADA',
      ]);
    });

    it('18. debe definir los campos exactos en AdoptionPet, MedicalRecord y AdoptionApplication', () => {
      expect(Object.values(Prisma.AdoptionPetScalarFieldEnum)).toEqual([
        'id',
        'shelterId',
        'name',
        'species',
        'breed',
        'sex',
        'size',
        'ageCategory',
        'ageMonths',
        'description',
        'photoPaths',
        'energyLevel',
        'handlingLevel',
        'trainingLevel',
        'goodWithPeople',
        'goodWithKids',
        'goodWithDogs',
        'goodWithCats',
        'apartmentFriendly',
        'yardRequired',
        'status',
        'createdAt',
        'updatedAt',
      ]);

      expect(Object.values(Prisma.MedicalRecordScalarFieldEnum)).toEqual([
        'id',
        'petId',
        'vaccinated',
        'vaccinationDetails',
        'dewormed',
        'dewormingDetails',
        'sterilized',
        'healthConditions',
        'specialCare',
        'internalNotes',
        'createdAt',
        'updatedAt',
      ]);

      expect(Object.values(Prisma.AdoptionApplicationScalarFieldEnum)).toEqual([
        'id',
        'petId',
        'applicantId',
        'housingType',
        'hasYard',
        'householdConditions',
        'petExperience',
        'commitmentStatement',
        'status',
        'reviewerNotes',
        'reviewedAt',
        'createdAt',
        'updatedAt',
      ]);
    });

    it('19. debe exponer los delegados adoptionPet, medicalRecord y adoptionApplication sin abrir conexiones TCP', () => {
      const validConfigService = {
        get: jest.fn().mockReturnValue(SYNTHETIC_DATABASE_URL),
      } as unknown as ConfigService;

      const service = new PrismaService(validConfigService);
      expect(service.adoptionPet).toBeDefined();
      expect(typeof service.adoptionPet.create).toBe('function');
      expect(service.medicalRecord).toBeDefined();
      expect(typeof service.medicalRecord.findUnique).toBe('function');
      expect(service.adoptionApplication).toBeDefined();
      expect(typeof service.adoptionApplication.create).toBe('function');
      expect(netConnectSpy).not.toHaveBeenCalled();
      expect(tlsConnectSpy).not.toHaveBeenCalled();
    });
  });

  describe('Pruebas de modelos y tipos generados (Sprint 4 Bloque 1: Sesiones, UserAuditLog, BackupRecord)', () => {
    it('20. debe definir estrictamente los enums UserAuditAction, BackupScope y BackupStatus', () => {
      expect(Object.values(UserAuditAction)).toEqual([
        'ROLE_CHANGED',
        'ACTIVATED',
        'DEACTIVATED',
        'SESSION_REVOKED',
      ]);
      expect(Object.values(BackupScope)).toEqual([
        'FULL',
        'POSTGRESQL',
        'MONGODB',
      ]);
      expect(Object.values(BackupStatus)).toEqual([
        'EN_PROGRESO',
        'COMPLETADO',
        'FALLIDO',
      ]);
    });

    it('21. debe definir los campos exactos en UserAuditLog y BackupRecord soportando respaldos fallidos', () => {
      expect(Object.values(Prisma.UserAuditLogScalarFieldEnum)).toEqual([
        'id',
        'userId',
        'actorId',
        'action',
        'previousRole',
        'newRole',
        'previousIsActive',
        'newIsActive',
        'reason',
        'createdAt',
      ]);

      expect(Object.values(Prisma.BackupRecordScalarFieldEnum)).toEqual([
        'id',
        'scope',
        'status',
        'fileName',
        'storagePath',
        'sizeBytes',
        'sha256',
        'tableCounts',
        'collectionCounts',
        'createdById',
        'errorMessage',
        'createdAt',
        'completedAt',
      ]);
    });

    it('22. debe exponer los delegados userAuditLog y backupRecord y permitir tipado de respaldos fallidos sin abrir conexiones TCP', () => {
      const validConfigService = {
        get: jest.fn().mockReturnValue(SYNTHETIC_DATABASE_URL),
      } as unknown as ConfigService;

      const service = new PrismaService(validConfigService);
      expect(service.userAuditLog).toBeDefined();
      expect(typeof service.userAuditLog.create).toBe('function');
      expect(typeof service.userAuditLog.findMany).toBe('function');
      expect(service.backupRecord).toBeDefined();
      expect(typeof service.backupRecord.create).toBe('function');
      expect(typeof service.backupRecord.findMany).toBe('function');
      expect(typeof service.backupRecord.update).toBe('function');

      const failedBackupInput: Prisma.BackupRecordUncheckedCreateInput = {
        scope: BackupScope.FULL,
        status: BackupStatus.FALLIDO,
        createdById: '00000000-0000-4000-8000-000000000103',
        errorMessage: 'Timeout al consultar MongoDB Atlas',
        fileName: null,
        storagePath: null,
        sizeBytes: null,
        sha256: null,
      };

      const auditInput: Prisma.UserAuditLogUncheckedCreateInput = {
        userId: '00000000-0000-4000-8000-000000000101',
        actorId: '00000000-0000-4000-8000-000000000103',
        action: UserAuditAction.DEACTIVATED,
        previousIsActive: true,
        newIsActive: false,
        reason: 'Incumplimiento reiterado de normas comunitarias',
      };

      expect(failedBackupInput.status).toBe('FALLIDO');
      expect(failedBackupInput.fileName).toBeNull();
      expect(auditInput.action).toBe('DEACTIVATED');
      expect(netConnectSpy).not.toHaveBeenCalled();
      expect(tlsConnectSpy).not.toHaveBeenCalled();
    });
  });
});
