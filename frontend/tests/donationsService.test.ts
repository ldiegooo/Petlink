import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DONATION_LIMITS,
  DonationApiError,
  createDonationsClient,
  isValidUuidV4,
  parseDonationAmount,
  parseDonationReturnParam,
  resolveSafeCheckoutUrl,
  validateDonationCheckoutPayload,
  type DonationsHttpClientLike,
  type DonationsHttpRequestConfig,
} from '../src/services/donationsApi.ts';

const VALID_SHELTER_ID = '11111111-1111-4111-8111-111111111111';
const VALID_DONATION_ID = '22222222-2222-4222-8222-222222222222';

interface RecordedCall {
  method: 'GET' | 'POST';
  url: string;
  data?: unknown;
  config?: DonationsHttpRequestConfig;
}

function createMockHttp(
  responder: (call: RecordedCall) => unknown | Promise<unknown>
): { http: DonationsHttpClientLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const http: DonationsHttpClientLike = {
    async get<T>(url: string, config?: DonationsHttpRequestConfig) {
      const call: RecordedCall = { method: 'GET', url, config };
      calls.push(call);
      return { data: (await responder(call)) as T };
    },
    async post<T>(url: string, data?: unknown, config?: DonationsHttpRequestConfig) {
      const call: RecordedCall = { method: 'POST', url, data, config };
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

describe('S4-11 Donaciones con Mercado Pago API Client', () => {
  it('1. validateDonationCheckoutPayload rechaza UUID inválido, monto fuera de rango, >2 decimales y mensaje >200 chars', () => {
    assert.equal(isValidUuidV4(VALID_SHELTER_ID), true);
    assert.equal(isValidUuidV4('not-a-uuid'), false);
    assert.equal(isValidUuidV4('11111111-1111-1111-8111-111111111111'), false); // v1, no v4

    assert.throws(
      () =>
        validateDonationCheckoutPayload({
          shelterId: 'shelter-demo-1',
          amount: 100,
        }),
      (err: unknown) => err instanceof DonationApiError && err.status === 400
    );

    assert.throws(
      () =>
        validateDonationCheckoutPayload({
          shelterId: VALID_SHELTER_ID,
          amount: 19.99,
        }),
      (err: unknown) =>
        err instanceof DonationApiError &&
        err.status === 400 &&
        /mínimo.*20/i.test(err.message)
    );

    assert.throws(
      () =>
        validateDonationCheckoutPayload({
          shelterId: VALID_SHELTER_ID,
          amount: 100000.01,
        }),
      (err: unknown) =>
        err instanceof DonationApiError &&
        err.status === 400 &&
        /máximo/i.test(err.message)
    );

    assert.throws(
      () =>
        validateDonationCheckoutPayload({
          shelterId: VALID_SHELTER_ID,
          amount: 100.125,
        }),
      (err: unknown) =>
        err instanceof DonationApiError &&
        err.status === 400 &&
        /2 decimales/i.test(err.message)
    );

    assert.throws(
      () =>
        validateDonationCheckoutPayload({
          shelterId: VALID_SHELTER_ID,
          amount: 100,
          message: 'a'.repeat(201),
        }),
      (err: unknown) =>
        err instanceof DonationApiError &&
        err.status === 400 &&
        /200 caracteres/i.test(err.message)
    );

    const normalized = validateDonationCheckoutPayload({
      shelterId: `  ${VALID_SHELTER_ID}  `,
      amount: 250.5,
      message: '   ',
    });
    assert.deepEqual(normalized, {
      shelterId: VALID_SHELTER_ID,
      amount: 250.5,
    });
  });

  it('2. createDonationCheckout envía POST /donations/checkout con timeout 45000 ms y payload limpio', async () => {
    const mockCheckout = {
      donationId: VALID_DONATION_ID,
      shelterId: VALID_SHELTER_ID,
      shelterName: 'Refugio Esperanza',
      amount: 250,
      currency: 'MXN',
      status: 'PENDIENTE',
      preferenceId: 'pref-123',
      checkoutUrl: 'https://www.mercadopago.com.mx/checkout/v1/redirect?pref_id=pref-123',
      initPoint: 'https://www.mercadopago.com.mx/checkout/v1/redirect?pref_id=pref-123',
      sandboxInitPoint: 'https://sandbox.mercadopago.com.mx/checkout/v1/redirect?pref_id=pref-123',
    };

    const { http, calls } = createMockHttp(() => mockCheckout);
    const client = createDonationsClient(http);

    const res = await client.createDonationCheckout({
      shelterId: VALID_SHELTER_ID,
      amount: 250,
      message: '  Para croquetas y vacunas  ',
    });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].method, 'POST');
    assert.equal(calls[0].url, '/donations/checkout');
    assert.deepEqual(calls[0].data, {
      shelterId: VALID_SHELTER_ID,
      amount: 250,
      message: 'Para croquetas y vacunas',
    });
    assert.equal(calls[0].config?.timeout, DONATION_LIMITS.checkoutTimeoutMs);
    assert.equal(calls[0].config?.timeout, 45000);
    assert.equal(res.donationId, VALID_DONATION_ID);
  });

  it('3. fetchMyDonations y fetchShelterDonations consultan las rutas exactas del backend', async () => {
    const { http, calls } = createMockHttp((call) => {
      if (call.url === '/donations/my') {
        return [{ id: VALID_DONATION_ID, amount: '150.00', status: 'APROBADA' }];
      }
      return [{ id: VALID_DONATION_ID, amount: '150.00', status: 'APROBADA' }];
    });
    const client = createDonationsClient(http);

    const mine = await client.fetchMyDonations();
    const shelterList = await client.fetchShelterDonations(VALID_SHELTER_ID);

    assert.equal(calls.length, 2);
    assert.equal(calls[0].method, 'GET');
    assert.equal(calls[0].url, '/donations/my');
    assert.equal(mine.length, 1);
    assert.equal(parseDonationAmount(mine[0].amount), 150);

    assert.equal(calls[1].method, 'GET');
    assert.equal(calls[1].url, `/shelters/${VALID_SHELTER_ID}/donations`);
    assert.equal(shelterList.length, 1);

    // UUID inválido en fetchShelterDonations falla antes de llamar HTTP
    await assert.rejects(
      () => client.fetchShelterDonations('invalido'),
      (err: unknown) => err instanceof DonationApiError && err.status === 400
    );
    assert.equal(calls.length, 2);
  });

  it('4. resolveSafeCheckoutUrl valida HTTPS y dominios oficiales de Mercado Pago', () => {
    const prodUrl =
      'https://www.mercadopago.com.mx/checkout/v1/redirect?pref_id=abc';
    const sandboxUrl =
      'https://sandbox.mercadopago.com.mx/checkout/v1/redirect?pref_id=abc';
    const arUrl = 'https://www.mercadopago.com.ar/checkout/v1/redirect?pref_id=xyz';
    const clUrl = 'https://www.mercadopago.cl/checkout/v1/redirect?pref_id=cl';

    assert.equal(
      resolveSafeCheckoutUrl({
        checkoutUrl: prodUrl,
        initPoint: prodUrl,
        sandboxInitPoint: sandboxUrl,
      }),
      prodUrl
    );
    assert.equal(resolveSafeCheckoutUrl({ sandboxInitPoint: sandboxUrl }), sandboxUrl);
    assert.equal(resolveSafeCheckoutUrl({ checkoutUrl: arUrl }), arUrl);
    assert.equal(resolveSafeCheckoutUrl({ checkoutUrl: clUrl }), clUrl);

    // Esquemas y dominios maliciosos o vacíos rechazados
    const rejectedInputs = [
      null,
      {},
      { checkoutUrl: '' },
      { checkoutUrl: 'javascript:alert(1)' },
      { checkoutUrl: 'http://www.mercadopago.com.mx/checkout/v1/redirect' },
      { checkoutUrl: 'https://evil.example.com/checkout' },
      { checkoutUrl: 'https://mercadopago.com.mx.evil.com/checkout' },
      { checkoutUrl: 'https://fake-mercadopago.com/checkout' },
    ];

    for (const input of rejectedInputs) {
      assert.throws(
        () => resolveSafeCheckoutUrl(input as never),
        (err: unknown) => err instanceof DonationApiError
      );
    }
  });

  it('5. parseDonationReturnParam interpreta los back_urls reales de Mercado Pago', () => {
    assert.equal(parseDonationReturnParam('?donation=success&payment_id=999'), 'success');
    assert.equal(parseDonationReturnParam('?donation=pending'), 'pending');
    assert.equal(parseDonationReturnParam('?donation=failure'), 'failure');
    assert.equal(parseDonationReturnParam('?donation=unknown'), null);
    assert.equal(parseDonationReturnParam(''), null);
  });

  it('6. propaga errores HTTP 400, 401, 403, 404, 409, 502 y timeout ECONNABORTED sin fallback silencioso', async () => {
    const errorCases: Array<{
      thrown: unknown;
      expectedStatus?: number;
      expectedPattern: RegExp;
    }> = [
      {
        thrown: makeAxiosError(400, [
          'El monto mínimo de donación es de $20 MXN',
          'shelterId debe ser un UUID v4 válido',
        ]),
        expectedStatus: 400,
        expectedPattern: /monto mínimo.*UUID v4.*HTTP 400/i,
      },
      {
        thrown: makeAxiosError(401),
        expectedStatus: 401,
        expectedPattern: /sesión.*HTTP 401/i,
      },
      {
        thrown: makeAxiosError(
          403,
          'Solo el Responsable Principal del refugio o la Administración Central pueden consultar sus donaciones.'
        ),
        expectedStatus: 403,
        expectedPattern: /Responsable Principal.*HTTP 403/i,
      },
      {
        thrown: makeAxiosError(404, 'Refugio no encontrado.'),
        expectedStatus: 404,
        expectedPattern: /no encontrado.*HTTP 404/i,
      },
      {
        thrown: makeAxiosError(
          409,
          'Solo los refugios en estado APROBADO pueden recibir donaciones (estado actual: PENDIENTE).'
        ),
        expectedStatus: 409,
        expectedPattern: /APROBADO.*HTTP 409/i,
      },
      {
        thrown: makeAxiosError(502),
        expectedStatus: 502,
        expectedPattern: /Mercado Pago no está disponible.*HTTP 502/i,
      },
      {
        thrown: { code: 'ECONNABORTED', message: 'timeout of 45000ms exceeded' },
        expectedStatus: undefined,
        expectedPattern: /tardó demasiado.*Mercado Pago/i,
      },
    ];

    for (const c of errorCases) {
      const { http } = createMockHttp(() => {
        throw c.thrown;
      });
      const client = createDonationsClient(http);

      await assert.rejects(
        () =>
          client.createDonationCheckout({
            shelterId: VALID_SHELTER_ID,
            amount: 100,
          }),
        (err: unknown) => {
          assert.ok(err instanceof DonationApiError);
          assert.equal(err.status, c.expectedStatus);
          assert.match(err.message, c.expectedPattern);
          return true;
        }
      );
    }
  });
});
