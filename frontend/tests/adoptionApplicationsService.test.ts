import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ADOPTION_APPLICATION_LIMITS,
  ALLOWED_APPLICATION_TRANSITIONS,
  AdoptionApiError,
  createAdoptionApplicationsClient,
  isValidAdoptionPhotoPath,
  validateFollowUpPhotoPaths,
  type HttpClientLike,
} from '../src/services/adoptionApplicationsApi.ts';

const PET_ID = '11111111-1111-4111-8111-111111111111';
const SHELTER_ID = '22222222-2222-4222-8222-222222222222';
const APPLICATION_ID = '33333333-3333-4333-8333-333333333333';
const USER_UID = '44444444-4444-4444-8444-444444444444';
const PHOTO_UUID_1 = '55555555-5555-4555-8555-555555555551';
const PHOTO_UUID_2 = '55555555-5555-4555-8555-555555555552';

interface RecordedCall {
  method: 'GET' | 'POST' | 'PATCH';
  url: string;
  data?: unknown;
}

function createMockHttp(
  responder: (call: RecordedCall) => unknown | Promise<unknown>
): { http: HttpClientLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const http: HttpClientLike = {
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
      data: message !== undefined ? { statusCode: status, message } : { statusCode: status },
    },
  };
}

describe('S4-09 Adoption Applications & Follow-ups API Client', () => {
  it('1. applyForAdoption envía POST /adoptions/:id/apply con campos exactos y recortados', async () => {
    const fakeResponse = {
      id: APPLICATION_ID,
      petId: PET_ID,
      applicantId: USER_UID,
      housingType: 'Casa propia con patio',
      hasYard: true,
      householdConditions: 'Vivimos dos adultos en casa con barda cerrada y tiempo diario.',
      petExperience: 'Hemos cuidado dos perros adoptados con esquema de vacunación completo.',
      commitmentStatement: 'Me comprometo a brindar atención veterinaria y seguimiento postadopción.',
      status: 'PENDIENTE',
      reviewerNotes: null,
      reviewedAt: null,
      createdAt: '2026-12-01T18:00:00.000Z',
      updatedAt: '2026-12-01T18:00:00.000Z',
    };

    const { http, calls } = createMockHttp(() => fakeResponse);
    const client = createAdoptionApplicationsClient(http);

    const result = await client.applyForAdoption(PET_ID, {
      housingType: '  Casa propia con patio  ',
      hasYard: true,
      householdConditions: '  Vivimos dos adultos en casa con barda cerrada y tiempo diario.  ',
      petExperience: '  Hemos cuidado dos perros adoptados con esquema de vacunación completo.  ',
      commitmentStatement: '  Me comprometo a brindar atención veterinaria y seguimiento postadopción.  ',
    });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].method, 'POST');
    assert.equal(calls[0].url, `/adoptions/${PET_ID}/apply`);
    assert.deepEqual(calls[0].data, {
      housingType: 'Casa propia con patio',
      hasYard: true,
      householdConditions: 'Vivimos dos adultos en casa con barda cerrada y tiempo diario.',
      petExperience: 'Hemos cuidado dos perros adoptados con esquema de vacunación completo.',
      commitmentStatement: 'Me comprometo a brindar atención veterinaria y seguimiento postadopción.',
    });
    assert.equal(result.id, APPLICATION_ID);
    assert.equal(result.status, 'PENDIENTE');
  });

  it('2. fetchMyAdoptionApplications llama GET /adoptions/applications/my y retorna arreglo real', async () => {
    const { http, calls } = createMockHttp(() => [{ id: APPLICATION_ID, status: 'PENDIENTE' }]);
    const client = createAdoptionApplicationsClient(http);

    const list = await client.fetchMyAdoptionApplications();
    assert.equal(calls.length, 1);
    assert.equal(calls[0].method, 'GET');
    assert.equal(calls[0].url, '/adoptions/applications/my');
    assert.equal(list.length, 1);
    assert.equal(list[0].id, APPLICATION_ID);
  });

  it('3. fetchShelterApplications llama GET /shelters/:id/applications', async () => {
    const { http, calls } = createMockHttp(() => [{ id: APPLICATION_ID, status: 'EN_REVISION' }]);
    const client = createAdoptionApplicationsClient(http);

    const list = await client.fetchShelterApplications(SHELTER_ID);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].method, 'GET');
    assert.equal(calls[0].url, `/shelters/${SHELTER_ID}/applications`);
    assert.equal(list.length, 1);
  });

  it('4. reviewAdoptionApplication envía PATCH /adoptions/applications/:id y omite reviewerNotes vacías', async () => {
    const { http, calls } = createMockHttp(() => ({ id: APPLICATION_ID, status: 'APROBADA' }));
    const client = createAdoptionApplicationsClient(http);

    await client.reviewAdoptionApplication(APPLICATION_ID, {
      status: 'EN_REVISION',
      reviewerNotes: '   ',
    });
    await client.reviewAdoptionApplication(APPLICATION_ID, {
      status: 'APROBADA',
      reviewerNotes: '  Entrevista y visita domiciliaria satisfactorias.  ',
    });

    assert.equal(calls.length, 2);
    assert.equal(calls[0].method, 'PATCH');
    assert.equal(calls[0].url, `/adoptions/applications/${APPLICATION_ID}`);
    assert.deepEqual(calls[0].data, { status: 'EN_REVISION' });

    assert.equal(calls[1].method, 'PATCH');
    assert.equal(calls[1].url, `/adoptions/applications/${APPLICATION_ID}`);
    assert.deepEqual(calls[1].data, {
      status: 'APROBADA',
      reviewerNotes: 'Entrevista y visita domiciliaria satisfactorias.',
    });
  });

  it('5. createAdoptionFollowUp y fetchAdoptionFollowUps usan las rutas y payloads exactos', async () => {
    const validPhoto1 = `adopciones-mascotas/${USER_UID}/${PHOTO_UUID_1}.jpg`;
    const validPhoto2 = `adopciones-mascotas/${USER_UID}/${PHOTO_UUID_2}.webp`;

    const { http, calls } = createMockHttp((call) => {
      if (call.method === 'POST') {
        return {
          id: '66666666-6666-4666-8666-666666666666',
          applicationId: APPLICATION_ID,
          authorId: USER_UID,
          notes: 'Primera visita de seguimiento: mascota adaptada y saludable.',
          photoPaths: [validPhoto1, validPhoto2],
          createdAt: '2026-12-01T19:00:00.000Z',
        };
      }
      return [
        {
          id: '66666666-6666-4666-8666-666666666666',
          applicationId: APPLICATION_ID,
          authorId: USER_UID,
          notes: 'Primera visita de seguimiento: mascota adaptada y saludable.',
          photoPaths: [validPhoto1, validPhoto2],
          createdAt: '2026-12-01T19:00:00.000Z',
        },
      ];
    });
    const client = createAdoptionApplicationsClient(http);

    const created = await client.createAdoptionFollowUp(APPLICATION_ID, {
      notes: '  Primera visita de seguimiento: mascota adaptada y saludable.  ',
      photoPaths: [validPhoto1, validPhoto2],
    });
    const history = await client.fetchAdoptionFollowUps(APPLICATION_ID);

    assert.equal(calls.length, 2);
    assert.equal(calls[0].method, 'POST');
    assert.equal(calls[0].url, `/adoptions/applications/${APPLICATION_ID}/follow-ups`);
    assert.deepEqual(calls[0].data, {
      notes: 'Primera visita de seguimiento: mascota adaptada y saludable.',
      photoPaths: [validPhoto1, validPhoto2],
    });
    assert.equal(created.photoPaths.length, 2);

    assert.equal(calls[1].method, 'GET');
    assert.equal(calls[1].url, `/adoptions/applications/${APPLICATION_ID}/follow-ups`);
    assert.equal(history.length, 1);
  });

  it('6. validación de photoPaths refleja estrictamente adoption-photos.policy.ts', async () => {
    const validJpg = `adopciones-mascotas/${USER_UID}/${PHOTO_UUID_1}.jpg`;
    const validPng = `adopciones-mascotas/${USER_UID}/${PHOTO_UUID_2}.PNG`;

    assert.equal(isValidAdoptionPhotoPath(validJpg), true);
    assert.equal(isValidAdoptionPhotoPath(validPng), true);
    assert.equal(
      isValidAdoptionPhotoPath(`https://evil.example.com/${validJpg}`),
      false
    );
    assert.equal(
      isValidAdoptionPhotoPath(`reportes-mascotas/${USER_UID}/${PHOTO_UUID_1}.jpg`),
      false
    );
    assert.equal(
      isValidAdoptionPhotoPath(`adopciones-mascotas/${USER_UID}/../${PHOTO_UUID_1}.jpg`),
      false
    );
    assert.equal(
      isValidAdoptionPhotoPath(`adopciones-mascotas/${USER_UID}/${PHOTO_UUID_1}.pdf`),
      false
    );

    // Duplicados rechazados antes de tocar HTTP
    assert.throws(
      () => validateFollowUpPhotoPaths([validJpg, validJpg.toUpperCase()]),
      (err: unknown) =>
        err instanceof AdoptionApiError &&
        err.status === 400 &&
        /duplicadas/i.test(err.message)
    );

    // Más de 5 fotos rechazado antes de tocar HTTP
    const sixPhotos = Array.from({ length: 6 }, (_, i) =>
      `adopciones-mascotas/${USER_UID}/55555555-5555-4555-8555-55555555555${i}.jpg`
    );
    assert.throws(
      () => validateFollowUpPhotoPaths(sixPhotos),
      (err: unknown) =>
        err instanceof AdoptionApiError &&
        err.status === 400 &&
        /máximo 5/i.test(err.message)
    );

    // createAdoptionFollowUp no debe llamar HTTP si photoPaths es inválido
    const { http, calls } = createMockHttp(() => ({}));
    const client = createAdoptionApplicationsClient(http);

    await assert.rejects(
      () =>
        client.createAdoptionFollowUp(APPLICATION_ID, {
          notes: 'Seguimiento con ruta externa maliciosa.',
          photoPaths: ['https://cdn.example.com/photo.jpg'],
        }),
      (err: unknown) => err instanceof AdoptionApiError && err.status === 400
    );
    assert.equal(calls.length, 0);
  });

  it('7. propaga errores HTTP 400 (array ValidationPipe), 401, 403, 404 y 409 sin fallback silencioso', async () => {
    const cases: Array<{
      status: number;
      backendMessage?: string | string[];
      expectedFragment: RegExp;
    }> = [
      {
        status: 400,
        backendMessage: [
          'housingType debe tener al menos 3 caracteres',
          'Describe las condiciones del hogar con al menos 20 caracteres.',
        ],
        expectedFragment: /housingType debe tener al menos 3 caracteres.*20 caracteres.*HTTP 400/,
      },
      {
        status: 401,
        expectedFragment: /sesión.*HTTP 401/i,
      },
      {
        status: 403,
        backendMessage:
          'Solo el Responsable Principal del refugio puede evaluar solicitudes de adopción (RF-09, RB-05).',
        expectedFragment: /Responsable Principal.*HTTP 403/,
      },
      {
        status: 404,
        backendMessage: 'Solicitud de adopción no encontrada',
        expectedFragment: /no encontrada.*HTTP 404/i,
      },
      {
        status: 409,
        backendMessage: 'Ya tienes una solicitud activa para esta mascota.',
        expectedFragment: /solicitud activa.*HTTP 409/i,
      },
    ];

    for (const testCase of cases) {
      const { http } = createMockHttp(() => {
        throw makeAxiosError(testCase.status, testCase.backendMessage);
      });
      const client = createAdoptionApplicationsClient(http);

      await assert.rejects(
        () => client.fetchMyAdoptionApplications(),
        (err: unknown) => {
          assert.ok(err instanceof AdoptionApiError);
          assert.equal(err.status, testCase.status);
          assert.match(err.message, testCase.expectedFragment);
          return true;
        }
      );
    }
  });

  it('8. constantes de transición y límites coinciden con backend/src/adoptions/', () => {
    assert.deepEqual(ALLOWED_APPLICATION_TRANSITIONS.PENDIENTE, [
      'EN_REVISION',
      'APROBADA',
      'RECHAZADA',
      'CANCELADA',
    ]);
    assert.deepEqual(ALLOWED_APPLICATION_TRANSITIONS.EN_REVISION, [
      'APROBADA',
      'RECHAZADA',
      'CANCELADA',
    ]);
    assert.deepEqual(ALLOWED_APPLICATION_TRANSITIONS.APROBADA, []);
    assert.deepEqual(ALLOWED_APPLICATION_TRANSITIONS.RECHAZADA, []);
    assert.deepEqual(ALLOWED_APPLICATION_TRANSITIONS.CANCELADA, []);
    assert.equal(ADOPTION_APPLICATION_LIMITS.housingTypeMin, 3);
    assert.equal(ADOPTION_APPLICATION_LIMITS.housingTypeMax, 100);
    assert.equal(ADOPTION_APPLICATION_LIMITS.householdConditionsMin, 20);
    assert.equal(ADOPTION_APPLICATION_LIMITS.followUpNotesMin, 10);
    assert.equal(ADOPTION_APPLICATION_LIMITS.followUpMaxPhotos, 5);
  });
});
