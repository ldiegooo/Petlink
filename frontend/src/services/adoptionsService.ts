import api from './api';
import { AdoptionPet, QueryAdoptionsParams } from '../types/adoption';
import { INITIAL_ADOPTIONS } from '../data/initialAdoptions';

export interface AdoptionsResponse {
  items: AdoptionPet[];
  total: number;
}

/**
 * Consulta el catálogo público de mascotas en adopción con filtros y paginación (RF-05, RNF-05).
 * Implementa fallback inteligente con el catálogo estático enriquecido para demostración ininterrumpida.
 */
export async function fetchAdoptionPets(
  params?: QueryAdoptionsParams
): Promise<AdoptionsResponse> {
  try {
    const queryPayload: Record<string, unknown> = {};
    if (params?.species && params.species !== 'TODOS') queryPayload.species = params.species;
    if (params?.sex && params.sex !== 'TODOS') queryPayload.sex = params.sex;
    if (params?.size && params.size !== 'TODOS') queryPayload.size = params.size;
    if (params?.ageCategory && params.ageCategory !== 'TODOS') queryPayload.ageCategory = params.ageCategory;
    if (params?.energyLevel && params.energyLevel !== 'TODOS') queryPayload.energyLevel = params.energyLevel;
    if (params?.goodWithKids !== undefined) queryPayload.goodWithKids = params.goodWithKids;
    if (params?.goodWithDogs !== undefined) queryPayload.goodWithDogs = params.goodWithDogs;
    if (params?.goodWithCats !== undefined) queryPayload.goodWithCats = params.goodWithCats;
    if (params?.apartmentFriendly !== undefined) queryPayload.apartmentFriendly = params.apartmentFriendly;
    if (params?.yardRequired !== undefined) queryPayload.yardRequired = params.yardRequired;
    if (params?.vaccinated !== undefined) queryPayload.vaccinated = params.vaccinated;
    if (params?.sterilized !== undefined) queryPayload.sterilized = params.sterilized;

    const response = await api.get<{
      items: AdoptionPet[];
      meta: { total: number };
    }>('/adoptions', { params: queryPayload });

    if (response.data && Array.isArray(response.data.items) && response.data.items.length > 0) {
      return {
        items: response.data.items,
        total: response.data.meta.total,
      };
    }
  } catch (err: unknown) {
    console.warn('PETLINK: El endpoint backend /adoptions no respondió. Filtrando catálogo local:', err);
  }

  // Fallback con filtrado cliente sobre INITIAL_ADOPTIONS
  let filtered = [...INITIAL_ADOPTIONS];

  if (params?.search && params.search.trim()) {
    const q = params.search.trim().toLowerCase();
    filtered = filtered.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.breed.toLowerCase().includes(q) ||
        p.shelterName.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }

  if (params?.species && params.species !== 'TODOS') {
    filtered = filtered.filter((p) => p.species === params.species);
  }

  if (params?.sex && params.sex !== 'TODOS') {
    filtered = filtered.filter((p) => p.sex === params.sex);
  }

  if (params?.size && params.size !== 'TODOS') {
    filtered = filtered.filter((p) => p.size === params.size);
  }

  if (params?.ageCategory && params.ageCategory !== 'TODOS') {
    filtered = filtered.filter((p) => p.ageCategory === params.ageCategory);
  }

  if (params?.energyLevel && params.energyLevel !== 'TODOS') {
    filtered = filtered.filter((p) => p.energyLevel === params.energyLevel);
  }

  if (params?.goodWithKids) {
    filtered = filtered.filter((p) => p.goodWithKids === true);
  }

  if (params?.goodWithDogs) {
    filtered = filtered.filter((p) => p.goodWithDogs === true);
  }

  if (params?.goodWithCats) {
    filtered = filtered.filter((p) => p.goodWithCats === true);
  }

  if (params?.apartmentFriendly) {
    filtered = filtered.filter((p) => p.apartmentFriendly === true);
  }

  if (params?.yardRequired) {
    filtered = filtered.filter((p) => p.yardRequired === true);
  }

  if (params?.vaccinated) {
    filtered = filtered.filter((p) => p.medicalRecord?.vaccinated === true);
  }

  if (params?.sterilized) {
    filtered = filtered.filter((p) => p.medicalRecord?.sterilized === true);
  }

  return {
    items: filtered,
    total: filtered.length,
  };
}

/**
 * Consulta la ficha detallada de una mascota en adopción por ID.
 */
export async function fetchAdoptionPetById(petId: string): Promise<AdoptionPet | null> {
  try {
    const response = await api.get<AdoptionPet>(`/adoptions/${petId}`);
    return response.data;
  } catch {
    const local = INITIAL_ADOPTIONS.find((p) => p.id === petId);
    return local || null;
  }
}
