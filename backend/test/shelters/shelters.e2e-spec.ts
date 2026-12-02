/**
 * shelters.e2e-spec.ts
 * ─────────────────────────────────────────────────────────────
 * Suite E2E: Registro de refugios, verificación administrativa,
 * validación de rutas de evidencia en Supabase Storage, transiciones
 * de estado, comportamiento de `verifiedAt`, concurrencia y privacidad pública.
 * TAREA-S3-01 (ACT-F04-03 y ACT-F07-02)
 * ─────────────────────────────────────────────────────────────
 */

process.env.NODE_ENV = 'test';

import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { SheltersController } from '../../src/shelters/shelters.controller';
import { AdminSheltersController } from '../../src/shelters/admin-shelters.controller';
import { SheltersService } from '../../src/shelters/shelters.service';
import {
  TEST_USERS,
  authTestProviders,
  createPrismaMock,
} from '../helpers/app-test.module';
import { generateSupabaseToken } from '../helpers/jwt-test.helper';

const REGISTER = '/api/v1/shelters/register';
const MINE = '/api/v1/shelters/mine';
const ADMIN_PENDING = '/api/v1/admin/shelters/pending';
const FILE_UUID = '123e4567-e89b-42d3-a456-426614174000';
const FILE_UUID_2 = '987e6543-e21b-42d3-a456-426614174999';

describe('Refugios y Verificación Administrativa (TAREA-S3-01)', () => {
  let app: INestApplication;
  let prisma: ReturnType<typeof createPrismaMock>;

  const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });
  const tokenUsuario = generateSupabaseToken(TEST_USERS.usuario.supabaseUid);
  const tokenRescatista = generateSupabaseToken(
    TEST_USERS.rescatista.supabaseUid,
  );
  const tokenAdmin = generateSupabaseToken(
    TEST_USERS.administrador.supabaseUid,
  );

  const validPayload = (overrides: Record<string, unknown> = {}) => ({
    name: 'Refugio Huellitas Morelia',
    description: 'Asociación civil dedicada al rescate y adopción responsable',
    address: 'Calzada La Huerta 540, Morelia',
    city: 'Morelia',
    state: 'Michoacán',
    contactEmail: 'contacto@huellitas.org.mx',
    contactPhone: '4439876543',
    websiteUrl: 'https://huellitas.org.mx',
    evidencePaths: [
      `evidencias-refugios/${TEST_USERS.usuario.supabaseUid}/${FILE_UUID}.pdf`,
    ],
    ...overrides,
  });

  beforeEach(async () => {
    prisma = createPrismaMock();
    const moduleRef = await Test.createTestingModule({
      controllers: [SheltersController, AdminSheltersController],
      providers: [...authTestProviders(prisma), SheltersService],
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

  it('SH-01: POST /shelters/register sin token → 401', async () => {
    await request(app.getHttpServer())
      .post(REGISTER)
      .send(validPayload())
      .expect(401);
    expect(prisma.shelters).toHaveLength(0);
  });

  it('SH-02: USUARIO (sin rol RESCATISTA) solicita registro → 201 en estado PENDIENTE e ignora campos privilegiados', async () => {
    const res = await request(app.getHttpServer())
      .post(REGISTER)
      .set(bearer(tokenUsuario))
      .send(
        validPayload({
          status: 'APROBADO',
          ownerId: TEST_USERS.administrador.id,
          verifiedAt: '2026-11-21T00:00:00.000Z',
        }),
      )
      .expect(201);

    expect(res.body).toMatchObject({
      ownerId: TEST_USERS.usuario.id,
      name: 'Refugio Huellitas Morelia',
      status: 'PENDIENTE',
      verifiedAt: null,
      evidencePaths: [
        `evidencias-refugios/${TEST_USERS.usuario.supabaseUid}/${FILE_UUID}.pdf`,
      ],
    });
  });

  it('SH-03: un mismo usuario puede registrar múltiples refugios y consultarlos en GET /shelters/mine', async () => {
    await request(app.getHttpServer())
      .post(REGISTER)
      .set(bearer(tokenUsuario))
      .send(validPayload({ name: 'Refugio Norte' }))
      .expect(201);

    await request(app.getHttpServer())
      .post(REGISTER)
      .set(bearer(tokenUsuario))
      .send(validPayload({ name: 'Refugio Sur' }))
      .expect(201);

    const mine = await request(app.getHttpServer())
      .get(MINE)
      .set(bearer(tokenUsuario))
      .expect(200);

    expect(mine.body).toHaveLength(2);
    expect(mine.body.map((s: any) => s.name)).toEqual(
      expect.arrayContaining(['Refugio Norte', 'Refugio Sur']),
    );
  });

  it.each([
    ['URL http externa', ['https://malicioso.test/documento.pdf']],
    [
      'carpeta de otro usuario',
      [
        `evidencias-refugios/${TEST_USERS.administrador.supabaseUid}/${FILE_UUID}.pdf`,
      ],
    ],
    [
      'otro bucket',
      [`reportes-mascotas/${TEST_USERS.usuario.supabaseUid}/${FILE_UUID}.jpg`],
    ],
    [
      'path traversal',
      [
        `evidencias-refugios/${TEST_USERS.usuario.supabaseUid}/../${TEST_USERS.administrador.supabaseUid}/${FILE_UUID}.pdf`,
      ],
    ],
    [
      'rutas de evidencia duplicadas',
      [
        `evidencias-refugios/${TEST_USERS.usuario.supabaseUid}/${FILE_UUID}.pdf`,
        `evidencias-refugios/${TEST_USERS.usuario.supabaseUid}/${FILE_UUID}.pdf`,
      ],
    ],
  ])(
    'SH-04: rechaza evidencePaths inválidos (%s) → 400 sin crear refugio',
    async (_label, badPaths) => {
      await request(app.getHttpServer())
        .post(REGISTER)
        .set(bearer(tokenUsuario))
        .send(validPayload({ evidencePaths: badPaths }))
        .expect(400);
      expect(prisma.shelters).toHaveLength(0);
    },
  );

  it('SH-05: USUARIO y RESCATISTA no pueden acceder a endpoints administrativos (/admin/shelters/*) → 403', async () => {
    const created = await request(app.getHttpServer())
      .post(REGISTER)
      .set(bearer(tokenUsuario))
      .send(validPayload())
      .expect(201);

    for (const token of [tokenUsuario, tokenRescatista]) {
      await request(app.getHttpServer())
        .get(ADMIN_PENDING)
        .set(bearer(token))
        .expect(403);

      await request(app.getHttpServer())
        .patch(`/api/v1/admin/shelters/${created.body.id}/verify`)
        .set(bearer(token))
        .send({ status: 'APROBADO' })
        .expect(403);
    }
  });

  it('SH-06: validación de VerifyShelterDto.reason para APROBADO, RECHAZADO y SUSPENDIDO', async () => {
    const createShelter = async (name: string) => {
      const res = await request(app.getHttpServer())
        .post(REGISTER)
        .set(bearer(tokenUsuario))
        .send(
          validPayload({
            name,
            evidencePaths: [
              `evidencias-refugios/${TEST_USERS.usuario.supabaseUid}/${FILE_UUID}.pdf`,
              `evidencias-refugios/${TEST_USERS.usuario.supabaseUid}/${FILE_UUID_2}.jpg`,
            ],
          }),
        )
        .expect(201);
      return res.body.id as string;
    };

    const s1 = await createShelter('Refugio 1');
    const s2 = await createShelter('Refugio 2');
    const s3 = await createShelter('Refugio 3');
    const s4 = await createShelter('Refugio 4');

    // RECHAZADO / SUSPENDIDO sin motivo, con motivo vacío, corto (<10) o >1000 → 400
    for (const invalidBody of [
      { status: 'RECHAZADO' },
      { status: 'RECHAZADO', reason: null },
      { status: 'RECHAZADO', reason: '' },
      { status: 'RECHAZADO', reason: '   ' },
      { status: 'SUSPENDIDO', reason: 'corto' },
      { status: 'SUSPENDIDO', reason: 'x'.repeat(1001) },
      { status: 'APROBADO', reason: 'x'.repeat(1001) },
    ]) {
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/shelters/${s1}/verify`)
        .set(bearer(tokenAdmin))
        .send(invalidBody)
        .expect(400);
    }
    expect(prisma.shelterVerifications).toHaveLength(0);

    // APROBADO acepta reason: undefined
    const resUndefined = await request(app.getHttpServer())
      .patch(`/api/v1/admin/shelters/${s1}/verify`)
      .set(bearer(tokenAdmin))
      .send({ status: 'APROBADO' })
      .expect(200);
    expect(resUndefined.body.verification.reason).toBeNull();

    // APROBADO acepta reason: null
    const resNull = await request(app.getHttpServer())
      .patch(`/api/v1/admin/shelters/${s2}/verify`)
      .set(bearer(tokenAdmin))
      .send({ status: 'APROBADO', reason: null })
      .expect(200);
    expect(resNull.body.verification.reason).toBeNull();

    // APROBADO acepta reason: "" o solo espacios (se normaliza a null)
    const resEmpty = await request(app.getHttpServer())
      .patch(`/api/v1/admin/shelters/${s3}/verify`)
      .set(bearer(tokenAdmin))
      .send({ status: 'APROBADO', reason: '   ' })
      .expect(200);
    expect(resEmpty.body.verification.reason).toBeNull();

    // APROBADO acepta comentario corto (< 10 caracteres)
    const resShort = await request(app.getHttpServer())
      .patch(`/api/v1/admin/shelters/${s4}/verify`)
      .set(bearer(tokenAdmin))
      .send({ status: 'APROBADO', reason: 'OK' })
      .expect(200);
    expect(resShort.body.verification.reason).toBe('OK');
  });

  it('SH-07: ciclo de transiciones, preservación/actualización de verifiedAt y bloqueo de transiciones redundantes', async () => {
    const created = await request(app.getHttpServer())
      .post(REGISTER)
      .set(bearer(tokenUsuario))
      .send(validPayload())
      .expect(201);
    const shelterId = created.body.id as string;

    // 1. PENDIENTE -> APROBADO: fija verifiedAt y registra auditoría
    const approve1 = await request(app.getHttpServer())
      .patch(`/api/v1/admin/shelters/${shelterId}/verify`)
      .set(bearer(tokenAdmin))
      .send({
        status: 'APROBADO',
        reason: 'Acta constitutiva y domicilio verificados',
      })
      .expect(200);

    expect(approve1.body.shelter.status).toBe('APROBADO');
    expect(approve1.body.shelter.verifiedAt).toBeTruthy();
    const firstVerifiedAt = approve1.body.shelter.verifiedAt;
    expect(approve1.body.verification).toMatchObject({
      shelterId,
      reviewerId: TEST_USERS.administrador.id,
      previousStatus: 'PENDIENTE',
      newStatus: 'APROBADO',
    });

    // El rol global del dueño sigue siendo USUARIO (Responsable Principal es cargo local)
    const ownerInDb = prisma.users.find((u) => u.id === TEST_USERS.usuario.id);
    expect(ownerInDb?.role).toBe('USUARIO');

    // 2. Transición redundante APROBADO -> APROBADO → 409 Conflict y no duplica historial
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/shelters/${shelterId}/verify`)
      .set(bearer(tokenAdmin))
      .send({ status: 'APROBADO' })
      .expect(409);
    expect(prisma.shelterVerifications).toHaveLength(1);

    // 3. APROBADO -> SUSPENDIDO: conserva exactamente el último verifiedAt
    const suspend = await request(app.getHttpServer())
      .patch(`/api/v1/admin/shelters/${shelterId}/verify`)
      .set(bearer(tokenAdmin))
      .send({
        status: 'SUSPENDIDO',
        reason: 'Suspensión temporal por auditoría de instalaciones',
      })
      .expect(200);

    expect(suspend.body.shelter.status).toBe('SUSPENDIDO');
    expect(suspend.body.shelter.verifiedAt).toBe(firstVerifiedAt);
    expect(prisma.shelterVerifications).toHaveLength(2);

    // Forzamos una fecha anterior en memoria para comprobar que re-aprobar la actualiza
    prisma.shelters[0].verifiedAt = new Date('2026-11-01T00:00:00.000Z');

    // 4. SUSPENDIDO -> APROBADO: actualiza verifiedAt a una marca más reciente
    const approve2 = await request(app.getHttpServer())
      .patch(`/api/v1/admin/shelters/${shelterId}/verify`)
      .set(bearer(tokenAdmin))
      .send({
        status: 'APROBADO',
        reason: 'Auditoría concluida satisfactoriamente',
      })
      .expect(200);

    expect(approve2.body.shelter.status).toBe('APROBADO');
    expect(
      new Date(approve2.body.shelter.verifiedAt).getTime(),
    ).toBeGreaterThan(new Date('2026-11-01T00:00:00.000Z').getTime());
    expect(prisma.shelterVerifications).toHaveLength(3);
  });

  it('SH-08: privacidad pública — GET /shelters/:id devuelve 404 si no está APROBADO y nunca expone evidencias, historial ni datos privados del responsable', async () => {
    const created = await request(app.getHttpServer())
      .post(REGISTER)
      .set(bearer(tokenUsuario))
      .send(validPayload())
      .expect(201);
    const shelterId = created.body.id as string;

    // Mientras está PENDIENTE → 404 en endpoint público
    await request(app.getHttpServer())
      .get(`/api/v1/shelters/${shelterId}`)
      .expect(404);

    // Aprobación por ADMINISTRADOR
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/shelters/${shelterId}/verify`)
      .set(bearer(tokenAdmin))
      .send({ status: 'APROBADO', reason: 'Verificación aprobada' })
      .expect(200);

    // Consulta pública sin token → 200 con solo campos públicos
    const publicRes = await request(app.getHttpServer())
      .get(`/api/v1/shelters/${shelterId}`)
      .expect(200);

    expect(publicRes.body).toMatchObject({
      id: shelterId,
      name: 'Refugio Huellitas Morelia',
      status: 'APROBADO',
    });
    // Garantías estrictas de privacidad
    expect(publicRes.body).not.toHaveProperty('evidencePaths');
    expect(publicRes.body).not.toHaveProperty('verifications');
    expect(publicRes.body).not.toHaveProperty('ownerId');
    expect(publicRes.body).not.toHaveProperty('owner');

    // Si luego se suspende → vuelve a responder 404 en consulta pública
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/shelters/${shelterId}/verify`)
      .set(bearer(tokenAdmin))
      .send({
        status: 'SUSPENDIDO',
        reason: 'Suspensión preventiva por revisión documental',
      })
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/v1/shelters/${shelterId}`)
      .expect(404);
  });

  it('SH-09: rechaza cadenas compuestas únicamente por espacios en campos obligatorios (400) y limpia campos opcionales vacíos', async () => {
    for (const whitespaceField of [
      { name: '    ' },
      { description: '   \t  ' },
      { address: '     ' },
      { contactEmail: '    ' },
      { contactPhone: '   ' },
    ]) {
      await request(app.getHttpServer())
        .post(REGISTER)
        .set(bearer(tokenUsuario))
        .send(validPayload(whitespaceField))
        .expect(400);
    }
    expect(prisma.shelters).toHaveLength(0);

    // Campos opcionales con solo espacios no se persisten como "" sino con sus valores por defecto / null
    const res = await request(app.getHttpServer())
      .post(REGISTER)
      .set(bearer(tokenUsuario))
      .send(
        validPayload({
          city: '   ',
          state: '   ',
          websiteUrl: '   ',
        }),
      )
      .expect(201);

    expect(res.body).toMatchObject({
      city: 'Morelia',
      state: 'Michoacán',
      websiteUrl: null,
    });
  });

  it('SH-10: concurrencia — dos verificaciones simultáneas sobre el mismo refugio: una tiene éxito (200) y la otra falla con 409 Conflict sin duplicar auditoría', async () => {
    const created = await request(app.getHttpServer())
      .post(REGISTER)
      .set(bearer(tokenUsuario))
      .send(validPayload())
      .expect(201);
    const shelterId = created.body.id as string;

    // Simulamos carrera entre dos administradores que leen PENDIENTE al mismo tiempo
    const originalFindUnique = prisma.shelter.findUnique;
    let firstReadDone = false;
    let releaseReads!: () => void;
    const bothReadBarrier = new Promise<void>((resolve) => {
      releaseReads = resolve;
    });

    prisma.shelter.findUnique = jest.fn(async (args: any) => {
      const result = await originalFindUnique(args);
      if (args?.select?.verifiedAt && !args?.select?.name) {
        if (!firstReadDone) {
          firstReadDone = true;
          await bothReadBarrier;
        } else {
          releaseReads();
        }
      }
      return result;
    }) as any;

    const [res1, res2] = await Promise.all([
      request(app.getHttpServer())
        .patch(`/api/v1/admin/shelters/${shelterId}/verify`)
        .set(bearer(tokenAdmin))
        .send({ status: 'APROBADO', reason: 'Admin 1 aprueba' }),
      request(app.getHttpServer())
        .patch(`/api/v1/admin/shelters/${shelterId}/verify`)
        .set(bearer(tokenAdmin))
        .send({ status: 'APROBADO', reason: 'Admin 2 aprueba en paralelo' }),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([200, 409]);
    // Solo debe haberse registrado UNA fila de auditoría en ShelterVerification
    expect(prisma.shelterVerifications).toHaveLength(1);
  });

  it('SH-11: GET /shelters (público) lista solo refugios APROBADO y nunca expone evidencias ni dueño', async () => {
    const pendiente = await request(app.getHttpServer())
      .post(REGISTER)
      .set(bearer(tokenUsuario))
      .send(validPayload({ name: 'Refugio Pendiente' }))
      .expect(201);
    const aprobado = await request(app.getHttpServer())
      .post(REGISTER)
      .set(bearer(tokenUsuario))
      .send(validPayload({ name: 'Refugio Aprobado' }))
      .expect(201);
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/shelters/${aprobado.body.id}/verify`)
      .set(bearer(tokenAdmin))
      .send({ status: 'APROBADO' })
      .expect(200);

    const res = await request(app.getHttpServer())
      .get('/api/v1/shelters')
      .expect(200);
    const ids = res.body.map((s: { id: string }) => s.id);
    expect(ids).toContain(aprobado.body.id);
    expect(ids).not.toContain(pendiente.body.id);
    for (const shelter of res.body) {
      expect(shelter.status).toBe('APROBADO');
      expect(shelter).not.toHaveProperty('evidencePaths');
      expect(shelter).not.toHaveProperty('ownerId');
      expect(shelter).not.toHaveProperty('verifications');
    }
  });

  it('SH-12: GET /admin/shelters?status= solo para ADMINISTRADOR; filtra por estado y valida el filtro', async () => {
    const created = await request(app.getHttpServer())
      .post(REGISTER)
      .set(bearer(tokenUsuario))
      .send(validPayload({ name: 'Refugio Filtro' }))
      .expect(201);

    for (const token of [tokenUsuario, tokenRescatista]) {
      await request(app.getHttpServer())
        .get('/api/v1/admin/shelters')
        .set(bearer(token))
        .expect(403);
    }
    await request(app.getHttpServer())
      .get('/api/v1/admin/shelters')
      .expect(401);

    const pending = await request(app.getHttpServer())
      .get('/api/v1/admin/shelters?status=PENDIENTE')
      .set(bearer(tokenAdmin))
      .expect(200);
    expect(pending.body.map((s: { id: string }) => s.id)).toContain(
      created.body.id,
    );
    expect(
      pending.body.every((s: { status: string }) => s.status === 'PENDIENTE'),
    ).toBe(true);
    expect(pending.body[0]).toHaveProperty('evidencePaths');

    const approved = await request(app.getHttpServer())
      .get('/api/v1/admin/shelters?status=APROBADO')
      .set(bearer(tokenAdmin))
      .expect(200);
    expect(approved.body.map((s: { id: string }) => s.id)).not.toContain(
      created.body.id,
    );

    await request(app.getHttpServer())
      .get('/api/v1/admin/shelters?status=INVENTADO')
      .set(bearer(tokenAdmin))
      .expect(400);
  });
});
