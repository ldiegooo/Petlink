import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ABUSE_REPORT_STATUSES,
  MODERATION_EVIDENCES_BUCKET,
  MODERATION_EVIDENCE_BUCKETS,
  MODERATION_LIMITS,
  ModerationApiError,
  UNLAWFUL_REMOVAL_STATUSES,
  createModerationClient,
  extractPrivateModerationEvidencePath,
  isPrivateModerationEvidencePath,
  isSafeEvidenceReference,
  isValidModerationObjectId,
  resolveSafeEvidenceUrl,
  submitWithUploadedEvidences,
  validateAbuseReportFormInput,
  validateModerationEvidences,
  validateModerationLocation,
  type ModerationHttpClientLike,
  type ModerationHttpRequestConfig,
} from '../src/services/moderationApi.ts';

const SUPABASE_URL = 'https://petlink-project.supabase.co';
const USER_UID = '11111111-1111-4111-8111-111111111111';
const OTHER_UID = '99999999-9999-4999-8999-999999999999';
const FILE_UUID_1 = '22222222-2222-4222-8222-222222222221';
const FILE_UUID_2 = '22222222-2222-4222-8222-222222222222';
const REPORT_OBJECT_ID = '65f1a2b3c4d5e6f708192a3b';
const REMOVAL_OBJECT_ID = '65f1a2b3c4d5e6f708192a4c';

interface RecordedCall {
  method: 'GET' | 'POST' | 'PATCH';
  url: string;
  data?: unknown;
  config?: ModerationHttpRequestConfig;
}

function createMockHttp(
  responder: (call: RecordedCall) => unknown | Promise<unknown>
): { http: ModerationHttpClientLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const http: ModerationHttpClientLike = {
    async get<T>(url: string, config?: ModerationHttpRequestConfig) {
      const call: RecordedCall = { method: 'GET', url, config };
      calls.push(call);
      return { data: (await responder(call)) as T };
    },
    async post<T>(url: string, data?: unknown) {
      const call: RecordedCall = { method: 'POST', url, data };
      calls.push(call);
      return { data: (await responder(call)) as T };
    },
    async patch<T>(url: string, data?: unknown) {
      const call: RecordedCall = { method: 'PATCH', url, data };
      calls.push(call);
      return { data: (await responder(call)) as T };
    },
  };
  return { http, calls };
}

function makeAxiosError(status: number, message?: string | string[]) {
  return {
    response: {
      status,
      data:
        message !== undefined
          ? { statusCode: status, message }
          : { statusCode: status },
    },
  };
}

describe('S4-10 Moderación Administrativa y Denuncias Ciudadanas API Client', () => {
  it('1. endpoints ciudadanos de maltrato: POST /reports/abuse y GET /reports/abuse/mine', async () => {
    const validEvidencePath = `evidencias-denuncias/${USER_UID}/${FILE_UUID_1}.jpg`;
    const fakeCreated = {
      _id: REPORT_OBJECT_ID,
      usuarioId: USER_UID,
      descripcion: 'Perro amarrado sin agua ni sombra durante varios días.',
      tipoSituacion: 'Negligencia grave',
      ubicacion: {
        type: 'Point' as const,
        coordinates: [-101.1949, 19.706] as [number, number],
        referencia: 'Colonia Centro',
      },
      fechaReporte: '2026-11-30T16:00:00.000Z',
      evidencias: [validEvidencePath],
      estadoRevision: 'PENDIENTE' as const,
      creadoEn: '2026-12-01T10:00:00.000Z',
      actualizadoEn: '2026-12-01T10:00:00.000Z',
    };

    const { http, calls } = createMockHttp((call) => {
      if (call.method === 'POST') return fakeCreated;
      return { data: [fakeCreated], meta: { total: 1 } };
    });
    const client = createModerationClient(http, SUPABASE_URL);

    const created = await client.createAbuseReport(
      {
        descripcion: '  Perro amarrado sin agua ni sombra durante varios días.  ',
        tipoSituacion: '  Negligencia grave  ',
        fechaReporte: '2026-11-30T16:00:00.000Z',
        ubicacion: {
          type: 'Point',
          coordinates: [-101.1949, 19.706],
          referencia: '  Colonia Centro  ',
        },
        evidencias: [validEvidencePath],
      },
      { ownerUid: USER_UID }
    );

    assert.equal(calls[0].method, 'POST');
    assert.equal(calls[0].url, '/reports/abuse');
    assert.deepEqual(calls[0].data, {
      descripcion: 'Perro amarrado sin agua ni sombra durante varios días.',
      tipoSituacion: 'Negligencia grave',
      fechaReporte: '2026-11-30T16:00:00.000Z',
      ubicacion: {
        type: 'Point',
        coordinates: [-101.1949, 19.706],
        referencia: 'Colonia Centro',
      },
      evidencias: [validEvidencePath],
    });
    assert.equal(created._id, REPORT_OBJECT_ID);
    assert.equal(created.estadoRevision, 'PENDIENTE');

    const mine = await client.fetchMyAbuseReports();
    assert.equal(calls[1].method, 'GET');
    assert.equal(calls[1].url, '/reports/abuse/mine');
    assert.equal(mine.data.length, 1);
    assert.equal(mine.meta.total, 1);
  });

  it('2. endpoints ciudadanos confidenciales de retiro indebido: POST, GET mine y GET :id/status (RB-26)', async () => {
    const validEvidenceUrl = `${SUPABASE_URL}/storage/v1/object/authenticated/evidencias-denuncias/${USER_UID}/${FILE_UUID_2}.webp`;
    const canonicalPrivatePath = `evidencias-denuncias/${USER_UID}/${FILE_UUID_2}.webp`;
    const confidentialStatus = {
      _id: REMOVAL_OBJECT_ID,
      id: REMOVAL_OBJECT_ID,
      estadoRecepcion: 'RECIBIDA' as const,
      estadoRevision: 'EN_REVISION' as const,
      fechaEvento: '2026-11-29T18:30:00.000Z',
      creadoEn: '2026-12-01T11:00:00.000Z',
      actualizadoEn: '2026-12-01T12:00:00.000Z',
    };

    const { http, calls } = createMockHttp((call) => {
      if (call.method === 'POST') {
        return { ...confidentialStatus, estadoRevision: 'PENDIENTE' };
      }
      if (call.url === '/reports/unlawful-removal/mine') {
        return { data: [confidentialStatus], meta: { total: 1 } };
      }
      return confidentialStatus;
    });
    const client = createModerationClient(http, SUPABASE_URL);

    const created = await client.createUnlawfulRemovalReport(
      {
        personaSenalada: {
          usuarioId: `  ${OTHER_UID}  `,
          descripcion: '  Persona que retiró al perro alegando ser familiar sin acreditación.  ',
        },
        descripcion: '  Traslado ocurrido sin consentimiento del propietario.  ',
        fechaEvento: '2026-11-29T18:30:00.000Z',
        ubicacion: {
          type: 'Point',
          coordinates: [-101.18, 19.71],
          referencia: '  Parque Bosque Cuauhtémoc  ',
        },
        evidencias: [validEvidenceUrl],
      },
      { ownerUid: USER_UID }
    );

    assert.equal(calls[0].method, 'POST');
    assert.equal(calls[0].url, '/reports/unlawful-removal');
    assert.deepEqual(calls[0].data, {
      personaSenalada: {
        usuarioId: OTHER_UID,
        descripcion: 'Persona que retiró al perro alegando ser familiar sin acreditación.',
      },
      descripcion: 'Traslado ocurrido sin consentimiento del propietario.',
      fechaEvento: '2026-11-29T18:30:00.000Z',
      ubicacion: {
        type: 'Point',
        coordinates: [-101.18, 19.71],
        referencia: 'Parque Bosque Cuauhtémoc',
      },
      evidencias: [canonicalPrivatePath],
    });
    assert.equal(created.estadoRecepcion, 'RECIBIDA');

    const mine = await client.fetchMyUnlawfulRemovalReports();
    assert.equal(calls[1].method, 'GET');
    assert.equal(calls[1].url, '/reports/unlawful-removal/mine');
    assert.equal(mine.data.length, 1);

    const statusView = await client.fetchUnlawfulRemovalStatus(
      `  ${REMOVAL_OBJECT_ID}  `
    );
    assert.equal(calls[2].method, 'GET');
    assert.equal(calls[2].url, `/reports/unlawful-removal/${REMOVAL_OBJECT_ID}/status`);
    assert.equal(statusView.estadoRecepcion, 'RECIBIDA');
    assert.equal(statusView.estadoRevision, 'EN_REVISION');
    assert.equal('personaSenalada' in statusView, false);
    assert.equal('evidencias' in statusView, false);

    // ObjectId inválido bloqueado antes de red
    await assert.rejects(
      () => client.fetchUnlawfulRemovalStatus('id-invalido'),
      (err: unknown) => err instanceof ModerationApiError && err.status === 400
    );
    assert.equal(calls.length, 3);
  });

  it('3. los 4 endpoints administrativos: listado con/sin filtro ?status y dictaminación', async () => {
    const { http, calls } = createMockHttp((call) => {
      if (call.method === 'GET') {
        return { data: [], meta: { total: 0 } };
      }
      return { _id: REPORT_OBJECT_ID, estadoRevision: 'ATENDIDO' };
    });
    const client = createModerationClient(http, SUPABASE_URL);

    // Maltrato: sin filtro y con filtro
    await client.fetchAdminAbuseReports();
    await client.fetchAdminAbuseReports('EN_REVISION');
    await client.reviewAdminAbuseReport(REPORT_OBJECT_ID, {
      estadoRevision: 'ATENDIDO',
      observaciones: '   ',
    });
    await client.reviewAdminAbuseReport(REPORT_OBJECT_ID, {
      estadoRevision: 'DESCARTADO',
      observaciones: '  Evidencia no concluyente tras inspección.  ',
    });

    // Retiros indebidos: sin filtro, con filtro y revisión preliminar
    await client.fetchAdminUnlawfulRemovals();
    await client.fetchAdminUnlawfulRemovals('PENDIENTE');
    await client.reviewAdminUnlawfulRemoval(REMOVAL_OBJECT_ID, {
      estadoRevision: 'EN_REVISION',
      observaciones: '  Se solicita verificación interna de bitácora.  ',
    });

    assert.equal(calls[0].method, 'GET');
    assert.equal(calls[0].url, '/admin/abuse-reports');
    assert.equal(calls[0].config, undefined);

    assert.equal(calls[1].method, 'GET');
    assert.equal(calls[1].url, '/admin/abuse-reports');
    assert.deepEqual(calls[1].config, { params: { status: 'EN_REVISION' } });

    assert.equal(calls[2].method, 'PATCH');
    assert.equal(calls[2].url, `/admin/abuse-reports/${REPORT_OBJECT_ID}/review`);
    assert.deepEqual(calls[2].data, { estadoRevision: 'ATENDIDO' });

    assert.equal(calls[3].method, 'PATCH');
    assert.equal(calls[3].url, `/admin/abuse-reports/${REPORT_OBJECT_ID}/review`);
    assert.deepEqual(calls[3].data, {
      estadoRevision: 'DESCARTADO',
      observaciones: 'Evidencia no concluyente tras inspección.',
    });

    assert.equal(calls[4].method, 'GET');
    assert.equal(calls[4].url, '/admin/unlawful-removals');
    assert.equal(calls[4].config, undefined);

    assert.equal(calls[5].method, 'GET');
    assert.equal(calls[5].url, '/admin/unlawful-removals');
    assert.deepEqual(calls[5].config, { params: { status: 'PENDIENTE' } });

    assert.equal(calls[6].method, 'PATCH');
    assert.equal(calls[6].url, `/admin/unlawful-removals/${REMOVAL_OBJECT_ID}/review`);
    assert.deepEqual(calls[6].data, {
      estadoRevision: 'EN_REVISION',
      observaciones: 'Se solicita verificación interna de bitácora.',
    });
  });

  it('4. validación de evidencias: exige bucket privado evidencias-denuncias y rechaza URLs públicas, reportes-mascotas, externas, peligrosas, traversal, ajenas y duplicadas', () => {
    assert.equal(MODERATION_EVIDENCES_BUCKET, 'evidencias-denuncias');
    assert.deepEqual(MODERATION_EVIDENCE_BUCKETS, ['evidencias-denuncias']);
    assert.equal(MODERATION_LIMITS.minEvidences, 1);
    assert.equal(MODERATION_LIMITS.maxEvidences, 5);

    const validPaths = [
      `evidencias-denuncias/${USER_UID}/${FILE_UUID_1}.jpg`,
      `evidencias-denuncias/${USER_UID}/${FILE_UUID_2}.pdf`,
    ];
    assert.deepEqual(
      validateModerationEvidences(validPaths, SUPABASE_URL, USER_UID),
      validPaths
    );

    // 0 evidencias
    assert.throws(
      () => validateModerationEvidences([], SUPABASE_URL, USER_UID),
      (err: unknown) => err instanceof ModerationApiError && err.status === 400
    );

    // >5 evidencias
    const sixPaths = Array.from({ length: 6 }, (_, idx) => {
      const hex = String(idx + 1).padStart(12, '0');
      return `evidencias-denuncias/${USER_UID}/22222222-2222-4222-8222-${hex}.png`;
    });
    assert.throws(
      () => validateModerationEvidences(sixPaths, SUPABASE_URL, USER_UID),
      (err: unknown) => err instanceof ModerationApiError && err.status === 400
    );

    // Rechaza bucket público reportes-mascotas, URLs /object/public/, URLs externas, esquemas peligrosos, traversal y carpeta ajena
    const badInputs = [
      `reportes-mascotas/${USER_UID}/${FILE_UUID_1}.jpg`,
      `${SUPABASE_URL}/storage/v1/object/public/reportes-mascotas/${USER_UID}/${FILE_UUID_1}.jpg`,
      `${SUPABASE_URL}/storage/v1/object/public/evidencias-denuncias/${USER_UID}/${FILE_UUID_1}.jpg`,
      'https://evil.example.com/photo.jpg',
      'https://other-project.supabase.co/storage/v1/object/authenticated/evidencias-denuncias/' +
        `${USER_UID}/${FILE_UUID_1}.jpg`,
      'javascript:alert(1)',
      'data:image/png;base64,iVBORw0KGgo=',
      'file:///etc/passwd',
      `evidencias-denuncias/${USER_UID}/../${OTHER_UID}/${FILE_UUID_1}.jpg`,
      `adopciones-mascotas/${USER_UID}/${FILE_UUID_1}.jpg`,
      `evidencias-denuncias/${OTHER_UID}/${FILE_UUID_1}.jpg`,
    ];

    for (const bad of badInputs) {
      assert.throws(
        () => validateModerationEvidences([bad], SUPABASE_URL, USER_UID),
        (err: unknown) => err instanceof ModerationApiError && err.status === 400
      );
    }

    // Duplicadas (insensible a mayúsculas/minúsculas)
    assert.throws(
      () =>
        validateModerationEvidences(
          [
            `evidencias-denuncias/${USER_UID}/${FILE_UUID_1}.jpg`,
            `evidencias-denuncias/${USER_UID}/${FILE_UUID_1}.JPG`,
          ],
          SUPABASE_URL,
          USER_UID
        ),
      (err: unknown) =>
        err instanceof ModerationApiError &&
        err.status === 400 &&
        /duplicadas/i.test(err.message)
    );
  });

  it('5. validación GeoJSON [lng, lat] y restricción de gobernanza en retiros indebidos (ERS 2.2)', async () => {
    // Coordenadas válidas
    assert.deepEqual(
      validateModerationLocation({
        type: 'Point',
        coordinates: [-101.1949, 19.706],
        referencia: '  Morelia  ',
      }),
      {
        type: 'Point',
        coordinates: [-101.1949, 19.706],
        referencia: 'Morelia',
      }
    );

    // Coordenadas fuera de rango o [0, 0]
    for (const badCoords of [
      [-180.01, 19.7],
      [180.01, 19.7],
      [-101.2, -90.01],
      [-101.2, 90.01],
      [Number.NaN, 19.7],
      [0, 0],
    ] as Array<[number, number]>) {
      assert.throws(
        () =>
          validateModerationLocation({
            type: 'Point',
            coordinates: badCoords,
          }),
        (err: unknown) => err instanceof ModerationApiError && err.status === 400
      );
    }

    // Gobernanza ERS 2.2 Decisión Pendiente 2: solo PENDIENTE y EN_REVISION
    assert.deepEqual(ABUSE_REPORT_STATUSES, [
      'PENDIENTE',
      'EN_REVISION',
      'ATENDIDO',
      'DESCARTADO',
    ]);
    assert.deepEqual(UNLAWFUL_REMOVAL_STATUSES, ['PENDIENTE', 'EN_REVISION']);

    const { http, calls } = createMockHttp(() => ({}));
    const client = createModerationClient(http, SUPABASE_URL);

    for (const forbiddenStatus of [
      'ATENDIDO',
      'DESCARTADO',
      'PROCEDENTE',
      'NO_PROCEDENTE',
    ]) {
      await assert.rejects(
        () =>
          client.reviewAdminUnlawfulRemoval(REMOVAL_OBJECT_ID, {
            estadoRevision: forbiddenStatus as 'PENDIENTE',
          }),
        (err: unknown) => err instanceof ModerationApiError && err.status === 400
      );

      await assert.rejects(
        () =>
          client.fetchAdminUnlawfulRemovals(forbiddenStatus as 'PENDIENTE'),
        (err: unknown) => err instanceof ModerationApiError && err.status === 400
      );
    }

    // Ninguna petición HTTP debe haberse disparado
    assert.equal(calls.length, 0);
  });

  it('6. seguridad de lectura privada de evidencias (sin URLs públicas) y rollback automático en submitWithUploadedEvidences', async () => {
    const legacyPublicBucketPath = `reportes-mascotas/${USER_UID}/${FILE_UUID_1}.jpg`;
    const privatePath = `evidencias-denuncias/${USER_UID}/${FILE_UUID_2}.pdf`;
    const authenticatedPrivateUrl = `${SUPABASE_URL}/storage/v1/object/authenticated/${privatePath}`;

    assert.equal(isValidModerationObjectId(REPORT_OBJECT_ID), true);
    assert.equal(isValidModerationObjectId('no-es-object-id'), false);
    assert.equal(isPrivateModerationEvidencePath(privatePath, SUPABASE_URL), true);
    assert.equal(
      isPrivateModerationEvidencePath(authenticatedPrivateUrl, SUPABASE_URL),
      true
    );
    assert.equal(
      isPrivateModerationEvidencePath(legacyPublicBucketPath, SUPABASE_URL),
      false
    );
    assert.equal(
      extractPrivateModerationEvidencePath(authenticatedPrivateUrl, SUPABASE_URL),
      privatePath
    );

    assert.equal(isSafeEvidenceReference(legacyPublicBucketPath, SUPABASE_URL), false);
    assert.equal(isSafeEvidenceReference(privatePath, SUPABASE_URL), true);
    // Nunca se construyen URLs públicas o estáticas para evidencias confidenciales
    assert.equal(resolveSafeEvidenceUrl(legacyPublicBucketPath, SUPABASE_URL), null);
    assert.equal(resolveSafeEvidenceUrl(privatePath, SUPABASE_URL), null);

    // Rechaza esquemas inseguros, URLs /public/ y orígenes externos
    for (const unsafe of [
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'file:///c:/windows/win.ini',
      'https://cdn.otro-sitio.com/evidencia.jpg',
      `${SUPABASE_URL}/storage/v1/object/public/${privatePath}`,
      `evidencias-denuncias/${USER_UID}/../${OTHER_UID}/${FILE_UUID_1}.jpg`,
    ]) {
      assert.equal(isSafeEvidenceReference(unsafe, SUPABASE_URL), false);
      assert.equal(resolveSafeEvidenceUrl(unsafe, SUPABASE_URL), null);
    }

    // Rollback cuando falla una subida intermedia
    const cleanedOnUploadFail: string[][] = [];
    let uploadIndex = 0;
    await assert.rejects(
      () =>
        submitWithUploadedEvidences({
          files: ['f1', 'f2'],
          upload: async (f) => {
            uploadIndex += 1;
            if (uploadIndex === 2) throw new Error('Error al subir archivo 2');
            return { path: `evidencias-denuncias/${USER_UID}/${f}.jpg` };
          },
          cleanup: async (paths) => {
            cleanedOnUploadFail.push(paths);
          },
          submit: async () => 'unexpected',
        }),
      /Error al subir archivo 2/
    );
    assert.deepEqual(cleanedOnUploadFail, [
      [`evidencias-denuncias/${USER_UID}/f1.jpg`],
    ]);

    // Rollback cuando falla el POST tras subir todas las evidencias
    const cleanedOnSubmitFail: string[][] = [];
    await assert.rejects(
      () =>
        submitWithUploadedEvidences({
          files: ['a', 'b'],
          upload: async (f) => ({
            path: `evidencias-denuncias/${USER_UID}/${f}.jpg`,
          }),
          cleanup: async (paths) => {
            cleanedOnSubmitFail.push(paths);
          },
          submit: async () => {
            throw new ModerationApiError('Backend rechazó la denuncia', 400);
          },
        }),
      (err: unknown) => err instanceof ModerationApiError && err.status === 400
    );
    assert.deepEqual(cleanedOnSubmitFail, [
      [
        `evidencias-denuncias/${USER_UID}/a.jpg`,
        `evidencias-denuncias/${USER_UID}/b.jpg`,
      ],
    ]);
  });

  it('7. propaga errores HTTP reales (400 con array ValidationPipe, 401, 403, 404, 409, 500 y ECONNABORTED)', async () => {
    const cases: Array<{
      thrown: unknown;
      expectedStatus?: number;
      expectedPattern: RegExp;
      expectedDetails?: string[];
      expectedCode?: string;
    }> = [
      {
        thrown: makeAxiosError(400, [
          'La descripción de la denuncia es obligatoria',
          'Se requiere al menos una evidencia visual',
        ]),
        expectedStatus: 400,
        expectedPattern: /descripción.*evidencia.*HTTP 400/i,
        expectedDetails: [
          'La descripción de la denuncia es obligatoria',
          'Se requiere al menos una evidencia visual',
        ],
      },
      {
        thrown: makeAxiosError(401),
        expectedStatus: 401,
        expectedPattern: /iniciar sesión.*HTTP 401/i,
      },
      {
        thrown: makeAxiosError(403),
        expectedStatus: 403,
        expectedPattern: /permisos.*HTTP 403/i,
      },
      {
        thrown: makeAxiosError(404),
        expectedStatus: 404,
        expectedPattern: /no fue encontrada.*HTTP 404/i,
      },
      {
        thrown: makeAxiosError(409),
        expectedStatus: 409,
        expectedPattern: /conflicto.*HTTP 409/i,
      },
      {
        thrown: makeAxiosError(500),
        expectedStatus: 500,
        expectedPattern: /Error interno.*HTTP 500/i,
      },
      {
        thrown: { code: 'ECONNABORTED', message: 'timeout of 10000ms exceeded' },
        expectedStatus: undefined,
        expectedPattern: /tardó demasiado/i,
        expectedCode: 'ECONNABORTED',
      },
    ];

    for (const c of cases) {
      const { http } = createMockHttp(() => {
        throw c.thrown;
      });
      const client = createModerationClient(http, SUPABASE_URL);

      await assert.rejects(
        () => client.fetchMyAbuseReports(),
        (err: unknown) => {
          assert.ok(err instanceof ModerationApiError);
          assert.equal(err.status, c.expectedStatus);
          assert.match(err.message, c.expectedPattern);
          if (c.expectedDetails) {
            assert.deepEqual(err.details, c.expectedDetails);
          }
          if (c.expectedCode) {
            assert.equal(err.code, c.expectedCode);
          }
          return true;
        }
      );
    }
  });

  it('9. validateAbuseReportFormInput valida todos los campos obligatorios del modal y convierte [lat, lng] a GeoJSON [lng, lat]', () => {
    const fixedNow = Date.parse('2026-12-02T16:00:00.000Z');

    // Caso A: formulario vacío reporta todos los campos obligatorios faltantes
    const emptyRes = validateAbuseReportFormInput({
      descripcion: '   ',
      tipoSituacion: '',
      fechaReporte: '',
      position: null,
      referencia: '',
      filesCount: 0,
      nowMs: fixedNow,
    });
    assert.equal(emptyRes.ok, false);
    assert.ok(emptyRes.fieldErrors.descripcion);
    assert.ok(emptyRes.fieldErrors.ubicacion);
    assert.ok(emptyRes.fieldErrors.evidencias);
    assert.equal(emptyRes.errorDetails.length, 3);

    // Caso B: fecha futura y exceso de evidencias
    const invalidDateRes = validateAbuseReportFormInput({
      descripcion: 'Animal sin agua en azotea expuesta al sol.',
      tipoSituacion: 'Falta de alimento, agua o resguardo',
      fechaReporte: '2026-12-03T12:00:00.000Z',
      position: [19.7024, -101.1921],
      referencia: 'Frente a la plaza',
      filesCount: 6,
      nowMs: fixedNow,
    });
    assert.equal(invalidDateRes.ok, false);
    assert.ok(invalidDateRes.fieldErrors.fechaReporte);
    assert.ok(invalidDateRes.fieldErrors.evidencias);

    // Caso C: datos válidos listos para enviar al backend
    const validRes = validateAbuseReportFormInput({
      descripcion: '  Perro lesionado sin resguardo en vía pública.  ',
      tipoSituacion: '  Animal lesionado en riesgo  ',
      fechaReporte: '2026-12-02T10:30:00.000Z',
      position: [19.7024, -101.1921],
      referencia: '  Esquina con Av. Madero  ',
      filesCount: 2,
      nowMs: fixedNow,
    });
    assert.equal(validRes.ok, true);
    if (validRes.ok) {
      assert.equal(
        validRes.details.descripcion,
        'Perro lesionado sin resguardo en vía pública.'
      );
      assert.equal(validRes.details.tipoSituacion, 'Animal lesionado en riesgo');
      assert.deepEqual(validRes.details.ubicacion, {
        type: 'Point',
        coordinates: [-101.1921, 19.7024],
        referencia: 'Esquina con Av. Madero',
      });
      assert.equal(validRes.details.fechaReporte, '2026-12-02T10:30:00.000Z');
    }
  });
});
