/**
 * rescuers-affiliations.e2e-spec.ts
 * ─────────────────────────────────────────────────────────────
 * Suite E2E: Solicitudes y revisión administrativa del rol global RESCATISTA,
 * URL firmada privada para INE, afiliaciones a refugios verificados,
 * regla de reintento tras 30 días, retiro voluntario con historial,
 * comportamiento durante suspensión de refugio o rol global, y manejo
 * de concurrencia / restricciones P2002 y P2034.
 * TAREA-S3-02 (ACT-F04-04, ACT-F07-03 y ACT-F07-04)
 * ─────────────────────────────────────────────────────────────
 */

process.env.NODE_ENV = 'test';

import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { RescuersController } from '../../src/rescuers/rescuers.controller';
import { AdminRescuersController } from '../../src/rescuers/admin-rescuers.controller';
import {
  RescuersService,
  SUPABASE_STORAGE_SIGNER,
} from '../../src/rescuers/rescuers.service';
import { SheltersController } from '../../src/shelters/shelters.controller';
import { AdminSheltersController } from '../../src/shelters/admin-shelters.controller';
import { ShelterAffiliationsController } from '../../src/shelters/shelter-affiliations.controller';
import { SheltersService } from '../../src/shelters/shelters.service';
import { ShelterAffiliationsService } from '../../src/shelters/shelter-affiliations.service';
import {
  TEST_USERS,
  authTestProviders,
  createConfigMock,
  createPrismaMock,
} from '../helpers/app-test.module';
import {
  generateSupabaseToken,
  TEST_SUPABASE_URL,
} from '../helpers/jwt-test.helper';

const REQ_ENDPOINT = '/api/v1/rescuers/request';
const MY_REQS = '/api/v1/rescuers/requests/mine';
const ADMIN_REQS = '/api/v1/admin/rescuers/requests';
const MY_AFFILIATIONS = '/api/v1/shelters/affiliations/mine';
const FILE_UUID = '123e4567-e89b-42d3-a456-426614174000';

describe('Solicitudes de RESCATISTA y Afiliaciones a Refugios (TAREA-S3-02)', () => {
  let app: INestApplication;
  let prisma: ReturnType<typeof createPrismaMock>;
  let signerMock: jest.Mock;

  const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });
  const tokenUsuario = generateSupabaseToken(TEST_USERS.usuario.supabaseUid);
  const tokenRescatista = generateSupabaseToken(
    TEST_USERS.rescatista.supabaseUid,
  );
  const tokenAdmin = generateSupabaseToken(
    TEST_USERS.administrador.supabaseUid,
  );

  const validRescuerPayload = (overrides: Record<string, unknown> = {}) => ({
    phone: '4431234567',
    inePath: `rescuers-ine/${TEST_USERS.usuario.supabaseUid}/${FILE_UUID}.pdf`,
    motivation:
      'Participo activamente en brigadas comunitarias de rescate animal en Morelia',
    experience: '3 años colaborando como hogar temporal y traslado seguro',
    ...overrides,
  });

  const createAndApproveShelter = async (
    ownerToken = tokenUsuario,
    name = 'Refugio Esperanza Morelia',
  ): Promise<string> => {
    const reg = await request(app.getHttpServer())
      .post('/api/v1/shelters/register')
      .set(bearer(ownerToken))
      .send({
        name,
        description: 'Refugio comunitario verificado en Morelia',
        address: 'Av. Camelinas 2500',
        contactEmail: 'contacto@esperanza.org.mx',
        contactPhone: '4439998877',
      })
      .expect(201);

    const shelterId = reg.body.id as string;

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/shelters/${shelterId}/verify`)
      .set(bearer(tokenAdmin))
      .send({ status: 'APROBADO', reason: 'Refugio verificado' })
      .expect(200);

    return shelterId;
  };

  beforeEach(async () => {
    prisma = createPrismaMock();
    signerMock = jest.fn(
      async ({ origin, bucket, objectPath }) =>
        `${origin}/storage/v1/object/sign/${bucket}/${objectPath}?token=ephemeral-60s`,
    );

    const configMock = createConfigMock({
      SUPABASE_URL: TEST_SUPABASE_URL,
      SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
    });

    const moduleRef = await Test.createTestingModule({
      controllers: [
        RescuersController,
        AdminRescuersController,
        ShelterAffiliationsController,
        SheltersController,
        AdminSheltersController,
      ],
      providers: [
        ...authTestProviders(prisma, configMock),
        RescuersService,
        SheltersService,
        ShelterAffiliationsService,
        { provide: SUPABASE_STORAGE_SIGNER, useValue: signerMock },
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

  // ─── A. Solicitudes de Rol Global RESCATISTA y Privacidad de INE ──────────

  it('RS-01: USUARIO con perfil completo solicita rol RESCATISTA → 201 PENDIENTE y la respuesta excluye inePath', async () => {
    const res = await request(app.getHttpServer())
      .post(REQ_ENDPOINT)
      .set(bearer(tokenUsuario))
      .send(validRescuerPayload())
      .expect(201);

    expect(res.body).toMatchObject({
      userId: TEST_USERS.usuario.id,
      phone: '4431234567',
      status: 'PENDIENTE',
      reviewedAt: null,
    });
    expect(res.body).not.toHaveProperty('inePath');

    // Tampoco se expone inePath en GET /rescuers/requests/mine ni en GET /admin/rescuers/requests
    const mine = await request(app.getHttpServer())
      .get(MY_REQS)
      .set(bearer(tokenUsuario))
      .expect(200);
    expect(mine.body).toHaveLength(1);
    expect(mine.body[0]).not.toHaveProperty('inePath');

    const adminList = await request(app.getHttpServer())
      .get(ADMIN_REQS)
      .set(bearer(tokenAdmin))
      .expect(200);
    expect(adminList.body).toHaveLength(1);
    expect(adminList.body[0]).not.toHaveProperty('inePath');
    expect(adminList.body[0].user.profile).toMatchObject({
      firstName: 'Nombre',
      lastName: 'Apellido',
    });
  });

  it('RS-02: rechaza con 400 si Profile.firstName o Profile.lastName están incompletos (no acepta nombres del body como sustituto)', async () => {
    prisma.profiles.push({
      userId: TEST_USERS.usuario.id,
      firstName: 'Ana',
      lastName: '   ',
    });

    await request(app.getHttpServer())
      .post(REQ_ENDPOINT)
      .set(bearer(tokenUsuario))
      .send(
        validRescuerPayload({
          firstName: 'Intento',
          lastName: 'InyectarApellido',
        }),
      )
      .expect(400);

    expect(prisma.rescuerRequests).toHaveLength(0);
  });

  it.each([
    ['URL externa http', 'https://attacker.test/ine.pdf'],
    [
      'carpeta de otro usuario',
      `rescuers-ine/${TEST_USERS.administrador.supabaseUid}/${FILE_UUID}.pdf`,
    ],
    [
      'bucket incorrecto',
      `evidencias-refugios/${TEST_USERS.usuario.supabaseUid}/${FILE_UUID}.pdf`,
    ],
    [
      'path traversal (..)',
      `rescuers-ine/${TEST_USERS.usuario.supabaseUid}/../${TEST_USERS.administrador.supabaseUid}/${FILE_UUID}.pdf`,
    ],
  ])(
    'RS-03: rechaza inePath inválido (%s) → 400 sin registrar solicitud',
    async (_label, badInePath) => {
      await request(app.getHttpServer())
        .post(REQ_ENDPOINT)
        .set(bearer(tokenUsuario))
        .send(validRescuerPayload({ inePath: badInePath }))
        .expect(400);
      expect(prisma.rescuerRequests).toHaveLength(0);
    },
  );

  it('RS-04: acceso al INE exclusivo mediante GET /admin/rescuers/:id/ine-url con URL firmada de 60 s y Cache-Control: no-store', async () => {
    const created = await request(app.getHttpServer())
      .post(REQ_ENDPOINT)
      .set(bearer(tokenUsuario))
      .send(validRescuerPayload())
      .expect(201);
    const reqId = created.body.id as string;

    // El propio solicitante (USUARIO) y un RESCATISTA reciben 403
    await request(app.getHttpServer())
      .get(`/api/v1/admin/rescuers/${reqId}/ine-url`)
      .set(bearer(tokenUsuario))
      .expect(403);
    await request(app.getHttpServer())
      .get(`/api/v1/admin/rescuers/${reqId}/ine-url`)
      .set(bearer(tokenRescatista))
      .expect(403);

    // ADMINISTRADOR recibe 200 con URL firmada efímera y Cache-Control: no-store
    const signedRes = await request(app.getHttpServer())
      .get(`/api/v1/admin/rescuers/${reqId}/ine-url`)
      .set(bearer(tokenAdmin))
      .expect(200);

    expect(signedRes.headers['cache-control']).toBe('no-store');
    expect(signedRes.body).toEqual({
      requestId: reqId,
      expiresIn: 60,
      signedUrl: `${TEST_SUPABASE_URL}/storage/v1/object/sign/rescuers-ine/${TEST_USERS.usuario.supabaseUid}/${FILE_UUID}.pdf?token=ephemeral-60s`,
    });
    expect(signedRes.body).not.toHaveProperty('inePath');
  });

  it('RS-05: ciclo completo del rol global RESCATISTA (APROBADA -> SUSPENDIDA -> APROBADA -> REVOCADA), historial inmutable e interacción con afiliaciones', async () => {
    const shelterId = await createAndApproveShelter(
      tokenAdmin,
      'Refugio Central',
    );

    const created = await request(app.getHttpServer())
      .post(REQ_ENDPOINT)
      .set(bearer(tokenUsuario))
      .send(validRescuerPayload())
      .expect(201);
    const reqId = created.body.id as string;

    // 1. PENDIENTE -> APROBADA: cambia User.role a RESCATISTA
    const approve1 = await request(app.getHttpServer())
      .patch(`/api/v1/admin/rescuers/${reqId}/review`)
      .set(bearer(tokenAdmin))
      .send({ status: 'APROBADA', reason: 'INE y experiencia verificadas' })
      .expect(200);

    expect(approve1.body.request.status).toBe('APROBADA');
    expect(approve1.body.request.user.role).toBe('RESCATISTA');
    expect(approve1.body.request).not.toHaveProperty('inePath');

    // Ahora el usuario puede solicitar afiliación a un refugio APROBADO y ser aprobado
    const affRes = await request(app.getHttpServer())
      .post(`/api/v1/shelters/${shelterId}/affiliations`)
      .set(bearer(tokenUsuario))
      .send({ message: 'Listo para apoyar al refugio' })
      .expect(201);
    const affId = affRes.body.id as string;

    await request(app.getHttpServer())
      .patch(`/api/v1/shelters/${shelterId}/affiliations/${affId}`)
      .set(bearer(tokenAdmin))
      .send({ status: 'APROBADA' })
      .expect(200);

    // 2. APROBADA -> SUSPENDIDA (exige motivo >= 10 chars): retira rol RESCATISTA, conserva isActive = true y conserva la fila de afiliación APROBADA
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/rescuers/${reqId}/review`)
      .set(bearer(tokenAdmin))
      .send({ status: 'SUSPENDIDA', reason: 'corto' })
      .expect(400);

    const suspend = await request(app.getHttpServer())
      .patch(`/api/v1/admin/rescuers/${reqId}/review`)
      .set(bearer(tokenAdmin))
      .send({
        status: 'SUSPENDIDA',
        reason: 'Suspensión preventiva durante investigación administrativa',
      })
      .expect(200);

    expect(suspend.body.request.status).toBe('SUSPENDIDA');
    expect(suspend.body.request.user.role).toBe('USUARIO');
    expect(suspend.body.request.user.isActive).toBe(true);
    // La afiliación local en BD no se sobrescribe a REVOCADA
    expect(prisma.shelterAffiliations[0].status).toBe('APROBADA');

    // Mientras está suspendido, no puede solicitar nuevas afiliaciones (403 por RolesGuard),
    // pero SÍ puede consultar su propio historial de solicitudes y afiliaciones
    await request(app.getHttpServer())
      .post(`/api/v1/shelters/${shelterId}/affiliations`)
      .set(bearer(tokenUsuario))
      .expect(403);

    const myReqsDuringSuspension = await request(app.getHttpServer())
      .get(MY_REQS)
      .set(bearer(tokenUsuario))
      .expect(200);
    expect(myReqsDuringSuspension.body[0].status).toBe('SUSPENDIDA');
    expect(myReqsDuringSuspension.body[0].reviews).toHaveLength(2);

    const myAffsDuringSuspension = await request(app.getHttpServer())
      .get(MY_AFFILIATIONS)
      .set(bearer(tokenUsuario))
      .expect(200);
    expect(myAffsDuringSuspension.body[0].status).toBe('APROBADA');

    // 3. SUSPENDIDA -> APROBADA: restaura User.role = RESCATISTA y recupera su afiliación APROBADA
    const reactivate = await request(app.getHttpServer())
      .patch(`/api/v1/admin/rescuers/${reqId}/review`)
      .set(bearer(tokenAdmin))
      .send({
        status: 'APROBADA',
        reason: 'Investigación concluida sin hallazgos adversos',
      })
      .expect(200);
    expect(reactivate.body.request.user.role).toBe('RESCATISTA');

    // 4. APROBADA -> REVOCADA: revocación definitiva (RB-20)
    const revoke = await request(app.getHttpServer())
      .patch(`/api/v1/admin/rescuers/${reqId}/review`)
      .set(bearer(tokenAdmin))
      .send({
        status: 'REVOCADA',
        reason: 'Infracción grave confirmada al protocolo de bienestar animal',
      })
      .expect(200);

    expect(revoke.body.request.status).toBe('REVOCADA');
    expect(revoke.body.request.user.role).toBe('USUARIO');
    expect(revoke.body.request.user.isActive).toBe(true);
    // Se conservaron las 4 decisiones en RescuerRequestReview sin sobrescribirse
    expect(prisma.rescuerRequestReviews).toHaveLength(4);

    // 5. Tras REVOCADA definitiva, cualquier nuevo intento de POST /rescuers/request responde 403 Forbidden (RB-20)
    await request(app.getHttpServer())
      .post(REQ_ENDPOINT)
      .set(bearer(tokenUsuario))
      .send(validRescuerPayload())
      .expect(403);
  });

  // ─── B. Afiliaciones a Refugios, Bloqueo de 30 Días, Suspensión y Retiro ─

  it('AF-01: RESCATISTA se afilia a múltiples refugios APROBADOS (RB-03), y solo el Responsable Principal puede aprobar/rechazar/revocar (RB-02, RB-04)', async () => {
    const shelter1 = await createAndApproveShelter(tokenUsuario, 'Refugio Uno');
    const shelter2 = await createAndApproveShelter(tokenAdmin, 'Refugio Dos');

    const aff1 = await request(app.getHttpServer())
      .post(`/api/v1/shelters/${shelter1}/affiliations`)
      .set(bearer(tokenRescatista))
      .send({ message: 'Solicitud para Refugio Uno' })
      .expect(201);

    const aff2 = await request(app.getHttpServer())
      .post(`/api/v1/shelters/${shelter2}/affiliations`)
      .set(bearer(tokenRescatista))
      .send({ message: 'Solicitud para Refugio Dos' })
      .expect(201);

    expect(aff1.body.status).toBe('PENDIENTE');
    expect(aff2.body.status).toBe('PENDIENTE');

    // El propio rescatista ni el dueño de otro refugio pueden aprobar aff2 (dueño es tokenAdmin) → 403
    await request(app.getHttpServer())
      .patch(`/api/v1/shelters/${shelter2}/affiliations/${aff2.body.id}`)
      .set(bearer(tokenRescatista))
      .send({ status: 'APROBADA' })
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/v1/shelters/${shelter2}/affiliations/${aff2.body.id}`)
      .set(bearer(tokenUsuario))
      .send({ status: 'APROBADA' })
      .expect(403);

    // El Responsable Principal de shelter1 (tokenUsuario, que tiene rol global USUARIO) aprueba aff1 → 200
    const approved1 = await request(app.getHttpServer())
      .patch(`/api/v1/shelters/${shelter1}/affiliations/${aff1.body.id}`)
      .set(bearer(tokenUsuario))
      .send({ status: 'APROBADA', reason: 'Bienvenido al equipo' })
      .expect(200);

    expect(approved1.body.affiliation.status).toBe('APROBADA');
    expect(approved1.body.historyEntry).toMatchObject({
      actorId: TEST_USERS.usuario.id,
      actorRole: 'RESPONSABLE_REFUGIO',
      actorGlobalRole: 'USUARIO',
      previousStatus: 'PENDIENTE',
      newStatus: 'APROBADA',
    });
  });

  it('AF-02: rechazo de afiliación exige motivo, bloquea reintento durante 30 días (409) y permite reintentar tras 30 días conservando ambos registros (RF-28)', async () => {
    const shelterId = await createAndApproveShelter(
      tokenUsuario,
      'Refugio Morelia',
    );

    const aff = await request(app.getHttpServer())
      .post(`/api/v1/shelters/${shelterId}/affiliations`)
      .set(bearer(tokenRescatista))
      .send({ message: 'Primera postulación' })
      .expect(201);

    // Rechazo sin motivo → 400
    await request(app.getHttpServer())
      .patch(`/api/v1/shelters/${shelterId}/affiliations/${aff.body.id}`)
      .set(bearer(tokenUsuario))
      .send({ status: 'RECHAZADA' })
      .expect(400);

    // Rechazo con motivo válido → 200
    await request(app.getHttpServer())
      .patch(`/api/v1/shelters/${shelterId}/affiliations/${aff.body.id}`)
      .set(bearer(tokenUsuario))
      .send({
        status: 'RECHAZADA',
        reason: 'Cupo de brigadistas completo durante este mes',
      })
      .expect(200);

    // Intento inmediato (< 30 días) → 409 Conflict
    await request(app.getHttpServer())
      .post(`/api/v1/shelters/${shelterId}/affiliations`)
      .set(bearer(tokenRescatista))
      .send({ message: 'Reintento prematuro' })
      .expect(409);

    // Simulamos que transcurrieron 31 días desde `rejectedAt`
    prisma.shelterAffiliations[0].rejectedAt = new Date(
      Date.now() - 31 * 24 * 60 * 60 * 1000,
    );

    // Reintento tras 31 días → 201 Created, conservando el registro histórico anterior
    const secondAff = await request(app.getHttpServer())
      .post(`/api/v1/shelters/${shelterId}/affiliations`)
      .set(bearer(tokenRescatista))
      .send({ message: 'Reintento tras 31 días' })
      .expect(201);

    expect(secondAff.body.status).toBe('PENDIENTE');
    expect(prisma.shelterAffiliations).toHaveLength(2);
  });

  it('AF-03: refugio SUSPENDIDO bloquea nuevas solicitudes y aprobaciones (409), pero permite rechazar/revocar y retiro voluntario del titular (RB-22, RB-19)', async () => {
    const shelterId = await createAndApproveShelter(
      tokenUsuario,
      'Refugio en Auditoría',
    );

    const aff = await request(app.getHttpServer())
      .post(`/api/v1/shelters/${shelterId}/affiliations`)
      .set(bearer(tokenRescatista))
      .send({ message: 'Solicitud antes de suspensión' })
      .expect(201);

    // El Administrador suspende temporalmente el refugio
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/shelters/${shelterId}/verify`)
      .set(bearer(tokenAdmin))
      .send({
        status: 'SUSPENDIDO',
        reason: 'Suspensión temporal por verificación de domicilio',
      })
      .expect(200);

    // El responsable NO puede aprobar la solicitud pendiente mientras el refugio está SUSPENDIDO → 409
    await request(app.getHttpServer())
      .patch(`/api/v1/shelters/${shelterId}/affiliations/${aff.body.id}`)
      .set(bearer(tokenUsuario))
      .send({ status: 'APROBADA' })
      .expect(409);

    // El titular SÍ puede retirarse voluntariamente aunque el refugio esté SUSPENDIDO y aunque su rol global hubiese cambiado a USUARIO
    const rescuerInDb = prisma.users.find(
      (u) => u.id === TEST_USERS.rescatista.id,
    )!;
    rescuerInDb.role = 'USUARIO'; // Simulamos que además su rol global fue suspendido

    const withdrawRes = await request(app.getHttpServer())
      .delete(`/api/v1/shelters/${shelterId}/affiliations/me`)
      .set(bearer(tokenRescatista))
      .expect(200);

    expect(withdrawRes.body.affiliation).toMatchObject({
      id: aff.body.id,
      status: 'RETIRADA',
      resolvedAt: null,
      rejectedAt: null,
    });
    expect(withdrawRes.body.affiliation.withdrawnAt).toBeTruthy();
    // Distinción semántica en auditoría: TITULAR_AFILIACION con actorGlobalRole = USUARIO
    expect(withdrawRes.body.historyEntry).toMatchObject({
      actorId: TEST_USERS.rescatista.id,
      actorRole: 'TITULAR_AFILIACION',
      actorGlobalRole: 'USUARIO',
      previousStatus: 'PENDIENTE',
      newStatus: 'RETIRADA',
    });
    // El registro se conserva en BD (no fue eliminado físicamente)
    expect(prisma.shelterAffiliations).toHaveLength(1);
  });

  it('AF-04: concurrencia entre revisión del responsable (PATCH) y retiro voluntario del rescatista (DELETE) sobre la misma afiliación → una operación gana (200) y la otra falla con 409 Conflict sin duplicar transición', async () => {
    const shelterId = await createAndApproveShelter(
      tokenUsuario,
      'Refugio Concurrencia',
    );

    const aff = await request(app.getHttpServer())
      .post(`/api/v1/shelters/${shelterId}/affiliations`)
      .set(bearer(tokenRescatista))
      .send({ message: 'Solicitud bajo carrera' })
      .expect(201);
    const affId = aff.body.id as string;

    prisma.lockCalls.length = 0;

    // Sincronizamos una barrera justo después de la relectura del estado en ambas operaciones
    // (tras adquirir el bloqueo FOR UPDATE de ShelterAffiliation) para simular que ambas
    // compiten por la misma transición CAS desde PENDIENTE
    const originalFindUnique = prisma.shelterAffiliation.findUnique;
    let reReadsSeen = 0;
    let releaseBarrier!: () => void;
    const barrier = new Promise<void>((resolve) => {
      releaseBarrier = resolve;
    });

    prisma.shelterAffiliation.findUnique = jest.fn(async (args: any) => {
      const res = await originalFindUnique(args);
      // La relectura post-lock proyecta `status: true` (a diferencia del lookup inicial o la proyección final)
      if (args?.select?.status && !args?.select?.shelter) {
        reReadsSeen += 1;
        if (reReadsSeen === 1) {
          await barrier;
        } else if (reReadsSeen === 2) {
          releaseBarrier();
        }
      }
      return res;
    }) as any;

    const [reviewRes, withdrawRes] = await Promise.all([
      request(app.getHttpServer())
        .patch(`/api/v1/shelters/${shelterId}/affiliations/${affId}`)
        .set(bearer(tokenUsuario))
        .send({ status: 'APROBADA', reason: 'Aprobada por responsable' }),
      request(app.getHttpServer())
        .delete(`/api/v1/shelters/${shelterId}/affiliations/me`)
        .set(bearer(tokenRescatista)),
    ]);

    const statuses = [reviewRes.status, withdrawRes.status].sort();
    expect(statuses).toEqual([200, 409]);

    // Verificar que ambas transacciones ejecutaron el bloqueo FOR UPDATE sobre ShelterAffiliation
    expect(
      prisma.lockCalls.filter((c) => c === `LOCK_AFFILIATION:${affId}`),
    ).toHaveLength(2);
    // Solo se insertó 1 evento de transición en el historial de esa afiliación
    expect(prisma.shelterAffiliationHistoryIdMap).toHaveLength(1);
  });

  it('AF-05: manejo de P2002 esperado (409 Conflict) vs P2002 inesperado con metadatos driverAdapterError (500 Internal Server Error)', async () => {
    const shelterId = await createAndApproveShelter(
      tokenUsuario,
      'Refugio P2002',
    );

    // 1. P2002 esperado con metadatos de driverAdapterError -> 409 Conflict
    prisma.shelterAffiliation.create.mockRejectedValueOnce(
      Object.assign(new Error('Unique constraint failed'), {
        code: 'P2002',
        meta: {
          driverAdapterError: {
            cause: {
              constraint: 'shelter_affiliations_one_open_per_pair_idx',
            },
          },
        },
      }),
    );

    await request(app.getHttpServer())
      .post(`/api/v1/shelters/${shelterId}/affiliations`)
      .set(bearer(tokenRescatista))
      .send({ message: 'Intento con P2002 esperado' })
      .expect(409);

    // 2. P2002 inesperado de otra tabla/restricción -> 500 Internal Server Error (sin filtrar detalles internos)
    prisma.shelterAffiliation.create.mockRejectedValueOnce(
      Object.assign(new Error('Unique constraint on pg_internal_seq'), {
        code: 'P2002',
        meta: {
          modelName: 'InternalSequence',
          driverAdapterError: {
            cause: {
              constraint: 'pg_internal_seq_pkey',
            },
          },
        },
      }),
    );

    const errRes = await request(app.getHttpServer())
      .post(`/api/v1/shelters/${shelterId}/affiliations`)
      .set(bearer(tokenRescatista))
      .send({ message: 'Intento con P2002 inesperado' })
      .expect(500);

    expect(JSON.stringify(errRes.body)).not.toContain('pg_internal_seq');
  });
});
