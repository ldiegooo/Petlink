import api, { describeApiError } from './api';
import type { CreateRescuerRequestPayload, RescuerRequest } from '../types/shelter';

/** Solicitud del rol RESCATISTA (RF-25). El INE debe subirse antes a rescuers-ine/<uid>/. */
export async function createRescuerRequest(payload: CreateRescuerRequestPayload): Promise<RescuerRequest> {
  try {
    const response = await api.post<RescuerRequest>('/rescuers/request', payload);
    return response.data;
  } catch (err) {
    throw new Error(describeApiError(err, 'No se pudo enviar la solicitud de rescatista.'));
  }
}

/** Historial propio de solicitudes de rescatista (sin la ruta del INE). */
export async function fetchMyRescuerRequests(): Promise<RescuerRequest[]> {
  try {
    const response = await api.get<RescuerRequest[]>('/rescuers/requests/mine');
    return Array.isArray(response.data) ? response.data : [];
  } catch (err) {
    throw new Error(describeApiError(err, 'No se pudieron consultar tus solicitudes de rescatista.'));
  }
}
