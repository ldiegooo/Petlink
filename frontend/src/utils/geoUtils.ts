/**
 * Utilidades geoespaciales y de geolocalización para PETLINK.
 * Cumple con RNF-11, RB-07, RB-11 (Privacidad, Geolocation API y OpenStreetMap + Leaflet).
 */

export interface Coordinates {
  lat: number;
  lng: number;
}

/**
 * Coordenadas de referencia inicial (Centro de Morelia, Michoacán).
 */
export const DEFAULT_MAP_CENTER: [number, number] = [19.70595, -101.19498];
export const DEFAULT_MAP_ZOOM = 13;

/**
 * Radio de visualización aproximada en metros para proteger domicilios exactos (RNF-11, RB-11).
 */
export const PRIVACY_RADIUS_METERS = 300;

/**
 * Aplica un desplazamiento (offset) ligero y controlado a las coordenadas
 * para evitar la identificación exacta de residencias privadas en vistas públicas.
 */
export function applyPrivacyOffset(
  lat: number,
  lng: number,
  seed: string = 'petlink-default-seed'
): Coordinates {
  // Generación determinista para que un mismo reporte siempre se ubique en el mismo círculo aproximado
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  
  // Rango aproximado entre 100m y 250m en grados (~0.001 - 0.0025 deg)
  const angle = Math.abs(hash % 360) * (Math.PI / 180);
  const distanceDeg = 0.0012 + ((Math.abs(hash) % 1000) / 1000) * 0.0012;

  const offsetLat = distanceDeg * Math.cos(angle);
  const offsetLng = distanceDeg * Math.sin(angle);

  return {
    lat: Number((lat + offsetLat).toFixed(6)),
    lng: Number((lng + offsetLng).toFixed(6)),
  };
}

/**
 * Obtiene la posición geográfica actual del usuario mediante la Geolocation API nativa del navegador.
 * Libre de costos de licenciamiento (alternativa a Google Maps).
 */
export function getUserLocation(): Promise<Coordinates> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('La geolocalización no está soportada por tu navegador.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
      },
      (error) => {
        switch (error.code) {
          case error.PERMISSION_DENIED:
            reject(new Error('Permiso de ubicación denegado por el usuario.'));
            break;
          case error.POSITION_UNAVAILABLE:
            reject(new Error('La información de ubicación no está disponible en este momento.'));
            break;
          case error.TIMEOUT:
            reject(new Error('Se agotó el tiempo de espera para obtener la ubicación.'));
            break;
          default:
            reject(new Error('Ocurrió un error inesperado al consultar la ubicación.'));
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      }
    );
  });
}
