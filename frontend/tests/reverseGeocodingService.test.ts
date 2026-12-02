import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ReverseGeocodingError,
  createDebouncedReverseGeocoder,
  formatNominatimAddress,
  reverseGeocodeCoordinates,
  type FetchLike,
} from '../src/services/reverseGeocodingService.ts';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe('Geocodificación inversa para publicación de denuncias (reverseGeocodingService)', () => {
  it('1. formatea dirección legible omitiendo número exterior exacto por privacidad', () => {
    const formatted = formatNominatimAddress({
      address: {
        road: 'Av. Francisco I. Madero Poniente',
        neighbourhood: 'Centro Histórico',
        city: 'Morelia',
        state: 'Michoacán',
      } as Record<string, string>,
    });

    assert.equal(
      formatted,
      'Av. Francisco I. Madero Poniente, Centro Histórico, Morelia, Michoacán'
    );
  });

  it('2. usa fallback de display_name limpio cuando address no trae campos estructurados y devuelve null ante error', () => {
    assert.equal(
      formatNominatimAddress({
        display_name: 'Bosque Cuauhtémoc, Morelia, Michoacán, 58000, México',
      }),
      'Bosque Cuauhtémoc, Morelia, Michoacán, México'
    );

    assert.equal(
      formatNominatimAddress({ error: 'Unable to geocode' }),
      null
    );
  });

  it('3. evita solicitudes excesivas (debounce) al mover repetidamente el marcador y reutiliza caché', async () => {
    const calls: string[] = [];
    const mockFetch: FetchLike = async (url) => {
      calls.push(url);
      return {
        ok: true,
        status: 200,
        async json() {
          return {
            address: {
              suburb: 'Chapultepec Norte',
              city: 'Morelia',
              state: 'Michoacán',
            },
          };
        },
      };
    };

    const loadingStates: boolean[] = [];
    const resolved: Array<{ address: string; coords: [number, number] }> = [];
    const errors: string[] = [];
    const cache = new Map<string, string>();

    const geocoder = createDebouncedReverseGeocoder(
      {
        onLoadingChange: (loading) => loadingStates.push(loading),
        onSuccess: (address, coords) => resolved.push({ address, coords }),
        onError: (msg) => errors.push(msg),
      },
      { debounceMs: 40, fetchImpl: mockFetch, cache }
    );

    // Simula arrastrar el marcador 4 veces seguidas antes de soltarlo
    geocoder.request(19.701, -101.191);
    geocoder.request(19.702, -101.192);
    geocoder.request(19.703, -101.193);
    geocoder.request(19.6985, -101.1692);

    await sleep(90);

    assert.equal(calls.length, 1, 'Debe enviar una única consulta tras estabilizar el marcador');
    assert.equal(errors.length, 0);
    assert.equal(resolved.length, 1);
    assert.equal(resolved[0].address, 'Chapultepec Norte, Morelia, Michoacán');
    assert.deepEqual(resolved[0].coords, [19.6985, -101.1692]);
    assert.equal(loadingStates.at(-1), false);

    // Volver a consultar el mismo punto usa caché sin disparar otra petición HTTP
    geocoder.request(19.698501, -101.169201);
    assert.equal(calls.length, 1);
    assert.equal(resolved.length, 2);
  });

  it('4. permite edición manual cancelando solicitudes pendientes sin sobrescribir el texto del usuario', async () => {
    let fetchCalls = 0;
    const slowFetch: FetchLike = async (_url, init) => {
      fetchCalls += 1;
      await new Promise((resolve, reject) => {
        const t = setTimeout(resolve, 80);
        init?.signal?.addEventListener('abort', () => {
          clearTimeout(t);
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });
      return {
        ok: true,
        status: 200,
        async json() {
          return { address: { suburb: 'Las Américas', city: 'Morelia' } };
        },
      };
    };

    let autoCompleted = false;
    const geocoder = createDebouncedReverseGeocoder(
      {
        onLoadingChange: () => undefined,
        onSuccess: () => {
          autoCompleted = true;
        },
        onError: () => {
          autoCompleted = true;
        },
      },
      { debounceMs: 15, fetchImpl: slowFetch, cache: new Map() }
    );

    geocoder.request(19.71, -101.15);
    await sleep(30); // La petición ya está en vuelo
    geocoder.cancel(); // El usuario empieza a editar manualmente la dirección
    await sleep(80);

    assert.equal(fetchCalls, 1);
    assert.equal(autoCompleted, false, 'No debe sobrescribir la edición manual tras cancelar');
  });

  it('5. maneja fallos de red o HTTP conservando las coordenadas seleccionadas', async () => {
    const failingFetch: FetchLike = async () => ({
      ok: false,
      status: 503,
      async json() {
        return {};
      },
    });

    await assert.rejects(
      () =>
        reverseGeocodeCoordinates(19.70595, -101.19498, {
          fetchImpl: failingFetch,
          cache: new Map(),
        }),
      (err: unknown) => err instanceof ReverseGeocodingError
    );

    let capturedError = '';
    let capturedCoords: [number, number] | null = null;
    const geocoder = createDebouncedReverseGeocoder(
      {
        onLoadingChange: () => undefined,
        onSuccess: () => assert.fail('No debía tener éxito'),
        onError: (msg, coords) => {
          capturedError = msg;
          capturedCoords = coords;
        },
      },
      { debounceMs: 15, fetchImpl: failingFetch, cache: new Map() }
    );

    geocoder.request(19.70595, -101.19498);
    await sleep(50);

    assert.match(capturedError, /dirección/i);
    assert.deepEqual(capturedCoords, [19.70595, -101.19498]);
  });
});
