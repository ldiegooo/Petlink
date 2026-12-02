/**
 * Servicio desacoplado de geocodificación inversa sobre OpenStreetMap (Nominatim).
 * Aprovecha la arquitectura aprobada (OpenStreetMap + Leaflet) sin añadir dependencias.
 * Protege la privacidad omitiendo números exteriores exactos de domicilios particulares.
 */

export interface NominatimAddressDetails {
  road?: string;
  pedestrian?: string;
  footway?: string;
  path?: string;
  neighbourhood?: string;
  suburb?: string;
  quarter?: string;
  residential?: string;
  borough?: string;
  city_district?: string;
  village?: string;
  town?: string;
  city?: string;
  municipality?: string;
  county?: string;
  state?: string;
}

export interface NominatimReverseResponse {
  name?: string;
  display_name?: string;
  error?: string;
  address?: NominatimAddressDetails;
}

export class ReverseGeocodingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ReverseGeocodingError';
  }
}

export type FetchLike = (
  input: string,
  init?: RequestInit
) => Promise<{
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}>;

export const DEFAULT_REVERSE_GEOCODE_DEBOUNCE_MS = 600;
export const DEFAULT_REVERSE_GEOCODE_TIMEOUT_MS = 8000;

function isValidCoordinatePair(lat: number, lng: number): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function buildCacheKey(lat: number, lng: number): string {
  return `${lat.toFixed(5)},${lng.toFixed(5)}`;
}

/**
 * Construye una dirección legible y segura (sin número exterior exacto) a partir de Nominatim.
 */
export function formatNominatimAddress(payload: NominatimReverseResponse): string | null {
  if (!payload || typeof payload !== 'object' || payload.error) {
    return null;
  }

  const addr = payload.address;
  const segments: string[] = [];

  const pushUnique = (value?: string) => {
    const trimmed = value?.trim();
    if (!trimmed) return;
    const exists = segments.some(
      (existing) => existing.toLowerCase() === trimmed.toLowerCase()
    );
    if (!exists) {
      segments.push(trimmed);
    }
  };

  if (addr) {
    const street = addr.road || addr.pedestrian || addr.footway || addr.path;
    const zone =
      addr.neighbourhood ||
      addr.suburb ||
      addr.quarter ||
      addr.residential ||
      addr.borough ||
      addr.city_district ||
      addr.village;
    const locality = addr.city || addr.town || addr.municipality || addr.county;
    const state = addr.state;

    pushUnique(street);
    pushUnique(zone);
    pushUnique(locality);
    pushUnique(state);
  }

  if (segments.length > 0) {
    return segments.join(', ');
  }

  if (payload.name && payload.name.trim()) {
    return payload.name.trim();
  }

  if (payload.display_name && payload.display_name.trim()) {
    const rawParts = payload.display_name
      .split(',')
      .map((p) => p.trim())
      .filter((p) => p.length > 0 && !/^\d{4,6}$/.test(p));
    if (rawParts.length > 0) {
      return rawParts.slice(0, 4).join(', ');
    }
  }

  return null;
}

export interface ReverseGeocodeOptions {
  signal?: AbortSignal;
  fetchImpl?: FetchLike;
  timeoutMs?: number;
  cache?: Map<string, string>;
}

const sharedAddressCache = new Map<string, string>();

/**
 * Consulta puntualmente la dirección aproximada correspondiente a `[lat, lng]`.
 */
export async function reverseGeocodeCoordinates(
  lat: number,
  lng: number,
  options: ReverseGeocodeOptions = {}
): Promise<string> {
  if (!isValidCoordinatePair(lat, lng)) {
    throw new ReverseGeocodingError('Las coordenadas seleccionadas no son válidas.');
  }

  const cache = options.cache ?? sharedAddressCache;
  const cacheKey = buildCacheKey(lat, lng);
  const cached = cache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const fetchFn: FetchLike | undefined =
    options.fetchImpl ?? (typeof fetch === 'function' ? (fetch as unknown as FetchLike) : undefined);

  if (!fetchFn) {
    throw new ReverseGeocodingError('El servicio de geocodificación no está disponible en este entorno.');
  }

  const timeoutController = new AbortController();
  const timeoutMs = options.timeoutMs ?? DEFAULT_REVERSE_GEOCODE_TIMEOUT_MS;
  const timer = setTimeout(() => timeoutController.abort(), timeoutMs);

  const onExternalAbort = () => timeoutController.abort();
  if (options.signal) {
    if (options.signal.aborted) {
      clearTimeout(timer);
      throw new DOMException('Aborted', 'AbortError');
    }
    options.signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
    lat.toFixed(6)
  )}&lon=${encodeURIComponent(lng.toFixed(6))}&zoom=17&addressdetails=1`;

  try {
    const response = await fetchFn(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'Accept-Language': 'es',
      },
      signal: timeoutController.signal,
    });

    if (!response.ok) {
      throw new ReverseGeocodingError(
        response.status === 429
          ? 'El servicio de mapas recibió demasiadas consultas seguidas. Puedes escribir la dirección manualmente.'
          : 'No fue posible consultar la dirección para este punto del mapa.'
      );
    }

    const data = (await response.json()) as NominatimReverseResponse;
    const formatted = formatNominatimAddress(data);
    if (!formatted) {
      throw new ReverseGeocodingError(
        'No se encontró una dirección registrada para el punto seleccionado. Puedes escribir una referencia manualmente.'
      );
    }

    cache.set(cacheKey, formatted);
    return formatted;
  } catch (err) {
    if (options.signal?.aborted) {
      throw err;
    }
    if (err instanceof ReverseGeocodingError) {
      throw err;
    }
    throw new ReverseGeocodingError(
      'No se pudo obtener automáticamente la dirección. Las coordenadas se conservaron; ingrésala manualmente.'
    );
  } finally {
    clearTimeout(timer);
    if (options.signal) {
      options.signal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export interface DebouncedReverseGeocoderCallbacks {
  onLoadingChange: (loading: boolean) => void;
  onSuccess: (address: string, coords: [number, number]) => void;
  onError: (message: string, coords: [number, number]) => void;
}

export interface DebouncedReverseGeocoderConfig {
  debounceMs?: number;
  timeoutMs?: number;
  fetchImpl?: FetchLike;
  cache?: Map<string, string>;
}

export interface DebouncedReverseGeocoder {
  request: (lat: number, lng: number) => void;
  cancel: () => void;
}

/**
 * Controlador con debounce y cancelación automática para evitar solicitudes excesivas
 * cuando el usuario mueve o arrastra repetidamente el marcador del mapa.
 */
export function createDebouncedReverseGeocoder(
  callbacks: DebouncedReverseGeocoderCallbacks,
  config: DebouncedReverseGeocoderConfig = {}
): DebouncedReverseGeocoder {
  const debounceMs = config.debounceMs ?? DEFAULT_REVERSE_GEOCODE_DEBOUNCE_MS;
  const cache = config.cache ?? sharedAddressCache;

  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let activeAbortController: AbortController | null = null;
  let sequenceId = 0;

  const cancel = () => {
    sequenceId += 1;
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    if (activeAbortController) {
      activeAbortController.abort();
      activeAbortController = null;
    }
    callbacks.onLoadingChange(false);
  };

  const request = (lat: number, lng: number) => {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    if (activeAbortController) {
      activeAbortController.abort();
      activeAbortController = null;
    }

    const currentSeq = ++sequenceId;
    const coords: [number, number] = [lat, lng];

    // Si ya está en caché, resolvemos sin esperar a la red ni disparar peticiones adicionales
    if (isValidCoordinatePair(lat, lng)) {
      const cached = cache.get(buildCacheKey(lat, lng));
      if (cached) {
        callbacks.onLoadingChange(false);
        callbacks.onSuccess(cached, coords);
        return;
      }
    }

    callbacks.onLoadingChange(true);

    debounceTimer = setTimeout(async () => {
      debounceTimer = null;
      const controller = new AbortController();
      activeAbortController = controller;

      try {
        const address = await reverseGeocodeCoordinates(lat, lng, {
          signal: controller.signal,
          fetchImpl: config.fetchImpl,
          timeoutMs: config.timeoutMs,
          cache,
        });

        if (currentSeq !== sequenceId) return;
        activeAbortController = null;
        callbacks.onLoadingChange(false);
        callbacks.onSuccess(address, coords);
      } catch (err) {
        if (currentSeq !== sequenceId || controller.signal.aborted) return;
        activeAbortController = null;
        callbacks.onLoadingChange(false);
        const message =
          err instanceof ReverseGeocodingError
            ? err.message
            : 'No se pudo obtener automáticamente la dirección. Puedes escribirla manualmente.';
        callbacks.onError(message, coords);
      }
    }, debounceMs);
  };

  return { request, cancel };
}
