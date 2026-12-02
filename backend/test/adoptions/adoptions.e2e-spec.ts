/**
 * adoptions.e2e-spec.ts
 * ─────────────────────────────────────────────────────────────
 * Suite E2E: Catálogo de mascotas en adopción y antecedentes médicos.
 * Verifica publicación atómica, validación de fotografías en bucket
 * `adopciones-mascotas`, separación de proyecciones médicas públicas vs. privadas,
 * filtros combinables con transformación explícita de booleanos, permisos del
 * Responsable Principal vs. rescatistas afiliados, ocultamiento público en
 * refugios suspendidos y carreras entre publicación/edición y suspensión.
 * TAREA-S3-03 (ACT-F04-05 y ACT-F12-01)
 * ─────────────────────────────────────────────────────────────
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

const ADOPTIONS = '/api/v1/adoptions';
const FILE_UUID_1 = '123e4567-e89b-42d3-a456-426614174000';
const FILE_UUID_2 = '987e6543-e21b-42d3-a456-426614174999';

describe('Catálogo de Adopciones y Antecedentes Médicos (TAREA-S3-03)', () => {
  let app: INestApplication;
  let prisma: ReturnType<typeof createPrismaMock>;

  const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });
  const tokenOwner = generateSupabaseToken(TEST_USERS.usuario.supabaseUid);
  const tokenRescatista = generateSupabaseToken(
    TEST_USERS.rescatista.supabaseUid,
  );
  const tokenAdmin = generateSupabaseToken(
    TEST_USERS.administrador.supabaseUid,
  );

  const registerShelter = async (
    ownerToken = tokenOwner,
    name = 'Refugio Patitas Morelia',
    approve = true,
  ): Promise<string> => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/shelters/register')
      .set(bearer(ownerToken))
      .send({
        name,
        description: 'Refugio dedicado a la adopción responsable en Morelia',
        address: 'Av. Acueducto 1100, Morelia',
        contactEmail: 'adopciones@patitas.org.mx',
        contactPhone: '4431112233',
      })
      .expect(201);

    const shelterId = res.body.id as string;

    if (approve) {
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/shelters/${shelterId}/verify`)
        .set(bearer(tokenAdmin))
        .send({ status: 'APROBADO', reason: 'Refugio verificado' })
        .expect(200);
    }

    return shelterId;
  };

  const validAdoptionPayload = (
    shelterId: string,
    overrides: Record<string, unknown> = {},
  ) => ({
    shelterId,
    name: 'Milo',
    species: 'PERRO',
    breed: 'Labrador Mestizo',
    sex: 'MACHO',
    size: 'MEDIANO',
    ageCategory: 'ADULTO',
    ageMonths: 24,
    description:
      'Tranquilo, sociable con otros perros y acostumbrado a paseos por la ciudad.',
    photoPaths: [
      `adopciones-mascotas/${TEST_USERS.usuario.supabaseUid}/${FILE_UUID_1}.jpg`,
    ],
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
      vaccinationDetails: 'Quíntuple canina Lote A-991 en Clínica Veterinaria',
      dewormed: true,
      dewormingDetails: 'Drontal Plus administrado el 10/11/2026',
      sterilized: true,
      healthConditions: 'Salud general excelente, sin alergias',
      specialCare: 'Cepillado semanal y paseo diario',
      internalNotes:
        'CONFIDENCIAL REFUGIO: rescatado de situación de abandono en carretera',
    },
    ...overrides,
  });

  beforeEach(async () => {
    prisma = createPrismaMock();
    const moduleRef = await Test.createTestingModule({
      controllers: [
        AdoptionsController,
        ShelterAffiliationsController,
        SheltersController,
        AdminSheltersController,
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

  it('AD-01: Responsable Principal de un refugio APROBADO publica mascota con su MedicalRecord (1:1) → 201 Created', async () => {
    const shelterId = await registerShelter(tokenOwner, 'Huellas Amigas', true);

    const res = await request(app.getHttpServer())
      .post(ADOPTIONS)
      .set(bearer(tokenOwner))
      .send(validAdoptionPayload(shelterId))
      .expect(201);

    expect(res.body).toMatchObject({
      shelterId,
      name: 'Milo',
      species: 'PERRO',
      sex: 'MACHO',
      size: 'MEDIANO',
      ageCategory: 'ADULTO',
      energyLevel: 'MEDIO',
      handlingLevel: 'FACIL',
      trainingLevel: 'BASICO',
      goodWithPeople: true,
      goodWithKids: true,
      goodWithDogs: true,
      goodWithCats: false,
      apartmentFriendly: true,
      yardRequired: false,
      status: 'DISPONIBLE',
      medicalRecord: {
        vaccinated: true,
        vaccinationDetails:
          'Quíntuple canina Lote A-991 en Clínica Veterinaria',
        dewormed: true,
        dewormingDetails: 'Drontal Plus administrado el 10/11/2026',
        sterilized: true,
        healthConditions: 'Salud general excelente, sin alergias',
        specialCare: 'Cepillado semanal y paseo diario',
        internalNotes:
          'CONFIDENCIAL REFUGIO: rescatado de situación de abandono en carretera',
      },
    });
  });

  it('AD-02: rescatista afiliado (con afiliación APROBADA) NO puede publicar, editar ni consultar inventario privado del refugio → 403 Forbidden (RB-02, RB-04)', async () => {
    const shelterId = await registerShelter(tokenOwner, 'Huellas Amigas', true);

    // Afiliamos y aprobamos a TEST_USERS.rescatista en el refugio
    const aff = await request(app.getHttpServer())
      .post(`/api/v1/shelters/${shelterId}/affiliations`)
      .set(bearer(tokenRescatista))
      .send({ message: 'Solicito afiliarme' })
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/api/v1/shelters/${shelterId}/affiliations/${aff.body.id}`)
      .set(bearer(tokenOwner))
      .send({ status: 'APROBADA' })
      .expect(200);

    // El responsable publica una mascota
    const created = await request(app.getHttpServer())
      .post(ADOPTIONS)
      .set(bearer(tokenOwner))
      .send(validAdoptionPayload(shelterId))
      .expect(201);

    // 1. El rescatista afiliado intenta publicar una mascota en ese refugio → 403
    await request(app.getHttpServer())
      .post(ADOPTIONS)
      .set(bearer(tokenRescatista))
      .send(
        validAdoptionPayload(shelterId, {
          photoPaths: [
            `adopciones-mascotas/${TEST_USERS.rescatista.supabaseUid}/${FILE_UUID_1}.jpg`,
          ],
        }),
      )
      .expect(403);

    // 2. El rescatista afiliado intenta modificar la ficha publicada → 403
    await request(app.getHttpServer())
      .patch(`${ADOPTIONS}/${created.body.id}`)
      .set(bearer(tokenRescatista))
      .send({ name: 'Nombre Alterado' })
      .expect(403);

    // 3. El rescatista afiliado intenta consultar el inventario privado con notas médicas internas → 403
    await request(app.getHttpServer())
      .get(`/api/v1/shelters/${shelterId}/adoptions`)
      .set(bearer(tokenRescatista))
      .expect(403);
  });

  it('AD-03: refugio PENDIENTE o SUSPENDIDO no puede publicar fichas de adopción → 409 Conflict (RF-04, RB-22)', async () => {
    const pendingShelterId = await registerShelter(
      tokenOwner,
      'Refugio Pendiente',
      false,
    );

    await request(app.getHttpServer())
      .post(ADOPTIONS)
      .set(bearer(tokenOwner))
      .send(validAdoptionPayload(pendingShelterId))
      .expect(409);

    expect(prisma.adoptionPets).toHaveLength(0);
  });

  it.each([
    ['sin fotos', []],
    ['URL externa http', ['https://images.unsplash.com/photo-123.jpg']],
    [
      'carpeta de otro usuario',
      [
        `adopciones-mascotas/${TEST_USERS.administrador.supabaseUid}/${FILE_UUID_1}.jpg`,
      ],
    ],
    [
      'otro bucket (reportes-mascotas)',
      [
        `reportes-mascotas/${TEST_USERS.usuario.supabaseUid}/${FILE_UUID_1}.jpg`,
      ],
    ],
    [
      'path traversal (..)',
      [
        `adopciones-mascotas/${TEST_USERS.usuario.supabaseUid}/../${TEST_USERS.administrador.supabaseUid}/${FILE_UUID_1}.jpg`,
      ],
    ],
    [
      'rutas duplicadas',
      [
        `adopciones-mascotas/${TEST_USERS.usuario.supabaseUid}/${FILE_UUID_1}.jpg`,
        `adopciones-mascotas/${TEST_USERS.usuario.supabaseUid}/${FILE_UUID_1}.jpg`,
      ],
    ],
  ])(
    'AD-04: rechaza photoPaths inválidos (%s) → 400 Bad Request',
    async (_label, badPhotos) => {
      const shelterId = await registerShelter(
        tokenOwner,
        'Huellas Amigas',
        true,
      );

      await request(app.getHttpServer())
        .post(ADOPTIONS)
        .set(bearer(tokenOwner))
        .send(validAdoptionPayload(shelterId, { photoPaths: badPhotos }))
        .expect(400);

      expect(prisma.adoptionPets).toHaveLength(0);
    },
  );

  it('AD-05: privacidad médica — GET /adoptions y GET /adoptions/:id exponen indicadores médicos públicos pero JAMÁS filtran vaccinationDetails, dewormingDetails ni internalNotes', async () => {
    const shelterId = await registerShelter(tokenOwner, 'Huellas Amigas', true);

    const created = await request(app.getHttpServer())
      .post(ADOPTIONS)
      .set(bearer(tokenOwner))
      .send(validAdoptionPayload(shelterId))
      .expect(201);
    const petId = created.body.id as string;

    // 1. Catálogo público GET /api/v1/adoptions
    const listRes = await request(app.getHttpServer())
      .get(ADOPTIONS)
      .expect(200);

    expect(listRes.body.items).toHaveLength(1);
    const publicItem = listRes.body.items[0];
    expect(publicItem.medicalRecord).toMatchObject({
      vaccinated: true,
      dewormed: true,
      sterilized: true,
      healthConditions: 'Salud general excelente, sin alergias',
      specialCare: 'Cepillado semanal y paseo diario',
    });
    expect(publicItem.medicalRecord).not.toHaveProperty('vaccinationDetails');
    expect(publicItem.medicalRecord).not.toHaveProperty('dewormingDetails');
    expect(publicItem.medicalRecord).not.toHaveProperty('internalNotes');
    expect(publicItem.shelter).not.toHaveProperty('ownerId');
    expect(publicItem.shelter).not.toHaveProperty('evidencePaths');

    // 2. Detalle público GET /api/v1/adoptions/:id
    const detailRes = await request(app.getHttpServer())
      .get(`${ADOPTIONS}/${petId}`)
      .expect(200);

    expect(detailRes.body.medicalRecord).not.toHaveProperty(
      'vaccinationDetails',
    );
    expect(detailRes.body.medicalRecord).not.toHaveProperty('dewormingDetails');
    expect(detailRes.body.medicalRecord).not.toHaveProperty('internalNotes');
  });

  it('AD-06: filtros combinables y transformación explícita de booleanos en Query Params (true vs false)', async () => {
    const shelterId = await registerShelter(tokenOwner, 'Huellas Amigas', true);

    // Mascota 1: Milo (PERRO, MEDIANO, goodWithCats: false, apartmentFriendly: true)
    await request(app.getHttpServer())
      .post(ADOPTIONS)
      .set(bearer(tokenOwner))
      .send(
        validAdoptionPayload(shelterId, {
          name: 'Milo',
          species: 'PERRO',
          goodWithCats: false,
          apartmentFriendly: true,
        }),
      )
      .expect(201);

    // Mascota 2: Oliva (GATO, PEQUENO, goodWithCats: true, apartmentFriendly: true)
    await request(app.getHttpServer())
      .post(ADOPTIONS)
      .set(bearer(tokenOwner))
      .send(
        validAdoptionPayload(shelterId, {
          name: 'Oliva',
          species: 'GATO',
          sex: 'HEMBRA',
          size: 'PEQUENO',
          energyLevel: 'BAJO',
          goodWithCats: true,
          apartmentFriendly: true,
          photoPaths: [
            `adopciones-mascotas/${TEST_USERS.usuario.supabaseUid}/${FILE_UUID_2}.jpg`,
          ],
        }),
      )
      .expect(201);

    // Filtro ?goodWithCats=false debe devolver SOLO a Milo (verifica que "false" no se evalúe como true)
    const notGoodWithCats = await request(app.getHttpServer())
      .get(`${ADOPTIONS}?goodWithCats=false`)
      .expect(200);
    expect(notGoodWithCats.body.items).toHaveLength(1);
    expect(notGoodWithCats.body.items[0].name).toBe('Milo');

    // Filtro ?goodWithCats=true&species=GATO debe devolver SOLO a Oliva
    const goodWithCats = await request(app.getHttpServer())
      .get(`${ADOPTIONS}?goodWithCats=true&species=GATO`)
      .expect(200);
    expect(goodWithCats.body.items).toHaveLength(1);
    expect(goodWithCats.body.items[0].name).toBe('Oliva');
  });

  it('AD-07: actualización PATCH /adoptions/:id actualiza mascota y MedicalRecord atómicamente; al suspender el refugio, la mascota desaparece del catálogo público pero permanece en el inventario privado (RB-22, RB-23)', async () => {
    const shelterId = await registerShelter(tokenOwner, 'Huellas Amigas', true);

    const created = await request(app.getHttpServer())
      .post(ADOPTIONS)
      .set(bearer(tokenOwner))
      .send(validAdoptionPayload(shelterId))
      .expect(201);
    const petId = created.body.id as string;

    // 1. El Responsable actualiza la ficha y su MedicalRecord
    const updated = await request(app.getHttpServer())
      .patch(`${ADOPTIONS}/${petId}`)
      .set(bearer(tokenOwner))
      .send({
        trainingLevel: 'AVANZADO',
        medicalRecord: {
          vaccinationDetails: 'Refuerzo anual aplicado el 21/11/2026',
          internalNotes: 'Nota interna actualizada por veterinario del refugio',
        },
      })
      .expect(200);

    expect(updated.body.trainingLevel).toBe('AVANZADO');
    expect(updated.body.medicalRecord.vaccinationDetails).toBe(
      'Refuerzo anual aplicado el 21/11/2026',
    );

    // 2. El Administrador suspende temporalmente el refugio
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/shelters/${shelterId}/verify`)
      .set(bearer(tokenAdmin))
      .send({
        status: 'SUSPENDIDO',
        reason: 'Suspensión preventiva para revisión administrativa',
      })
      .expect(200);

    // 3. La mascota desaparece inmediatamente del catálogo público y su detalle público da 404
    const publicCatalog = await request(app.getHttpServer())
      .get(ADOPTIONS)
      .expect(200);
    expect(publicCatalog.body.items).toHaveLength(0);

    await request(app.getHttpServer()).get(`${ADOPTIONS}/${petId}`).expect(404);

    // 4. Mientras el refugio está SUSPENDIDO, el responsable NO puede modificar la ficha (409 Conflict)
    await request(app.getHttpServer())
      .patch(`${ADOPTIONS}/${petId}`)
      .set(bearer(tokenOwner))
      .send({ description: 'Intento de edición durante suspensión' })
      .expect(409);

    // 5. Pero el Responsable y el ADMINISTRADOR SÍ conservan acceso de lectura al inventario privado (GET /shelters/:id/adoptions)
    const ownerInventory = await request(app.getHttpServer())
      .get(`/api/v1/shelters/${shelterId}/adoptions`)
      .set(bearer(tokenOwner))
      .expect(200);
    expect(ownerInventory.body).toHaveLength(1);
    expect(ownerInventory.body[0].medicalRecord.internalNotes).toBe(
      'Nota interna actualizada por veterinario del refugio',
    );

    const adminInventory = await request(app.getHttpServer())
      .get(`/api/v1/shelters/${shelterId}/adoptions`)
      .set(bearer(tokenAdmin))
      .expect(200);
    expect(adminInventory.body).toHaveLength(1);
  });

  it('AD-08: carrera entre suspensión del refugio y publicación de mascota → lockShelterRow serializa y rechaza la publicación si el refugio pasa a SUSPENDIDO', async () => {
    const shelterId = await registerShelter(
      tokenOwner,
      'Refugio Carrera',
      true,
    );
    prisma.lockCalls.length = 0;

    // Simulamos que en el instante en que `POST /adoptions` adquiere `lockShelterRow`
    // y lee el refugio, la transacción de suspensión del Administrador acaba de confirmar `status = 'SUSPENDIDO'`
    const originalFindUnique = prisma.shelter.findUnique;
    prisma.shelter.findUnique = jest.fn(async (args: any) => {
      if (args?.where?.id === shelterId) {
        const sh = prisma.shelters.find((s) => s.id === shelterId);
        if (sh) sh.status = 'SUSPENDIDO';
      }
      return originalFindUnique(args);
    }) as any;

    await request(app.getHttpServer())
      .post(ADOPTIONS)
      .set(bearer(tokenOwner))
      .send(validAdoptionPayload(shelterId))
      .expect(409);

    expect(prisma.lockCalls).toContain(`LOCK_SHELTER:${shelterId}`);
    expect(prisma.adoptionPets).toHaveLength(0);
  });

  it('AD-09: PATCH /adoptions/:id rechaza payloads sin campos válidos (400) sin abrir transacción, y crea mediante upsert el MedicalRecord si la mascota carecía de fila previa', async () => {
    const shelterId = await registerShelter(tokenOwner, 'Huellas Amigas', true);

    const created = await request(app.getHttpServer())
      .post(ADOPTIONS)
      .set(bearer(tokenOwner))
      .send(validAdoptionPayload(shelterId))
      .expect(201);
    const petId = created.body.id as string;

    prisma.lockCalls.length = 0;

    // 1. PATCH vacío o con medicalRecord vacío -> 400 Bad Request antes de abrir transacción
    await request(app.getHttpServer())
      .patch(`${ADOPTIONS}/${petId}`)
      .set(bearer(tokenOwner))
      .send({})
      .expect(400);

    await request(app.getHttpServer())
      .patch(`${ADOPTIONS}/${petId}`)
      .set(bearer(tokenOwner))
      .send({ medicalRecord: {} })
      .expect(400);

    expect(prisma.lockCalls).toHaveLength(0);

    // 2. Simulamos una mascota huérfana de fila en `medical_records` y verificamos que `upsert` la crea con valores por defecto
    prisma.medicalRecords.length = 0;

    const upserted = await request(app.getHttpServer())
      .patch(`${ADOPTIONS}/${petId}`)
      .set(bearer(tokenOwner))
      .send({
        medicalRecord: {
          sterilized: true,
          healthConditions: 'Recuperado satisfactoriamente',
        },
      })
      .expect(200);

    expect(upserted.body.medicalRecord).toMatchObject({
      petId,
      vaccinated: false,
      vaccinationDetails: null,
      dewormed: false,
      dewormingDetails: null,
      sterilized: true,
      healthConditions: 'Recuperado satisfactoriamente',
      specialCare: null,
      internalNotes: null,
    });
    expect(prisma.medicalRecords).toHaveLength(1);
  });
});
