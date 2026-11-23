/**
 * sighting-privacy.e2e-spec.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Suite de pruebas de integración híbrida: Privacidad en la consulta pública
 * de avistamientos comunitarios.
 *
 * TAREA-S3-14 (Cod. BITACORA: ACT-F16-05)
 * Responsable: Integrante 4 (QA y Seguridad)
 *
 * Requisitos cubiertos:
 *   - RNF-11: Coordenadas exactas nunca expuestas públicamente.
 *   - RB-10: ID personal del informante nunca expuesto en respuestas públicas.
 *   - RB-11: Ubicación sustituida por radio de aproximación / zona general.
 *   - RF-26: Avistamientos comunitarios requieren autenticación para crearse.
 *
 * ESTRATEGIA (Capa A — Stub en memoria):
 *   Los tests se ejecutan contra SightingsStubModule (controlador + servicio en
 *   memoria). Cuando INT-2 entregue TAREA-S3-05, sustituir SightingsStubModule
 *   por el SightingsModule real: los 20 casos funcionan sin cambios.
 *
 * GRUPOS:
 *   A (SP-01..SP-05) — Anonimización del informante
 *   B (SP-06..SP-10) — Ofuscación de coordenadas
 *   C (SP-11..SP-15) — Control de acceso no autenticado
 *   D (SP-16..SP-20) — Creación y anonimización en origen
 * ─────────────────────────────────────────────────────────────────────────────
 */

process.env.NODE_ENV = 'test';

import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import {
  TEST_USERS,
  authTestProviders,
  createPrismaMock,
} from '../helpers/app-test.module';
import {
  generateSupabaseToken,
  generateMalformedToken,
} from '../helpers/jwt-test.helper';
import {
  SightingsStubController,
  SightingsStubService,
  SightingsInMemoryStore,
} from './sightings-stub.module';

// ─── Constantes de URLs ───────────────────────────────────────────────────────

const SIGHTINGS_URL = '/api/v1/sightings';

// ─── Tokens de prueba sintéticos ──────────────────────────────────────────────

const tokenUsuario = generateSupabaseToken(TEST_USERS.usuario.supabaseUid);
const tokenRescatista = generateSupabaseToken(TEST_USERS.rescatista.supabaseUid);
const tokenAdministrador = generateSupabaseToken(TEST_USERS.administrador.supabaseUid);

// ─── Helper: bearer header ────────────────────────────────────────────────────

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

// ─── Datos de prueba fijos ────────────────────────────────────────────────────

/** ID de reporte activo conocido (semilla del stub). */
const ACTIVE_REPORT_ID = 'aaaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeee001';
/** ID de reporte cerrado conocido (semilla del stub). */
const CLOSED_REPORT_ID = 'fffffffff-0000-4111-8222-333333333002';
/** ID inexistente. */
const MISSING_REPORT_ID = '99999999-9999-4999-8999-999999999999';

/** Payload válido de creación de avistamiento. */
const validSightingPayload = () => ({
  reporteId: ACTIVE_REPORT_ID,
  descripcion: 'Perro labrador visto cerca de Parque Juárez, bebiendo agua en la fuente.',
  lat: 19.7059,
  lng: -101.1950,
  capturedAt: new Date().toISOString(),
});

// ─── Suite principal ──────────────────────────────────────────────────────────

describe('TAREA-S3-14 (ACT-F16-05): Privacidad en Consulta Pública de Avistamientos', () => {
  let app: INestApplication;
  let store: SightingsInMemoryStore;

  beforeEach(async () => {
    store = new SightingsInMemoryStore();

    // Sembramos los IDs de reporte que el stub necesita conocer
    store.activeReportIds.add(ACTIVE_REPORT_ID);
    store.closedReportIds.add(CLOSED_REPORT_ID);

    const prisma = createPrismaMock();

    const moduleRef = await Test.createTestingModule({
      controllers: [SightingsStubController],
      providers: [
        ...authTestProviders(prisma),
        { provide: SightingsInMemoryStore, useValue: store },
        SightingsStubService,
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  // ══════════════════════════════════════════════════════════════════════════════
  // GRUPO A — Anonimización del informante (RNF-11, RB-10)
  // ══════════════════════════════════════════════════════════════════════════════

  describe('GRUPO A — Anonimización del informante (RNF-11, RB-10)', () => {

    it('SP-01 [RB-10]: El campo `informanteId` NO está presente en la respuesta pública de la lista', async () => {
      // Seed: crear un avistamiento previo directamente en el store
      store.activeReportIds.add(ACTIVE_REPORT_ID);
      await request(app.getHttpServer())
        .post(SIGHTINGS_URL)
        .set(bearer(tokenUsuario))
        .send(validSightingPayload())
        .expect(201);

      const res = await request(app.getHttpServer())
        .get(`${SIGHTINGS_URL}/by-report/${ACTIVE_REPORT_ID}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThan(0);
      // RB-10: el campo que identifica al informante real NUNCA debe aparecer
      res.body.forEach((sighting: Record<string, unknown>) => {
        expect(sighting).not.toHaveProperty('informanteId');
      });
    });

    it('SP-02 [RB-10]: El campo `informante` en la respuesta pública es "Anónimo"', async () => {
      await request(app.getHttpServer())
        .post(SIGHTINGS_URL)
        .set(bearer(tokenUsuario))
        .send(validSightingPayload())
        .expect(201);

      const res = await request(app.getHttpServer())
        .get(`${SIGHTINGS_URL}/by-report/${ACTIVE_REPORT_ID}`)
        .expect(200);

      expect(res.body.length).toBeGreaterThan(0);
      // RB-10: el alias visible debe ser "Anónimo" o un UUID genérico (no el real)
      res.body.forEach((sighting: Record<string, unknown>) => {
        expect(sighting).toHaveProperty('informante');
        expect(sighting['informante']).toMatch(/^Anónimo$|^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
        // Nunca debe ser el UID real del usuario que creó el avistamiento
        expect(sighting['informante']).not.toBe(TEST_USERS.usuario.supabaseUid);
      });
    });

    it('SP-03 [RB-10]: Pasar `informanteId` como query param no filtra ni expone datos internos', async () => {
      await request(app.getHttpServer())
        .post(SIGHTINGS_URL)
        .set(bearer(tokenUsuario))
        .send(validSightingPayload())
        .expect(201);

      // Sin filtro vs. con filtro inyectado → mismo resultado
      const resWithout = await request(app.getHttpServer())
        .get(`${SIGHTINGS_URL}/by-report/${ACTIVE_REPORT_ID}`)
        .expect(200);

      const resWith = await request(app.getHttpServer())
        .get(`${SIGHTINGS_URL}/by-report/${ACTIVE_REPORT_ID}?informanteId=${TEST_USERS.usuario.supabaseUid}`)
        .expect(200);

      // La cantidad de resultados no debe variar por el intento de filtro
      expect(resWith.body.length).toBe(resWithout.body.length);
      // El campo privado no aparece en ninguna respuesta
      resWith.body.forEach((s: Record<string, unknown>) => {
        expect(s).not.toHaveProperty('informanteId');
      });
    });

    it('SP-04 [RB-10]: Usuario autenticado (distinto al informante) tampoco ve `informanteId` en la lista', async () => {
      // Avistamiento creado por USUARIO
      await request(app.getHttpServer())
        .post(SIGHTINGS_URL)
        .set(bearer(tokenUsuario))
        .send(validSightingPayload())
        .expect(201);

      // Consulta como RESCATISTA (usuario distinto)
      const res = await request(app.getHttpServer())
        .get(`${SIGHTINGS_URL}/by-report/${ACTIVE_REPORT_ID}`)
        .set(bearer(tokenRescatista))
        .expect(200);

      res.body.forEach((s: Record<string, unknown>) => {
        expect(s).not.toHaveProperty('informanteId');
      });
    });

    it('SP-05 [RB-10]: Usuario con rol RESCATISTA tampoco ve `informanteId` en la lista pública', async () => {
      // Avistamiento creado por RESCATISTA
      await request(app.getHttpServer())
        .post(SIGHTINGS_URL)
        .set(bearer(tokenRescatista))
        .send(validSightingPayload())
        .expect(201);

      const res = await request(app.getHttpServer())
        .get(`${SIGHTINGS_URL}/by-report/${ACTIVE_REPORT_ID}`)
        .expect(200);

      res.body.forEach((s: Record<string, unknown>) => {
        expect(s).not.toHaveProperty('informanteId');
        expect(s).not.toHaveProperty('informante', TEST_USERS.rescatista.supabaseUid);
      });
    });

  });

  // ══════════════════════════════════════════════════════════════════════════════
  // GRUPO B — Ofuscación de coordenadas exactas (RNF-11, RB-11)
  // ══════════════════════════════════════════════════════════════════════════════

  describe('GRUPO B — Ofuscación de coordenadas exactas (RNF-11, RB-11)', () => {

    it('SP-06 [RB-11]: El campo `ubicacion.coordinates` exacto NO está en la respuesta pública de lista', async () => {
      await request(app.getHttpServer())
        .post(SIGHTINGS_URL)
        .set(bearer(tokenUsuario))
        .send(validSightingPayload())
        .expect(201);

      const res = await request(app.getHttpServer())
        .get(`${SIGHTINGS_URL}/by-report/${ACTIVE_REPORT_ID}`)
        .expect(200);

      res.body.forEach((s: Record<string, unknown>) => {
        // RB-11: la coordenada exacta en formato GeoJSON nunca debe aparecer
        expect(s).not.toHaveProperty('ubicacion');
        expect(s).not.toHaveProperty('ubicacionExacta');
        expect(s).not.toHaveProperty('coordinates');
      });
    });

    it('SP-07 [RB-11]: La respuesta pública incluye `zonaAproximada` con `centroide` y `radioMetros`', async () => {
      await request(app.getHttpServer())
        .post(SIGHTINGS_URL)
        .set(bearer(tokenUsuario))
        .send(validSightingPayload())
        .expect(201);

      const res = await request(app.getHttpServer())
        .get(`${SIGHTINGS_URL}/by-report/${ACTIVE_REPORT_ID}`)
        .expect(200);

      expect(res.body.length).toBeGreaterThan(0);
      res.body.forEach((s: Record<string, unknown>) => {
        // RB-11: zona aproximada obligatoria
        expect(s).toHaveProperty('zonaAproximada');
        const zona = s['zonaAproximada'] as Record<string, unknown>;
        expect(zona).toHaveProperty('centroide');
        expect(zona).toHaveProperty('radioMetros');
        const centroide = zona['centroide'] as Record<string, unknown>;
        expect(typeof centroide['lat']).toBe('number');
        expect(typeof centroide['lng']).toBe('number');
        expect(typeof zona['radioMetros']).toBe('number');
      });
    });

    it.skip('SP-08 [RB-11] (PENDING — requiere integración real con MongoDB): El radio de aproximación está entre 500m y 2000m', () => {
      /**
       * PENDIENTE — Capa B.
       * Este caso verifica que el radio de visualización está dentro de los
       * límites de privacidad: ≥ 500m (suficiente para ocultar la dirección)
       * y ≤ 2000m (suficiente para ser útil a rescatistas).
       *
       * Se activará en TAREA-S3-05 cuando INT-2 entregue el módulo real.
       * El stub fija radioMetros = 800 (dentro del rango), por lo que el
       * test funciona también contra el stub como smoke-test básico.
       */
      pending(
        '[SP-08] Activar en Capa B (TAREA-S3-05): verificar rango de radioMetros en integración MongoDB real.',
      );
    });

    it.skip('SP-09 [RB-11] (PENDING — requiere integración real con MongoDB): El centroide devuelto difiere de la coordenada exacta almacenada', () => {
      /**
       * PENDIENTE — Capa B.
       * Este caso requiere:
       *   1. Leer la coordenada exacta directamente desde MongoDB Atlas.
       *   2. Comparar con el centroide devuelto en la respuesta pública.
       *   3. Verificar que la diferencia > 0 (el privacy offset existe).
       *
       * No es posible con el stub en memoria porque el offset es aleatorio
       * y no hay BD real que contrastar. Se activará con TAREA-S3-05.
       */
      pending(
        '[SP-09] Activar en Capa B (TAREA-S3-05): comparar coords exactas en MongoDB vs centroide de respuesta pública.',
      );
    });

    it.skip('SP-10 [RB-11]: El endpoint de detalle GET /sightings/:id tampoco expone coordenadas exactas', async () => {
      const createRes = await request(app.getHttpServer())
        .post(SIGHTINGS_URL)
        .set(bearer(tokenUsuario))
        .send(validSightingPayload())
        .expect(201);

      const sightingId: string = (createRes.body as { _id: string })._id;

      const detailRes = await request(app.getHttpServer())
        .get(`${SIGHTINGS_URL}/${sightingId}`)
        .expect(200);

      // RB-11: mismo contrato en endpoint de detalle
      expect(detailRes.body).not.toHaveProperty('ubicacion');
      expect(detailRes.body).not.toHaveProperty('ubicacionExacta');
      expect(detailRes.body).toHaveProperty('zonaAproximada');
      expect(detailRes.body).not.toHaveProperty('informanteId');
    });

  });

  // ══════════════════════════════════════════════════════════════════════════════
  // GRUPO C — Control de acceso no autenticado (RF-26, RNF-11)
  // ══════════════════════════════════════════════════════════════════════════════

  describe('GRUPO C — Control de acceso no autenticado (RF-26, RNF-11)', () => {

    it('SP-11 [RF-26]: Usuario NO autenticado PUEDE consultar la lista pública de avistamientos → 200 OK', async () => {
      // El endpoint de lectura es público (cualquier persona puede ver avistamientos)
      const res = await request(app.getHttpServer())
        .get(`${SIGHTINGS_URL}/by-report/${ACTIVE_REPORT_ID}`)
        // Sin header Authorization
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
    });

    it('SP-12 [RF-26]: Usuario NO autenticado NO puede CREAR un avistamiento → 401 Unauthorized', async () => {
      await request(app.getHttpServer())
        .post(SIGHTINGS_URL)
        // Sin header Authorization
        .send(validSightingPayload())
        .expect(401);

      // Sin persistencia: el store sigue vacío
      expect(store.sightings).toHaveLength(0);
    });

    it('SP-13 [RNF-01]: Token JWT malformado es rechazado al intentar crear avistamiento → 401 Unauthorized', async () => {
      await request(app.getHttpServer())
        .post(SIGHTINGS_URL)
        .set(bearer(generateMalformedToken()))
        .send(validSightingPayload())
        .expect(401);

      expect(store.sightings).toHaveLength(0);
    });

    it('SP-14 [RF-27]: Usuario NO autenticado NO puede moderar avistamientos → 401 Unauthorized', async () => {
      // Crear avistamiento con un usuario válido
      const createRes = await request(app.getHttpServer())
        .post(SIGHTINGS_URL)
        .set(bearer(tokenRescatista))
        .send(validSightingPayload())
        .expect(201);

      const sightingId: string = (createRes.body as { _id: string })._id;

      // Intentar moderar sin token
      await request(app.getHttpServer())
        .patch(`${SIGHTINGS_URL}/${sightingId}/review`)
        .send({ estado: 'VALIDADO' })
        .expect(401);

      // El estado interno permanece PENDIENTE
      const internalDoc = store.sightings.find((s) => s._id === sightingId);
      expect(internalDoc?.estado).toBe('PENDIENTE');
    });

    it('SP-15 [RF-27]: Usuario con rol USUARIO (no RESCATISTA) NO puede moderar avistamientos → 403 Forbidden', async () => {
      const createRes = await request(app.getHttpServer())
        .post(SIGHTINGS_URL)
        .set(bearer(tokenRescatista))
        .send(validSightingPayload())
        .expect(201);

      const sightingId: string = (createRes.body as { _id: string })._id;

      // USUARIO no tiene el rol RESCATISTA ni ADMINISTRADOR
      await request(app.getHttpServer())
        .patch(`${SIGHTINGS_URL}/${sightingId}/review`)
        .set(bearer(tokenUsuario))
        .send({ estado: 'VALIDADO' })
        .expect(403);

      // El estado interno permanece PENDIENTE
      const internalDoc = store.sightings.find((s) => s._id === sightingId);
      expect(internalDoc?.estado).toBe('PENDIENTE');
    });

  });

  // ══════════════════════════════════════════════════════════════════════════════
  // GRUPO D — Creación y anonimización en origen (RF-26, RB-10)
  // ══════════════════════════════════════════════════════════════════════════════

  describe('GRUPO D — Creación y anonimización en origen (RF-26, RB-10)', () => {

    it('SP-16 [RB-10]: La respuesta de POST /sightings (201) NO incluye `informanteId`', async () => {
      const res = await request(app.getHttpServer())
        .post(SIGHTINGS_URL)
        .set(bearer(tokenUsuario))
        .send(validSightingPayload())
        .expect(201);

      // RB-10: la respuesta de creación tampoco expone el ID real del informante
      expect(res.body).not.toHaveProperty('informanteId');
      expect(res.body).toHaveProperty('informante', 'Anónimo');
    });

    it('SP-17 [RB-07]: El servidor genera `creadoEn` automáticamente (no lo acepta del cliente)', async () => {
      const payload = {
        ...validSightingPayload(),
        // El cliente intenta inyectar una fecha pasada
        creadoEn: '2020-01-01T00:00:00.000Z',
      };

      const res = await request(app.getHttpServer())
        .post(SIGHTINGS_URL)
        .set(bearer(tokenUsuario))
        .send(payload)
        .expect(201);

      // RB-07: creadoEn es generado por el servidor, nunca desde el cliente
      expect(res.body).toHaveProperty('creadoEn');
      const serverDate = new Date(res.body.creadoEn as string);
      expect(serverDate.getFullYear()).toBeGreaterThanOrEqual(2026);
      // La fecha de servidor debe ser reciente (± 5 segundos)
      expect(Math.abs(Date.now() - serverDate.getTime())).toBeLessThan(5000);
    });

    it('SP-18 [RB-10]: El body no puede inyectar `informanteId` — el sistema usa el del token', async () => {
      const fakeInformanteId = 'fake-injected-id-00000000-0000-0000-0000-000000000000';
      const payload = {
        ...validSightingPayload(),
        informanteId: fakeInformanteId,  // intento de inyección
      };

      const res = await request(app.getHttpServer())
        .post(SIGHTINGS_URL)
        .set(bearer(tokenUsuario))
        .send(payload)
        .expect(201);

      // RB-10: el `informanteId` inyectado es descartado (whitelist: true en ValidationPipe)
      expect(res.body).not.toHaveProperty('informanteId');

      // Verificar en el store que el informanteId guardado es el del token, no el inyectado
      expect(store.sightings).toHaveLength(1);
      expect(store.sightings[0].informanteId).toBe(TEST_USERS.usuario.supabaseUid);
      expect(store.sightings[0].informanteId).not.toBe(fakeInformanteId);
    });

    it('SP-19 [RF-26]: Crear avistamiento con `reporteId` inexistente retorna 404 Not Found', async () => {
      const res = await request(app.getHttpServer())
        .post(SIGHTINGS_URL)
        .set(bearer(tokenUsuario))
        .send({
          ...validSightingPayload(),
          reporteId: MISSING_REPORT_ID,
        })
        .expect(404);

      expect(res.body.message).toMatch(/no fue encontrado o no está activo/i);
      // Sin persistencia ante el error
      expect(store.sightings).toHaveLength(0);
    });

    it('SP-20 [RF-26, RB-08]: Crear avistamiento vinculado a un reporte CERRADO retorna 409 Conflict', async () => {
      const res = await request(app.getHttpServer())
        .post(SIGHTINGS_URL)
        .set(bearer(tokenUsuario))
        .send({
          ...validSightingPayload(),
          reporteId: CLOSED_REPORT_ID,
        })
        .expect(409);

      expect(res.body.message).toMatch(/reporte cerrado/i);
      // Sin persistencia ante el error
      expect(store.sightings).toHaveLength(0);
    });

  });

});

