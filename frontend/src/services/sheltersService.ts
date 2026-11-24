import api, { describeApiError } from './api';
import {
  Shelter,
  ShelterAffiliation,
  RegisterShelterPayload,
  PublishAdoptionPetPayload,
} from '../types/shelter';
import { AdoptionPet, BackendAdoptionPet } from '../types/adoption';
import { normalizeAdoptionPet } from './adoptionsService';

/**
 * Errores de la API de refugios con mensaje legible. Antes cada fallo se
 * convertía en un "éxito" con datos de demostración (refugio predeterminado),
 * ocultando que nada se guardaba en PostgreSQL.
 */
function fail(err: unknown, fallback: string): never {
  throw new Error(describeApiError(err, fallback));
}

/** Registra una nueva solicitud de refugio (RF-02). Queda en estado PENDIENTE. */
export async function registerShelter(payload: RegisterShelterPayload): Promise<Shelter> {
  try {
    const response = await api.post<Shelter>('/shelters/register', payload);
    return response.data;
  } catch (err) {
    fail(err, 'No se pudo enviar la solicitud de registro del refugio.');
  }
}

/** Refugios del usuario actual, con su estado de verificación (RF-02). */
export async function fetchMyShelters(): Promise<Shelter[]> {
  try {
    const response = await api.get<Shelter[]>('/shelters/mine');
    return Array.isArray(response.data) ? response.data : [];
  } catch (err) {
    fail(err, 'No se pudieron consultar tus refugios.');
  }
}

/** Refugios verificados (APROBADO) visibles para todos. */
export async function fetchPublicShelters(): Promise<Shelter[]> {
  try {
    const response = await api.get<Shelter[]>('/shelters');
    return Array.isArray(response.data) ? response.data : [];
  } catch (err) {
    fail(err, 'No se pudieron consultar los refugios.');
  }
}

/** Afiliaciones de un refugio: solo su responsable o un ADMINISTRADOR (RF-28, RB-02). */
export async function fetchShelterAffiliations(shelterId: string): Promise<ShelterAffiliation[]> {
  try {
    const response = await api.get<ShelterAffiliation[]>(`/shelters/${shelterId}/affiliations`);
    return Array.isArray(response.data) ? response.data : [];
  } catch (err) {
    fail(err, 'No se pudieron consultar las afiliaciones del refugio.');
  }
}

/** Aprueba, rechaza o revoca una afiliación (solo el responsable del refugio; RF-28, RB-04). */
export async function reviewShelterAffiliation(
  shelterId: string,
  affiliationId: string,
  status: 'APROBADA' | 'RECHAZADA' | 'REVOCADA',
  reason?: string
): Promise<ShelterAffiliation> {
  try {
    const response = await api.patch<ShelterAffiliation>(
      `/shelters/${shelterId}/affiliations/${affiliationId}`,
      { status, reason }
    );
    return response.data;
  } catch (err) {
    fail(err, 'No se pudo actualizar la afiliación.');
  }
}

/** Publica una mascota en adopción de un refugio APROBADO (RF-04, RB-02). */
export async function publishAdoptionPet(payload: PublishAdoptionPetPayload): Promise<AdoptionPet> {
  try {
    const response = await api.post<BackendAdoptionPet>('/adoptions', payload);
    return normalizeAdoptionPet(response.data);
  } catch (err) {
    fail(err, 'No se pudo publicar la mascota en adopción.');
  }
}

/** Inventario de adopciones de un refugio (responsable o ADMINISTRADOR; RF-04). */
export async function fetchShelterAdoptionPets(shelterId: string): Promise<AdoptionPet[]> {
  try {
    const response = await api.get<BackendAdoptionPet[]>(`/shelters/${shelterId}/adoptions`);
    return Array.isArray(response.data) ? response.data.map(normalizeAdoptionPet) : [];
  } catch (err) {
    fail(err, 'No se pudo consultar el inventario de adopciones.');
  }
}

// ─── Rescatista: afiliaciones propias ──────────────────────────────────────

/** Afiliaciones del rescatista autenticado (RF-28). */
export async function fetchMyAffiliations(): Promise<ShelterAffiliation[]> {
  try {
    const response = await api.get<ShelterAffiliation[]>('/shelters/affiliations/mine');
    return Array.isArray(response.data) ? response.data : [];
  } catch (err) {
    fail(err, 'No se pudieron consultar tus afiliaciones.');
  }
}

/** Solicita afiliarse a un refugio APROBADO. Requiere rol RESCATISTA (backend). */
export async function requestAffiliation(shelterId: string, message?: string): Promise<ShelterAffiliation> {
  try {
    const response = await api.post<ShelterAffiliation>(`/shelters/${shelterId}/affiliations`, {
      message: message?.trim() || undefined,
    });
    return response.data;
  } catch (err) {
    fail(err, 'No se pudo solicitar la afiliación.');
  }
}

/** Retira la afiliación propia a un refugio. */
export async function withdrawMyAffiliation(shelterId: string): Promise<void> {
  try {
    await api.delete(`/shelters/${shelterId}/affiliations/me`);
  } catch (err) {
    fail(err, 'No se pudo retirar la afiliación.');
  }
}
