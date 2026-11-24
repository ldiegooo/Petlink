import api from './api';
import {
  Shelter,
  ShelterAffiliation,
  RegisterShelterPayload,
  PublishAdoptionPetPayload,
} from '../types/shelter';
import { AdoptionPet, BackendAdoptionPet } from '../types/adoption';
import { INITIAL_ADOPTIONS } from '../data/initialAdoptions';
import { normalizeAdoptionPet } from './adoptionsService';

/**
 * Datos estáticos predeterminados para demostración del panel de refugio (RF-02, RF-04, RB-02).
 */
export const DEMO_SHELTER: Shelter = {
  id: 'SHELTER-001',
  ownerId: 'USER-OWNER-001',
  name: 'Huellas Amigas Morelia',
  description:
    'Refugio independiente dedicado al rescate, rehabilitación médica y adopción responsable de animales en situación de calle en la zona metropolitana de Morelia.',
  address: 'Calle Allende 450, Centro Histórico',
  city: 'Morelia',
  state: 'Michoacán',
  contactEmail: 'adopciones@huellasamigas.org',
  contactPhone: '443-123-4567',
  websiteUrl: 'https://huellasamigas.org',
  evidencePaths: ['evidencias/acta_constitutiva.pdf', 'evidencias/fotos_instalaciones.jpg'],
  status: 'APROBADO',
  verifiedAt: '2026-11-15T10:00:00.000Z',
  createdAt: '2026-11-01T08:00:00.000Z',
  updatedAt: '2026-11-20T12:00:00.000Z',
};

export const DEMO_AFFILIATIONS: ShelterAffiliation[] = [
  {
    id: 'AFFIL-001',
    shelterId: 'SHELTER-001',
    rescuerId: 'USER-RESC-001',
    message: 'Cuento con 3 años de experiencia en rescate canino y vehículo para traslados de urgencia en Morelia.',
    status: 'PENDIENTE',
    createdAt: '2026-11-21T14:30:00.000Z',
    rescuer: {
      id: 'USER-RESC-001',
      email: 'carlos.rescatista@gmail.com',
      firstName: 'Carlos',
      lastName: 'Mendoza',
      phone: '443-555-0192',
    },
  },
  {
    id: 'AFFIL-002',
    shelterId: 'SHELTER-001',
    rescuerId: 'USER-RESC-002',
    message: 'Apoyo voluntario en hogares temporales felinos y seguimiento de adopciones.',
    status: 'APROBADA',
    resolvedAt: '2026-11-20T16:00:00.000Z',
    createdAt: '2026-11-18T09:15:00.000Z',
    rescuer: {
      id: 'USER-RESC-002',
      email: 'valeria.rescate@outlook.com',
      firstName: 'Valeria',
      lastName: 'Gómez',
      phone: '443-555-0348',
    },
  },
];

/**
 * Registra una nueva solicitud de refugio (RF-02).
 */
export async function registerShelter(payload: RegisterShelterPayload): Promise<Shelter> {
  try {
    const response = await api.post<Shelter>('/shelters/register', payload);
    return response.data;
  } catch (err: unknown) {
    console.warn('PETLINK: Solicitud de registro en modo demo:', err);
    return {
      id: `SHELTER-${Date.now().toString().slice(-4)}`,
      ownerId: 'CURRENT-USER',
      name: payload.name,
      description: payload.description,
      address: payload.address,
      city: payload.city || 'Morelia',
      state: payload.state || 'Michoacán',
      contactEmail: payload.contactEmail,
      contactPhone: payload.contactPhone,
      websiteUrl: payload.websiteUrl,
      evidencePaths: payload.evidencePaths || [],
      status: 'PENDIENTE',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }
}

/**
 * Consulta los refugios pertenecientes al usuario actual (RF-02).
 */
export async function fetchMyShelters(): Promise<Shelter[]> {
  try {
    const response = await api.get<Shelter[]>('/shelters/mine');
    if (Array.isArray(response.data) && response.data.length > 0) {
      return response.data;
    }
  } catch (err: unknown) {
    console.warn('PETLINK: Consultando refugios propios en modo demo:', err);
  }
  return [DEMO_SHELTER];
}

/**
 * Consulta la lista de solicitudes de afiliación para el refugio (RF-28, RB-02).
 */
export async function fetchShelterAffiliations(shelterId: string): Promise<ShelterAffiliation[]> {
  try {
    const response = await api.get<ShelterAffiliation[]>(`/shelters/${shelterId}/affiliations`);
    if (Array.isArray(response.data)) {
      return response.data;
    }
  } catch (err: unknown) {
    console.warn('PETLINK: Consultando afiliaciones en modo demo:', err);
  }
  return DEMO_AFFILIATIONS.filter((a) => a.shelterId === shelterId || shelterId === 'SHELTER-001');
}

/**
 * Aprueba, rechaza o revoca una solicitud de afiliación de rescatista (RF-28, RB-04).
 */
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
  } catch (err: unknown) {
    console.warn('PETLINK: Revisión de afiliación en modo demo:', err);
    return {
      id: affiliationId,
      shelterId,
      rescuerId: 'USER-RESC-DEMO',
      status,
      resolvedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
  }
}

/**
 * Publica una mascota en adopción vinculada a un refugio verificado (RF-04, RB-02).
 */
export async function publishAdoptionPet(payload: PublishAdoptionPetPayload): Promise<AdoptionPet> {
  try {
    const response = await api.post<BackendAdoptionPet>('/adoptions', payload);
    return normalizeAdoptionPet(response.data);
  } catch (err: unknown) {
    console.warn('PETLINK: Publicación de adopción en modo demo:', err);
    return normalizeAdoptionPet({
      id: `ADOPT-${Date.now().toString().slice(-4)}`,
      shelterId: payload.shelterId,
      name: payload.name,
      species: payload.species,
      breed: payload.breed || 'Mestizo',
      sex: payload.sex,
      size: payload.size,
      ageCategory: payload.ageCategory,
      ageMonths: payload.ageMonths,
      description: payload.description,
      photoPaths: payload.photoPaths,
      imageUrl: payload.photoPaths[0] || '',
      energyLevel: payload.energyLevel,
      handlingLevel: payload.handlingLevel,
      trainingLevel: payload.trainingLevel,
      goodWithPeople: payload.goodWithPeople,
      goodWithKids: payload.goodWithKids,
      goodWithDogs: payload.goodWithDogs,
      goodWithCats: payload.goodWithCats,
      apartmentFriendly: payload.apartmentFriendly,
      yardRequired: payload.yardRequired,
      status: 'DISPONIBLE',
      shelterName: 'Huellas Amigas Morelia',
      location: 'Morelia, Michoacán',
      medicalRecord: payload.medicalRecord,
    });
  }
}

/**
 * Consulta el inventario de adopciones de un refugio (RF-04).
 */
export async function fetchShelterAdoptionPets(shelterId: string): Promise<AdoptionPet[]> {
  try {
    const response = await api.get<BackendAdoptionPet[]>(`/shelters/${shelterId}/adoptions`);
    if (Array.isArray(response.data)) {
      return response.data.map(normalizeAdoptionPet);
    }
  } catch {
    // Modo demo: filtrar de INITIAL_ADOPTIONS
  }
  return INITIAL_ADOPTIONS.map(normalizeAdoptionPet);
}
