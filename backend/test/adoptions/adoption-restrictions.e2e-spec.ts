/**
 * adoption-restrictions.e2e-spec.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Suite E2E de Pruebas de Integración y Seguridad: Restricciones de Publicación
 * de Mascotas en Adopción por Estado de Refugio y Permisos de Autoría.
 *
 * TAREA-S3-13 (Bloque A — Cod. BITACORA: `ACT-F16-03`):
 *   - RF-02: Registro y datos públicos de refugios comunitarios.
 *   - RF-03, RB-01: Verificación administrativa formal de refugios con justificación.
 *   - RF-04, RB-22: Solo refugios en estado `APROBADO` pueden publicar mascotas.
 *   - RB-02, RB-04: Solo el Responsable Principal (`ownerId`) puede publicar; los
 *     rescatistas afiliados no tienen autorización para publicar ni editar adopciones.
 *   - RNF-01: Control de acceso RBAC y rechazo ante tokens ausentes o inválidos.
 *   - RNF-05, RF-06: Persistencia atómica de la ficha médica (MedicalRecord 1:1).
 * ─────────────────────────────────────────────────────────────────────────────
 */

process.env.NODE_ENV = 'test';

import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AdoptionsController } from '../../src/adoptions/adoptions.controller';
import { AdoptionsService } from '../../src/adoptions/adoptions.service';
import { SheltersController } from '../../src/shelters/shelters.controller';
import { AdminSheltersController } from '../../src/shelters/admin-shelters.controller';
import { ShelterAffiliationsController } from '../../src/shelters/shelter-affiliations.controller';
import { SheltersService } from '../../src/shelters/shelters.service';
import { ShelterAffiliationsService } from '../../src/shelters/shelter-affiliations.service';
import {
  TEST_USERS,
  authTestProviders,
  createPrismaMock,
} from '../helpers/app-test.module';
import { generateSupabaseToken } from '../helpers/jwt-test.helper';

const ADOPTIONS_URL = '/api/v1/adoptions';
const SHELTERS_URL = '/api/v1/shelters';
const ADMIN_SHELTERS_URL = '/api/v1/admin/shelters';

const FILE_UUID_1 = 'a1111111-2222-4333-8444-555555555001';
const FILE_UUID_2 = 'b2222222-3333-4444-8555-666666666002';

describe('TAREA-S3-13 (Bloque A): Restricciones de Publicación de Adopción por Refugios No Verificados', () => {
  let app: INestApplication;
  let prisma: ReturnType<typeof createPrismaMock>;

  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

  // Tokens de prueba sintéticos con roles y uids estables
  const tokenOwner = generateSupabaseToken(TEST_USERS.usuario.supabaseUid);
  const tokenRescatista = generateSupabaseToken(TEST_USERS.rescatista.supabaseUid);
  const tokenAdmin = generateSupabaseToken(TEST_USERS.administrador.supabaseUid);

  /**
   * Helper para registrar un refugio y opcionalmente transicionar su estado de verificación.
   */
  const createShelterWithStatus = async (
    ownerToken: string = tokenOwner,
    status: 'PENDIENTE' | 'APROBADO' | 'RECHAZADO' | 'SUSPENDIDO' = 'PENDIENTE',
    name: string = 'Refugio Huellitas Seguras Morelia',
  ): Promise<string> => {
    // 1. Registro del refugio por el usuario titular (estado inicial: PENDIENTE)
    const registerRes = await request(app.getHttpServer())
      .post(`${SHELTERS_URL}/register`)
      .set(bearer(ownerToken))
      .send({
        name,
        description: 'Refugio comunitario comprometido con el bienestar animal en Morelia',
        address: 'Calzada Fray Antonio de San Miguel 250, Centro Histórico',
        contactEmail: 'adopciones@huellitasmorelia.org',
        contactPhone: '4432223344',
      })
      .expect(201);

    const shelterId = registerRes.body.id as string;

    // 2. Si se requiere un estado distinto a PENDIENTE, el Administrador ejecuta la verificación
    if (status !== 'PENDIENTE') {
      await request(app.getHttpServer())
        .patch(`${ADMIN_SHELTERS_URL}/${shelterId}/verify`)
        .set(bearer(tokenAdmin))
        .send({
          status,
          reason: `Verificación administrativa formal: transición a ${status}`,
        })
        .expect(200);
    }

    return shelterId;
  };

  /**
   * Helper para generar un payload válido de publicación de mascota en adopción con MedicalRecord.
   */
  const buildValidAdoptionPayload = (
    shelterId: string,
    uploaderUid: string = TEST_USERS.usuario.supabaseUid,
    overrides: Record<string, unknown> = {},
  ) => ({
    shelterId,
    name: 'Canelo',
    species: 'PERRO',
    breed: 'Criollo Mestizo',
    sex: 'MACHO',
    size: 'MEDIANO',
    ageCategory: 'JOVEN',
    ageMonths: 18,
    description: 'Perro noble y juguetón, sociable con niños y rescatado de situación de calle.',
    photoPaths: [`adopciones-mascotas/${uploaderUid}/${FILE_UUID_1}.jpg`],
    energyLevel: 'MEDIO',
    handlingLevel: 'FACIL',
    trainingLevel: 'BASICO',
    goodWithPeople: true,
    goodWithKids: true,
    goodWithDogs: true,
    goodWithCats: false,
    apartmentFriendly: true,
    yardRequired: false,
    medicalRecord: {
      vaccinated: true,
      vaccinationDetails: 'Vacuna Séxtuple y Rabia aplicadas en Noviembre 2026',
      dewormed: true,
      dewormingDetails: 'Tratamiento antiparasitario interno y externo al corriente',
      sterilized: true,
      healthConditions: 'Excelente estado de salud, peso ideal',
      specialCare: 'Paseos diarios y alimentación balanceada',
      internalNotes: 'Registro confidencial de rescate en Morelia',
    },
    ...overrides,
  });

  beforeEach(async () => {
    prisma = createPrismaMock();

    const moduleRef = await Test.createTestingModule({
      controllers: [
        AdoptionsController,
        SheltersController,
        AdminSheltersController,
        ShelterAffiliationsController,
      ],
      providers: [
        ...authTestProviders(prisma),
        AdoptionsService,
        SheltersService,
        ShelterAffiliationsService,
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  // ─── TC-S3-13-01: Rechazo a Refugio en Estado PENDIENTE ─────────────────────
  it('TC-S3-13-01 [RECHAZO]: Refugio en estado PENDIENTE no puede publicar mascotas en adopción → 409 Conflict (RF-04, RB-22)', async () => {
    const pendingShelterId = await createShelterWithStatus(
      tokenOwner,
      'PENDIENTE',
      'Refugio Esperanza PENDIENTE',
    );

    const res = await request(app.getHttpServer())
      .post(ADOPTIONS_URL)
      .set(bearer(tokenOwner))
      .send(buildValidAdoptionPayload(pendingShelterId))
      .expect(409);

    expect(res.body.message).toMatch(
      /no puede publicar mascotas en adopción porque su estado actual es PENDIENTE/i,
    );

    // Garantizar que la persistencia permanezca limpia e inalterada
    expect(prisma.adoptionPets).toHaveLength(0);
    expect(prisma.medicalRecords).toHaveLength(0);
  });

  // ─── TC-S3-13-02: Rechazo a Refugio en Estado RECHAZADO ─────────────────────
  it('TC-S3-13-02 [RECHAZO]: Refugio en estado RECHAZADO por el Administrador no puede publicar → 409 Conflict (RF-03, RF-04, RB-01, RB-22)', async () => {
    const rejectedShelterId = await createShelterWithStatus(
      tokenOwner,
      'RECHAZADO',
      'Refugio Solicitud Rechazada',
    );

    const res = await request(app.getHttpServer())
      .post(ADOPTIONS_URL)
      .set(bearer(tokenOwner))
      .send(buildValidAdoptionPayload(rejectedShelterId))
      .expect(409);

    expect(res.body.message).toMatch(
      /no puede publicar mascotas en adopción porque su estado actual es RECHAZADO/i,
    );

    expect(prisma.adoptionPets).toHaveLength(0);
    expect(prisma.medicalRecords).toHaveLength(0);
  });

  // ─── TC-S3-13-03: Rechazo a Refugio en Estado SUSPENDIDO ────────────────────
  it('TC-S3-13-03 [RECHAZO]: Refugio administrativamente SUSPENDIDO tiene bloqueada la publicación de adopciones → 409 Conflict (RF-04, RB-22, RB-23)', async () => {
    // Registramos un refugio y lo colocamos formalmente en estado SUSPENDIDO
    const suspendedShelterId = await createShelterWithStatus(
      tokenOwner,
      'SUSPENDIDO',
      'Refugio Bajo Suspensión Preventiva',
    );

    const res = await request(app.getHttpServer())
      .post(ADOPTIONS_URL)
      .set(bearer(tokenOwner))
      .send(buildValidAdoptionPayload(suspendedShelterId))
      .expect(409);

    expect(res.body.message).toMatch(
      /no puede publicar mascotas en adopción porque su estado actual es SUSPENDIDO/i,
    );

    expect(prisma.adoptionPets).toHaveLength(0);
    expect(prisma.medicalRecords).toHaveLength(0);
  });

  // ─── TC-S3-13-04: Rechazo ante Identificador de Refugio Inexistente ────────
  it('TC-S3-13-04 [RECHAZO]: Intento de publicar con un shelterId inexistente → 404 Not Found', async () => {
    const nonExistentShelterId = '00000000-0000-4000-8000-999999999999';

    const res = await request(app.getHttpServer())
      .post(ADOPTIONS_URL)
      .set(bearer(tokenOwner))
      .send(buildValidAdoptionPayload(nonExistentShelterId))
      .expect(404);

    expect(res.body.message).toMatch(/refugio no encontrado/i);
    expect(prisma.adoptionPets).toHaveLength(0);
  });

  // ─── TC-S3-13-05: Rechazo a Usuario que NO es el Responsable Principal ─────
  it('TC-S3-13-05 [RECHAZO]: Refugio APROBADO pero usuario autenticado no es el Responsable Principal (ownerId) → 403 Forbidden (RB-02, RB-04)', async () => {
    // Refugio creado por TEST_USERS.usuario
    const approvedShelterId = await createShelterWithStatus(
      tokenOwner,
      'APROBADO',
      'Refugio Amigos Animales Aprobado',
    );

    // TEST_USERS.rescatista intenta publicar en nombre del refugio sin ser su owner
    const res = await request(app.getHttpServer())
      .post(ADOPTIONS_URL)
      .set(bearer(tokenRescatista))
      .send(
        buildValidAdoptionPayload(
          approvedShelterId,
          TEST_USERS.rescatista.supabaseUid,
        ),
      )
      .expect(403);

    expect(res.body.message).toMatch(
      /Solo el Responsable Principal del refugio tiene permisos para esta operación/i,
    );
    expect(prisma.adoptionPets).toHaveLength(0);
  });

  // ─── TC-S3-13-06: Rechazo Específico a Rescatista Afiliado ──────────────────
  it('TC-S3-13-06 [RECHAZO]: Rescatista con afiliación APROBADA al refugio NO puede publicar en el catálogo de adopción → 403 Forbidden (RB-02, RB-04)', async () => {
    const approvedShelterId = await createShelterWithStatus(
      tokenOwner,
      'APROBADO',
      'Refugio Colaborativo Aprobado',
    );

    // 1. Rescatista solicita afiliación al refugio
    const affRes = await request(app.getHttpServer())
      .post(`${SHELTERS_URL}/${approvedShelterId}/affiliations`)
      .set(bearer(tokenRescatista))
      .send({ message: 'Solicitud de afiliación para brigadas de rescate' })
      .expect(201);

    const affiliationId = affRes.body.id as string;

    // 2. El Responsable Principal aprueba la afiliación formalmente
    await request(app.getHttpServer())
      .patch(`${SHELTERS_URL}/${approvedShelterId}/affiliations/${affiliationId}`)
      .set(bearer(tokenOwner))
      .send({ status: 'APROBADA' })
      .expect(200);

    // 3. El rescatista afiliado intenta publicar una ficha de adopción en ese refugio
    // La regla RB-02/RB-04 prohíbe que el rescatista afiliado suplante las funciones del Responsable Principal
    const res = await request(app.getHttpServer())
      .post(ADOPTIONS_URL)
      .set(bearer(tokenRescatista))
      .send(
        buildValidAdoptionPayload(
          approvedShelterId,
          TEST_USERS.rescatista.supabaseUid,
        ),
      )
      .expect(403);

    expect(res.body.message).toMatch(
      /Solo el Responsable Principal del refugio tiene permisos para esta operación/i,
    );
    expect(prisma.adoptionPets).toHaveLength(0);
  });

  // ─── TC-S3-13-07: Rechazo ante Solicitud Anónima o Sin Token ───────────────
  it('TC-S3-13-07 [RECHAZO]: Petición de publicación sin autenticación JWT → 401 Unauthorized (RNF-01)', async () => {
    const approvedShelterId = await createShelterWithStatus(
      tokenOwner,
      'APROBADO',
      'Refugio Seguridad Auth',
    );

    await request(app.getHttpServer())
      .post(ADOPTIONS_URL)
      .send(buildValidAdoptionPayload(approvedShelterId))
      .expect(401);

    expect(prisma.adoptionPets).toHaveLength(0);
  });

  // ─── TC-S3-13-08: Rechazo ante Payload con Fotos Fuera del Bucket Propio ────
  it('TC-S3-13-08 [RECHAZO]: Rechazo ante photoPaths con bucket erróneo o de otro usuario → 400 Bad Request', async () => {
    const approvedShelterId = await createShelterWithStatus(
      tokenOwner,
      'APROBADO',
      'Refugio Validación Fotos',
    );

    // Intento de usar fotos que pertenecen a la carpeta de otro usuario
    const invalidPayload = buildValidAdoptionPayload(approvedShelterId, TEST_USERS.usuario.supabaseUid, {
      photoPaths: [
        `adopciones-mascotas/${TEST_USERS.administrador.supabaseUid}/${FILE_UUID_2}.jpg`,
      ],
    });

    await request(app.getHttpServer())
      .post(ADOPTIONS_URL)
      .set(bearer(tokenOwner))
      .send(invalidPayload)
      .expect(400);

    expect(prisma.adoptionPets).toHaveLength(0);
  });

  // ─── TC-S3-13-09: Éxito Control al Estar Verificado el Refugio ─────────────
  it('TC-S3-13-09 [CONTROL ÉXITO]: Refugio verificado en estado APROBADO permite la publicación atómica con su MedicalRecord 1:1 → 201 Created (RF-04, RF-06, RNF-05)', async () => {
    // 1. Refugio registrado y formalmente APROBADO por el Administrador
    const approvedShelterId = await createShelterWithStatus(
      tokenOwner,
      'APROBADO',
      'Refugio Patitas Felices de Morelia',
    );

    // 2. El Responsable Principal publica la mascota en adopción
    const payload = buildValidAdoptionPayload(approvedShelterId, TEST_USERS.usuario.supabaseUid);

    const res = await request(app.getHttpServer())
      .post(ADOPTIONS_URL)
      .set(bearer(tokenOwner))
      .send(payload)
      .expect(201);

    // 3. Verificaciones de contrato y persistencia 1:1
    expect(res.body).toMatchObject({
      shelterId: approvedShelterId,
      name: 'Canelo',
      species: 'PERRO',
      sex: 'MACHO',
      size: 'MEDIANO',
      ageCategory: 'JOVEN',
      status: 'DISPONIBLE',
      medicalRecord: {
        vaccinated: true,
        vaccinationDetails: 'Vacuna Séxtuple y Rabia aplicadas en Noviembre 2026',
        dewormed: true,
        sterilized: true,
        healthConditions: 'Excelente estado de salud, peso ideal',
      },
    });

    expect(res.body.id).toBeDefined();
    expect(res.body.medicalRecord.id).toBeDefined();
    expect(res.body.medicalRecord.petId).toBe(res.body.id);

    // Verificación directa en base de datos (mock de Prisma)
    expect(prisma.adoptionPets).toHaveLength(1);
    expect(prisma.medicalRecords).toHaveLength(1);
    expect(prisma.adoptionPets[0].status).toBe('DISPONIBLE');
    expect(prisma.medicalRecords[0].petId).toBe(prisma.adoptionPets[0].id);
  });
});

