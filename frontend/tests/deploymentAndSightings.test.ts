import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DEV_API_URL,
  resolveApiBaseUrl,
} from '../src/services/apiConfig.ts';
import {
  SightingApiError,
  createSightingsClient,
  type SightingsHttpClientLike,
} from '../src/services/sightingsApi.ts';

const VALID_REPORT_ID = '65f1a2b3c4d5e6f708192a3b';
const VALID_SIGHTING_ID = '65f1a2b3c4d5e6f708192b99';

interface RecordedCall {
  method: 'GET' | 'POST';
  url: string;
  data?: unknown;
}

function createMockHttp(
  responder: (call: RecordedCall) => unknown | Promise<unknown>
): { http: SightingsHttpClientLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const http: SightingsHttpClientLike = {
    async get<T>(url: string) {
      const call: RecordedCall = { method: 'GET', url };
      calls.push(call);
      return { data: (await responder(call)) as T };
    },
    async post<T>(url: string, data?: unknown) {
      const call: RecordedCall = { method: 'POST', url, data };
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

describe('S4-12 Configuración de API Base URL (resolveApiBaseUrl)', () => {
  it('1. en desarrollo (isProd: false) usa fallback localhost cuando está vacío y quita barra final', () => {
    assert.equal(
      resolveApiBaseUrl({ rawApiUrl: undefined, isProd: false }),
      DEFAULT_DEV_API_URL
    );
    assert.equal(
      resolveApiBaseUrl({ rawApiUrl: '   ', isProd: false }),
      DEFAULT_DEV_API_URL
    );
    assert.equal(
      resolveApiBaseUrl({
        rawApiUrl: ' http://localhost:3000/api/v1/// ',
        isProd: false,
      }),
      'http://localhost:3000/api/v1'
    );
    assert.throws(
      () => resolveApiBaseUrl({ rawApiUrl: 'ftp://api.petlink.org', isProd: false }),
      /http:\/\/ o https:\/\//i
    );
  });

  it('2. en producción (isProd: true) acepta HTTPS público y rechaza vacío, http://, localhost y 127.0.0.1', () => {
    assert.equal(
      resolveApiBaseUrl({
        rawApiUrl: 'https://petlink-api.onrender.com/api/v1/',
        isProd: true,
      }),
      'https://petlink-api.onrender.com/api/v1'
    );

    for (const badUrl of [
      undefined,
      '',
      '   ',
      'http://petlink-api.onrender.com/api/v1',
      'https://localhost:3000/api/v1',
      'https://127.0.0.1:3000/api/v1',
      'no-es-una-url',
    ]) {
      assert.throws(
        () => resolveApiBaseUrl({ rawApiUrl: badUrl, isProd: true }),
        Error
      );
    }
  });
});

describe('Avistamientos sin falsa persistencia (sightingsApi)', () => {
  it('3. createSighting envía POST /sightings y normaliza respuesta real del servidor', async () => {
    const payload = {
      reporteId: VALID_REPORT_ID,
      observacion: 'Visto bebiendo agua cerca de la fuente.',
      ubicacion: {
        type: 'Point' as const,
        coordinates: [-101.1949, 19.706] as [number, number],
        referencia: 'Plaza Morelos',
      },
      eventDate: '2026-12-01T15:00:00.000Z',
      evidencia: [
        'https://petlink.supabase.co/storage/v1/object/public/reportes-mascotas/u1/p1.jpg',
      ],
    };

    const { http, calls } = createMockHttp(() => ({
      _id: VALID_SIGHTING_ID,
      reporteId: VALID_REPORT_ID,
      observacion: payload.observacion,
      ubicacionAproximada: {
        type: 'Point',
        coordinates: [-101.19, 19.71],
      },
      eventDate: payload.eventDate,
      evidencia: payload.evidencia,
      estadoRevision: 'PENDIENTE',
      creadoEn: '2026-12-01T15:05:00.000Z',
    }));
    const client = createSightingsClient(http);

    const created = await client.createSighting(payload);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].method, 'POST');
    assert.equal(calls[0].url, '/sightings');
    assert.deepEqual(calls[0].data, payload);
    assert.equal(created.id, VALID_SIGHTING_ID);
    assert.equal(created.estadoRevision, 'PENDIENTE');
  });

  it('4. createSighting propaga errores HTTP reales (400, 401, 403, 500) y timeout sin fabricar fallback local', async () => {
    const basePayload = {
      reporteId: VALID_REPORT_ID,
      observacion: 'Avistamiento de prueba',
      ubicacion: {
        type: 'Point' as const,
        coordinates: [-101.19, 19.7] as [number, number],
      },
      eventDate: '2026-12-01T15:00:00.000Z',
      evidencia: ['https://petlink.supabase.co/storage/v1/object/public/reportes-mascotas/u1/p1.jpg'],
    };

    const cases: Array<{
      thrown: unknown;
      expectedStatus?: number;
      expectedPattern: RegExp;
    }> = [
      {
        thrown: makeAxiosError(400, [
          'reporteId debe ser un ObjectId válido de MongoDB',
        ]),
        expectedStatus: 400,
        expectedPattern: /ObjectId válido.*HTTP 400/i,
      },
      {
        thrown: makeAxiosError(401),
        expectedStatus: 401,
        expectedPattern: /iniciar sesión.*HTTP 401/i,
      },
      {
        thrown: makeAxiosError(403),
        expectedStatus: 403,
        expectedPattern: /autorización.*HTTP 403/i,
      },
      {
        thrown: makeAxiosError(500),
        expectedStatus: 500,
        expectedPattern: /Error interno.*HTTP 500/i,
      },
      {
        thrown: { code: 'ECONNABORTED', message: 'timeout exceeded' },
        expectedStatus: undefined,
        expectedPattern: /tardó demasiado/i,
      },
    ];

    for (const c of cases) {
      const { http } = createMockHttp(() => {
        throw c.thrown;
      });
      const client = createSightingsClient(http);

      await assert.rejects(
        () => client.createSighting(basePayload),
        (err: unknown) => {
          assert.ok(err instanceof SightingApiError);
          assert.equal(err.status, c.expectedStatus);
          assert.match(err.message, c.expectedPattern);
          return true;
        }
      );
    }
  });
});
