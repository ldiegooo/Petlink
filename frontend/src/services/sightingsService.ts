import api from './api';
import { createSightingsClient } from './sightingsApi';

export {
  SightingApiError,
  createSightingsClient,
  toSightingApiError,
} from './sightingsApi';

const sightingsClient = createSightingsClient(api);

/**
 * Registra un avistamiento comunitario real en el backend (POST /api/v1/sightings).
 * Propaga cualquier error HTTP o de red sin fabricar registros locales falsos.
 */
export const createSighting = sightingsClient.createSighting;

/**
 * Consulta los avistamientos registrados para un reporte específico.
 */
export const fetchSightingsByReport = sightingsClient.fetchSightingsByReport;

/**
 * Consulta en una sola petición los avistamientos públicos con estadoRevision === 'VALIDADO'.
 */
export const fetchValidatedSightingsForMap =
  sightingsClient.fetchValidatedSightingsForMap;
