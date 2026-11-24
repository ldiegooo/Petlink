/**
 * Tipos de datos para el Catálogo de Adopciones y Ficha Médica (RF-04 a RF-07, RNF-05).
 * Mapea las entidades AdoptionPet y MedicalRecord del esquema relacional Prisma / PostgreSQL.
 */

export type PetSpecies = 'PERRO' | 'GATO' | 'OTRO';
export type PetSex = 'MACHO' | 'HEMBRA';
export type PetSize = 'PEQUENO' | 'MEDIANO' | 'GRANDE';
export type PetAgeCategory = 'CACHORRO' | 'JOVEN' | 'ADULTO' | 'SENIOR';
export type EnergyLevel = 'BAJO' | 'MEDIO' | 'ALTO';
export type HandlingLevel = 'FACIL' | 'MODERADO' | 'REQUIERE_EXPERIENCIA';
export type TrainingLevel = 'NINGUNO' | 'BASICO' | 'AVANZADO';
export type AdoptionPetStatus = 'DISPONIBLE' | 'EN_PROCESO' | 'ADOPTADO' | 'PAUSADO';

export interface MedicalRecordInfo {
  id?: string;
  petId?: string;
  vaccinated: boolean;
  vaccinationDetails?: string | null;
  dewormed: boolean;
  dewormingDetails?: string | null;
  sterilized: boolean;
  healthConditions?: string | null;
  specialCare?: string | null;
  updatedAt?: string;
}

export interface ShelterSummary {
  id: string;
  name: string;
  city: string;
  state: string;
  contactEmail?: string | null;
  contactPhone?: string | null;
  websiteUrl?: string | null;
  verifiedAt?: string | null;
}

/**
 * Forma exacta devuelta por GET /api/v1/adoptions y GET /api/v1/adoptions/:id
 * (PUBLIC_ADOPTION_PET_SELECT en NestJS).
 */
export interface BackendAdoptionPet {
  id: string;
  shelterId: string;
  name: string;
  species: PetSpecies;
  breed?: string | null;
  sex: PetSex;
  size: PetSize;
  ageCategory: PetAgeCategory;
  ageMonths?: number | null;
  description: string;
  photoPaths: string[];
  energyLevel: EnergyLevel;
  handlingLevel?: HandlingLevel | null;
  trainingLevel?: TrainingLevel | null;
  goodWithPeople: boolean;
  goodWithKids: boolean;
  goodWithDogs: boolean;
  goodWithCats: boolean;
  apartmentFriendly: boolean;
  yardRequired: boolean;
  status: AdoptionPetStatus;
  createdAt?: string;
  updatedAt?: string;
  shelter?: ShelterSummary | null;
  medicalRecord?: MedicalRecordInfo | null;
}

export interface AdoptionPet {
  id: string;
  shelterId?: string;
  name: string;
  species: PetSpecies;
  breed: string;
  sex: PetSex;
  size: PetSize;
  ageCategory: PetAgeCategory;
  ageMonths?: number;
  ageDisplay?: string; // Ej. "2 años", "1 año"
  description: string;
  photoPaths: string[];
  imageUrl: string;
  energyLevel: EnergyLevel;
  handlingLevel?: HandlingLevel;
  trainingLevel?: TrainingLevel;
  goodWithPeople: boolean;
  goodWithKids: boolean;
  goodWithDogs: boolean;
  goodWithCats: boolean;
  apartmentFriendly: boolean;
  yardRequired: boolean;
  status: AdoptionPetStatus;
  shelterName: string;
  location: string;
  shelter?: ShelterSummary;
  medicalRecord?: MedicalRecordInfo;

  // Campos de compatibilidad visual rápida heredados
  age?: string;
  sizeOrTag?: string;
}

export interface AdoptionsMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface QueryAdoptionsParams {
  species?: PetSpecies | 'TODOS';
  sex?: PetSex | 'TODOS';
  size?: PetSize | 'TODOS';
  ageCategory?: PetAgeCategory | 'TODOS';
  energyLevel?: EnergyLevel | 'TODOS';
  goodWithPeople?: boolean;
  goodWithKids?: boolean;
  goodWithDogs?: boolean;
  goodWithCats?: boolean;
  apartmentFriendly?: boolean;
  yardRequired?: boolean;
  vaccinated?: boolean;
  dewormed?: boolean;
  sterilized?: boolean;
  shelterId?: string;
  search?: string;
  page?: number;
  limit?: number;
}
