import api from './api';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { createAdoptionApplicationsClient } from './adoptionApplicationsApi';
import {
  AdoptionPet,
  AdoptionsMeta,
  BackendAdoptionPet,
  PetAgeCategory,
  PetSpecies,
  QueryAdoptionsParams,
} from '../types/adoption';
import { INITIAL_ADOPTIONS } from '../data/initialAdoptions';

export {
  ADOPTION_APPLICATION_LIMITS,
  ADOPTION_PHOTO_PATH_REGEX,
  ALLOWED_APPLICATION_TRANSITIONS,
  AdoptionApiError,
  createAdoptionApplicationsClient,
  isValidAdoptionPhotoPath,
  toAdoptionApiError,
  validateFollowUpPhotoPaths,
} from './adoptionApplicationsApi';

export const ADOPTION_PHOTOS_BUCKET = 'adopciones-mascotas';

const DEFAULT_ADOPTION_PHOTOS: Record<PetSpecies, string> = {
  PERRO: 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=800&q=80',
  GATO: 'https://images.unsplash.com/photo-1495360010541-f48722b34f7d?auto=format&fit=crop&w=800&q=80',
  OTRO: 'https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=800&q=80',
};

const AGE_CATEGORY_LABELS: Record<PetAgeCategory, string> = {
  CACHORRO: 'Cachorro',
  JOVEN: 'Joven',
  ADULTO: 'Adulto',
  SENIOR: 'Senior',
};

export interface AdoptionsResponse {
  items: AdoptionPet[];
  total: number;
  meta: AdoptionsMeta;
  source: 'api' | 'demo';
}

/**
 * Resuelve una ruta de foto de adopción (URL directa o ruta del bucket Supabase
 * `adopciones-mascotas/<uid>/<uuid>.ext` definida en backend/src/adoptions/adoption-photos.policy.ts)
 * a una URL utilizable por el navegador.
 */
export function resolveAdoptionPhotoUrl(
  rawPath?: string | null,
  species: PetSpecies = 'PERRO'
): string {
  const trimmed = rawPath?.trim();
  if (!trimmed) {
    return DEFAULT_ADOPTION_PHOTOS[species] || DEFAULT_ADOPTION_PHOTOS.PERRO;
  }

  if (/^(https?:|blob:|data:)/i.test(trimmed)) {
    return trimmed;
  }

  const bucketPrefix = `${ADOPTION_PHOTOS_BUCKET}/`;
  const relativePath = trimmed.startsWith(bucketPrefix)
    ? trimmed.slice(bucketPrefix.length)
    : trimmed;

  if (isSupabaseConfigured()) {
    const { data } = supabase.storage
      .from(ADOPTION_PHOTOS_BUCKET)
      .getPublicUrl(relativePath);
    if (data?.publicUrl) {
      return data.publicUrl;
    }
  }

  return DEFAULT_ADOPTION_PHOTOS[species] || DEFAULT_ADOPTION_PHOTOS.PERRO;
}

/**
 * Formatea la edad de una mascota a partir de `ageMonths` o `ageCategory`.
 */
export function formatAdoptionAge(
  ageMonths?: number | null,
  ageCategory?: PetAgeCategory
): string {
  if (typeof ageMonths === 'number' && ageMonths > 0) {
    if (ageMonths < 12) {
      return `${ageMonths} ${ageMonths === 1 ? 'mes' : 'meses'}`;
    }
    const years = Math.floor(ageMonths / 12);
    const remainingMonths = ageMonths % 12;
    const yearsText = `${years} ${years === 1 ? 'año' : 'años'}`;
    if (remainingMonths === 0) return yearsText;
    if (remainingMonths === 6) return `${yearsText} y medio`;
    return `${yearsText} y ${remainingMonths} ${remainingMonths === 1 ? 'mes' : 'meses'}`;
  }
  if (ageCategory && AGE_CATEGORY_LABELS[ageCategory]) {
    return AGE_CATEGORY_LABELS[ageCategory];
  }
  return 'Edad por confirmar';
}

/**
 * Normaliza una ficha proveniente del backend NestJS (`PUBLIC_ADOPTION_PET_SELECT`)
 * o del catálogo local al contrato `AdoptionPet` consumido por los componentes UI.
 */
export function normalizeAdoptionPet(
  raw: BackendAdoptionPet | AdoptionPet
): AdoptionPet {
  const resolvedPhotos =
    Array.isArray(raw.photoPaths) && raw.photoPaths.length > 0
      ? raw.photoPaths.map((p) => resolveAdoptionPhotoUrl(p, raw.species))
      : [];

  const existingImage =
    'imageUrl' in raw && raw.imageUrl
      ? resolveAdoptionPhotoUrl(raw.imageUrl, raw.species)
      : '';

  const imageUrl =
    existingImage ||
    resolvedPhotos[0] ||
    DEFAULT_ADOPTION_PHOTOS[raw.species] ||
    DEFAULT_ADOPTION_PHOTOS.PERRO;

  const photoPaths = resolvedPhotos.length > 0 ? resolvedPhotos : [imageUrl];

  const shelterName =
    raw.shelter?.name ||
    ('shelterName' in raw && raw.shelterName) ||
    'Refugio Verificado';

  const location =
    raw.shelter?.city && raw.shelter?.state
      ? `${raw.shelter.city}, ${raw.shelter.state}`
      : raw.shelter?.city ||
        ('location' in raw && raw.location) ||
        'Morelia, Michoacán';

  const ageMonths = typeof raw.ageMonths === 'number' ? raw.ageMonths : undefined;
  const ageDisplay =
    ('ageDisplay' in raw && raw.ageDisplay) ||
    ('age' in raw && raw.age) ||
    formatAdoptionAge(ageMonths, raw.ageCategory);

  return {
    id: raw.id,
    shelterId: raw.shelterId || raw.shelter?.id,
    name: raw.name,
    species: raw.species,
    breed: raw.breed?.trim() || 'Mestizo',
    sex: raw.sex,
    size: raw.size,
    ageCategory: raw.ageCategory,
    ageMonths,
    ageDisplay,
    age: ageDisplay,
    description: raw.description,
    photoPaths,
    imageUrl,
    energyLevel: raw.energyLevel,
    handlingLevel: raw.handlingLevel ?? undefined,
    trainingLevel: raw.trainingLevel ?? undefined,
    goodWithPeople: Boolean(raw.goodWithPeople),
    goodWithKids: Boolean(raw.goodWithKids),
    goodWithDogs: Boolean(raw.goodWithDogs),
    goodWithCats: Boolean(raw.goodWithCats),
    apartmentFriendly: Boolean(raw.apartmentFriendly),
    yardRequired: Boolean(raw.yardRequired),
    status: raw.status,
    shelterName,
    location,
    shelter: raw.shelter ?? undefined,
    medicalRecord: raw.medicalRecord ?? undefined,
  };
}

/**
 * Filtra localmente una colección de mascotas en adopción (se usa para texto `search`
 * sobre respuestas del API y para el modo fallback offline/demo).
 */
export function filterAdoptionPetsLocally(
  pets: AdoptionPet[],
  params?: QueryAdoptionsParams
): AdoptionPet[] {
  let filtered = [...pets];

  if (params?.search && params.search.trim()) {
    const q = params.search.trim().toLowerCase();
    filtered = filtered.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.breed.toLowerCase().includes(q) ||
        p.shelterName.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q) ||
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

  if (params?.goodWithPeople) {
    filtered = filtered.filter((p) => p.goodWithPeople === true);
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

  if (params?.dewormed) {
    filtered = filtered.filter((p) => p.medicalRecord?.dewormed === true);
  }

  if (params?.sterilized) {
    filtered = filtered.filter((p) => p.medicalRecord?.sterilized === true);
  }

  if (params?.shelterId) {
    filtered = filtered.filter((p) => p.shelterId === params.shelterId);
  }

  return filtered;
}

/**
 * Consulta el catálogo público de mascotas en adopción con filtros y paginación (RF-05, RNF-05).
 * Consume GET /api/v1/adoptions y normaliza la respuesta real de Prisma/NestJS.
 * Solo utiliza el catálogo demo local cuando el backend no está disponible.
 */
export async function fetchAdoptionPets(
  params?: QueryAdoptionsParams,
  extraLocalPets: AdoptionPet[] = []
): Promise<AdoptionsResponse> {
  const page = params?.page ?? 1;
  const limit = params?.limit ?? 12;

  try {
    const queryPayload: Record<string, unknown> = {
      page,
      limit,
    };
    if (params?.species && params.species !== 'TODOS') queryPayload.species = params.species;
    if (params?.sex && params.sex !== 'TODOS') queryPayload.sex = params.sex;
    if (params?.size && params.size !== 'TODOS') queryPayload.size = params.size;
    if (params?.ageCategory && params.ageCategory !== 'TODOS') {
      queryPayload.ageCategory = params.ageCategory;
    }
    if (params?.energyLevel && params.energyLevel !== 'TODOS') {
      queryPayload.energyLevel = params.energyLevel;
    }
    if (params?.goodWithPeople !== undefined) queryPayload.goodWithPeople = params.goodWithPeople;
    if (params?.goodWithKids !== undefined) queryPayload.goodWithKids = params.goodWithKids;
    if (params?.goodWithDogs !== undefined) queryPayload.goodWithDogs = params.goodWithDogs;
    if (params?.goodWithCats !== undefined) queryPayload.goodWithCats = params.goodWithCats;
    if (params?.apartmentFriendly !== undefined) {
      queryPayload.apartmentFriendly = params.apartmentFriendly;
    }
    if (params?.yardRequired !== undefined) queryPayload.yardRequired = params.yardRequired;
    if (params?.vaccinated !== undefined) queryPayload.vaccinated = params.vaccinated;
    if (params?.dewormed !== undefined) queryPayload.dewormed = params.dewormed;
    if (params?.sterilized !== undefined) queryPayload.sterilized = params.sterilized;
    if (params?.shelterId) queryPayload.shelterId = params.shelterId;

    const response = await api.get<{
      items: BackendAdoptionPet[];
      meta: AdoptionsMeta;
    }>('/adoptions', { params: queryPayload });

    if (response.data && Array.isArray(response.data.items)) {
      let normalized = response.data.items.map(normalizeAdoptionPet);

      // El DTO QueryAdoptionsDto del backend no recibe búsqueda de texto libre,
      // por lo que si el usuario escribió texto se filtra sobre los resultados recibidos.
      if (params?.search && params.search.trim()) {
        normalized = filterAdoptionPetsLocally(normalized, { search: params.search });
        return {
          items: normalized,
          total: normalized.length,
          meta: {
            total: normalized.length,
            page: 1,
            limit,
            totalPages: Math.max(1, Math.ceil(normalized.length / limit)),
          },
          source: 'api',
        };
      }

      const meta: AdoptionsMeta = response.data.meta ?? {
        total: normalized.length,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(normalized.length / limit)),
      };

      return {
        items: normalized,
        total: meta.total,
        meta,
        source: 'api',
      };
    }
  } catch (err: unknown) {
    console.warn(
      'PETLINK: El endpoint backend /adoptions no respondió. Usando catálogo local de demostración:',
      err
    );
  }

  // Fallback cliente sobre mascotas agregadas en sesión + INITIAL_ADOPTIONS
  const mergedMap = new Map<string, AdoptionPet>();
  for (const pet of [...extraLocalPets, ...INITIAL_ADOPTIONS]) {
    if (!mergedMap.has(pet.id)) {
      mergedMap.set(pet.id, normalizeAdoptionPet(pet));
    }
  }

  const filtered = filterAdoptionPetsLocally(Array.from(mergedMap.values()), params);
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * limit;
  const pagedItems = filtered.slice(start, start + limit);

  return {
    items: pagedItems,
    total,
    meta: {
      total,
      page: safePage,
      limit,
      totalPages,
    },
    source: 'demo',
  };
}

/**
 * Consulta la ficha detallada de una mascota en adopción por ID (GET /api/v1/adoptions/:id).
 */
export async function fetchAdoptionPetById(petId: string): Promise<AdoptionPet | null> {
  try {
    const response = await api.get<BackendAdoptionPet>(`/adoptions/${petId}`);
    if (response.data) {
      return normalizeAdoptionPet(response.data);
    }
  } catch {
    const local = INITIAL_ADOPTIONS.find((p) => p.id === petId);
    return local ? normalizeAdoptionPet(local) : null;
  }
  return null;
}

// ─── Solicitudes de Adopción y Seguimiento Postadopción (S4-09) ──────────────

const adoptionApplicationsClient = createAdoptionApplicationsClient(api);

export const applyForAdoption = adoptionApplicationsClient.applyForAdoption;
export const fetchMyAdoptionApplications =
  adoptionApplicationsClient.fetchMyAdoptionApplications;
export const fetchShelterApplications =
  adoptionApplicationsClient.fetchShelterApplications;
export const reviewAdoptionApplication =
  adoptionApplicationsClient.reviewAdoptionApplication;
export const createAdoptionFollowUp =
  adoptionApplicationsClient.createAdoptionFollowUp;
export const fetchAdoptionFollowUps =
  adoptionApplicationsClient.fetchAdoptionFollowUps;
