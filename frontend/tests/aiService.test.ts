import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AI_MATCH_LIMITS,
  AiApiError,
  createAiClient,
  extractRetryAfterSeconds,
  isReportEligibleForAi,
  isValidMongoObjectId,
  validateAiMatchPayload,
  type AiHttpClientLike,
  type AiHttpRequestConfig,
} from '../src/services/aiApi.ts';

const VALID_OBJECT_ID = '65f1a2b3c4d5e6f708192a3b';

interface RecordedCall {
  url: string;
  data?: unknown;
  config?: AiHttpRequestConfig;
}

function createMockHttp(
  responder: (call: RecordedCall) => unknown | Promise<unknown>
): { http: AiHttpClientLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const http: AiHttpClientLike = {
    async post<T>(url: string, data?: unknown, config?: AiHttpRequestConfig) {
      const call: RecordedCall = { url, data, config };
      calls.push(call);
      return { data: (await responder(call)) as T };
    },
  };
  return { http, calls };
}

function makeAxiosError(
  status: number,
  data: Record<string, unknown> = {},
  headers: Record<string, unknown> = {}
) {
  return {
    response: {
      status,
      data: { statusCode: status, ...data },
      headers,
    },
  };
}

describe('S4-11 Sugerencias Orientativas de IA API Client', () => {
  it('1. requestAiMatchSuggestions en modo reporteId envía POST /ai/match-suggestions con timeout 30000 ms', async () => {
    const fakeResponse = {
      safeguards: {
        isOrientativeOnly: true,
        isNonConclusive: true,
        requiresHumanReview: true,
        canConfirmReunification: false,
        canRejectEvidence: false,
        canMakeAdminDecisions: false,
        referenceRadiusKm: 3,
        thresholdPendingDecision: 'Decisión Pendiente 8',
        disclaimer: 'AVISO DE SALVAGUARDA ÉTICA (RF-31, RB-24)',
      },
      sourceSummary: {
        reporteId: VALID_OBJECT_ID,
        tipoReporteAnalizado: 'PERDIDA',
        tipoReporteBuscado: 'ENCONTRADA',
        especie: 'Perro',
        imageAnalysis: {
          hasSuspiciousPatterns: false,
          orientativeNotice: 'Sin indicios preliminares.',
          flaggedUrls: [],
        },
      },
      suggestions: [],
      meta: {
        totalCandidatesEvaluated: 4,
        totalSuggestionsReturned: 0,
        referenceRadiusKm: 3,
      },
    };

    const { http, calls } = createMockHttp(() => fakeResponse);
    const client = createAiClient(http);

    const res = await client.requestAiMatchSuggestions({
      reporteId: `  ${VALID_OBJECT_ID}  `,
      limit: 8,
    });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, '/ai/match-suggestions');
    assert.deepEqual(calls[0].data, {
      reporteId: VALID_OBJECT_ID,
      limit: 8,
    });
    assert.equal(calls[0].config?.timeout, AI_MATCH_LIMITS.requestTimeoutMs);
    assert.equal(calls[0].config?.timeout, 30000);
    assert.equal(res.safeguards.isOrientativeOnly, true);
  });

  it('2. requestAiMatchSuggestions en modo atributos envía GeoJSON [lng, lat] y payload limpio', async () => {
    const { http, calls } = createMockHttp(() => ({
      safeguards: { disclaimer: 'Orientativo' },
      sourceSummary: { tipoReporteAnalizado: 'PERDIDA', tipoReporteBuscado: 'ENCONTRADA' },
      suggestions: [],
      meta: { totalCandidatesEvaluated: 0, totalSuggestionsReturned: 0, referenceRadiusKm: 3 },
    }));
    const client = createAiClient(http);

    await client.requestAiMatchSuggestions({
      tipoReporte: 'PERDIDA',
      mascota: {
        especie: '  Perro  ',
        color: '  Café  ',
        raza: '  Mestizo ',
        sexo: 'MACHO',
        caracteristicasDistintivas: '  Collar rojo  ',
      },
      ubicacion: {
        type: 'Point',
        coordinates: [-101.1949, 19.706],
      },
      fechaEvento: '2026-11-30T15:00:00.000Z',
      descripcion: '  Visto cerca del acueducto  ',
      limit: 5,
    });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, '/ai/match-suggestions');
    assert.equal(calls[0].config?.timeout, 30000);
    assert.deepEqual(calls[0].data, {
      tipoReporte: 'PERDIDA',
      mascota: {
        especie: 'Perro',
        color: 'Café',
        raza: 'Mestizo',
        sexo: 'MACHO',
        caracteristicasDistintivas: 'Collar rojo',
      },
      ubicacion: {
        type: 'Point',
        coordinates: [-101.1949, 19.706],
      },
      fechaEvento: '2026-11-30T15:00:00.000Z',
      descripcion: 'Visto cerca del acueducto',
      limit: 5,
    });
  });

  it('3. validación cliente rechaza IDs demo/inválidos, coordenadas fuera de rango, fechas futuras, descripción >2000 y limit fuera de 1..10', async () => {
    const fixedNow = Date.parse('2026-12-01T18:00:00.000Z');

    assert.equal(isValidMongoObjectId(VALID_OBJECT_ID), true);
    assert.equal(isValidMongoObjectId('DEMO-1234'), false);
    assert.equal(isValidMongoObjectId('rep-01'), false);

    // ID demo en modo reporteId
    assert.throws(
      () => validateAiMatchPayload({ reporteId: 'DEMO-9999' }, fixedNow),
      (err: unknown) => err instanceof AiApiError && err.status === 400
    );

    // Coordenadas fuera de rango o [0, 0]
    for (const badCoords of [
      [-181, 19.7],
      [-101.2, 91],
      [Number.NaN, 19.7],
      [0, 0],
    ] as Array<[number, number]>) {
      assert.throws(
        () =>
          validateAiMatchPayload(
            {
              tipoReporte: 'PERDIDA',
              mascota: { especie: 'Perro' },
              ubicacion: { type: 'Point', coordinates: badCoords },
            },
            fixedNow
          ),
        (err: unknown) => err instanceof AiApiError && err.status === 400
      );
    }

    // Fecha futura o inválida
    assert.throws(
      () =>
        validateAiMatchPayload(
          {
            tipoReporte: 'PERDIDA',
            mascota: { especie: 'Gato' },
            ubicacion: { type: 'Point', coordinates: [-101.19, 19.7] },
            fechaEvento: '2027-01-01T00:00:00.000Z',
          },
          fixedNow
        ),
      (err: unknown) =>
        err instanceof AiApiError &&
        err.status === 400 &&
        /futura/i.test(err.message)
    );

    assert.throws(
      () =>
        validateAiMatchPayload(
          {
            tipoReporte: 'PERDIDA',
            mascota: { especie: 'Gato' },
            ubicacion: { type: 'Point', coordinates: [-101.19, 19.7] },
            fechaEvento: 'fecha-no-valida',
          },
          fixedNow
        ),
      (err: unknown) => err instanceof AiApiError && err.status === 400
    );

    // Descripción > 2000 caracteres
    assert.throws(
      () =>
        validateAiMatchPayload(
          {
            tipoReporte: 'ENCONTRADA',
            mascota: { especie: 'Perro' },
            ubicacion: { type: 'Point', coordinates: [-101.19, 19.7] },
            descripcion: 'x'.repeat(2001),
          },
          fixedNow
        ),
      (err: unknown) =>
        err instanceof AiApiError &&
        err.status === 400 &&
        /2000 caracteres/i.test(err.message)
    );

    // limit fuera de 1..10 o no entero
    for (const badLimit of [0, 11, 2.5, -1]) {
      assert.throws(
        () =>
          validateAiMatchPayload(
            { reporteId: VALID_OBJECT_ID, limit: badLimit },
            fixedNow
          ),
        (err: unknown) => err instanceof AiApiError && err.status === 400
      );
    }

    // Confirma que requestAiMatchSuggestions no dispara HTTP cuando falla validación
    const { http, calls } = createMockHttp(() => ({}));
    const client = createAiClient(http);
    await assert.rejects(
      () => client.requestAiMatchSuggestions({ reporteId: 'DEMO-0001' }),
      (err: unknown) => err instanceof AiApiError && err.status === 400
    );
    assert.equal(calls.length, 0);
  });

  it('4. isReportEligibleForAi filtra reportes reunificados, cerrados, avistamientos y demo', () => {
    assert.equal(
      isReportEligibleForAi({
        id: VALID_OBJECT_ID,
        kind: 'lost',
        estadoCaso: 'PERDIDA',
        estadoPublicacion: 'ACTIVO',
      }),
      true
    );
    assert.equal(
      isReportEligibleForAi({
        id: VALID_OBJECT_ID,
        kind: 'lost',
        estadoCaso: 'REUNIDA_CON_SU_FAMILIA',
        estadoPublicacion: 'ACTIVO',
      }),
      false
    );
    assert.equal(
      isReportEligibleForAi({
        id: VALID_OBJECT_ID,
        kind: 'found',
        estadoCaso: 'ENCONTRADA',
        estadoPublicacion: 'CERRADO_POR_USUARIO',
      }),
      false
    );
    assert.equal(
      isReportEligibleForAi({
        id: 'DEMO-4242',
        kind: 'lost',
        estadoCaso: 'PERDIDA',
        estadoPublicacion: 'ACTIVO',
      }),
      false
    );
  });

  it('5. extrae retryAfterSeconds en HTTP 429 desde JSON, cabecera Retry-After o fallback seguro', async () => {
    // Caso A: desde body JSON (`AiRateLimitGuard`)
    const errFromBody = makeAxiosError(
      429,
      {
        message: 'Has excedido el límite temporal de solicitudes de sugerencias de IA.',
        retryAfterSeconds: 37,
      },
      { 'retry-after': '45' }
    );
    assert.equal(extractRetryAfterSeconds(errFromBody), 37);

    // Caso B: desde cabecera Retry-After cuando el JSON no lo incluye
    const errFromHeader = makeAxiosError(
      429,
      { message: 'Too Many Requests' },
      { 'Retry-After': '24' }
    );
    assert.equal(extractRetryAfterSeconds(errFromHeader), 24);

    // Caso C: fallback seguro si faltan ambos
    const errWithoutHint = makeAxiosError(429, {});
    assert.equal(
      extractRetryAfterSeconds(errWithoutHint),
      AI_MATCH_LIMITS.defaultRetryAfterSeconds
    );

    // Verificación end-to-end en cliente
    const { http } = createMockHttp(() => {
      throw errFromHeader;
    });
    const client = createAiClient(http);

    await assert.rejects(
      () => client.requestAiMatchSuggestions({ reporteId: VALID_OBJECT_ID }),
      (err: unknown) => {
        assert.ok(err instanceof AiApiError);
        assert.equal(err.status, 429);
        assert.equal(err.retryAfterSeconds, 24);
        assert.match(err.message, /HTTP 429/);
        return true;
      }
    );
  });

  it('6. propaga errores HTTP 400 (array ValidationPipe), 401, 404, 500 y ECONNABORTED sin fallback silencioso', async () => {
    const cases: Array<{
      thrown: unknown;
      expectedStatus?: number;
      expectedPattern: RegExp;
    }> = [
      {
        thrown: makeAxiosError(400, {
          message: [
            'reporteId debe ser un ObjectId válido de MongoDB',
            'limit must not be greater than 10',
          ],
        }),
        expectedStatus: 400,
        expectedPattern: /ObjectId válido.*greater than 10.*HTTP 400/i,
      },
      {
        thrown: makeAxiosError(401),
        expectedStatus: 401,
        expectedPattern: /iniciar sesión.*HTTP 401/i,
      },
      {
        thrown: makeAxiosError(404, {
          message: `El reporte base con id ${VALID_OBJECT_ID} no existe.`,
        }),
        expectedStatus: 404,
        expectedPattern: /no existe.*HTTP 404/i,
      },
      {
        thrown: makeAxiosError(500, {
          message: 'Error interno al evaluar candidatos.',
        }),
        expectedStatus: 500,
        expectedPattern: /Error interno.*HTTP 500/i,
      },
      {
        thrown: { code: 'ECONNABORTED', message: 'timeout of 30000ms exceeded' },
        expectedStatus: undefined,
        expectedPattern: /tardó demasiado/i,
      },
    ];

    for (const c of cases) {
      const { http } = createMockHttp(() => {
        throw c.thrown;
      });
      const client = createAiClient(http);

      await assert.rejects(
        () => client.requestAiMatchSuggestions({ reporteId: VALID_OBJECT_ID }),
        (err: unknown) => {
          assert.ok(err instanceof AiApiError);
          assert.equal(err.status, c.expectedStatus);
          assert.match(err.message, c.expectedPattern);
          return true;
        }
      );
    }
  });
});
