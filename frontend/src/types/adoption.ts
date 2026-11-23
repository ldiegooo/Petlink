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
  vaccinated: boolean;
  vaccinationDetails?: string;
  dewormed: boolean;
  dewormingDetails?: string;
  sterilized: boolean;
  healthConditions?: string;
  specialCare?: string;
}

export interface ShelterSummary {
  id: string;
  name: string;
  city: string;
  state: string;
  contactEmail?: string;
  contactPhone?: string;
  websiteUrl?: string;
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

export interface QueryAdoptionsParams {
  species?: PetSpecies | 'TODOS';
  sex?: PetSex | 'TODOS';
  size?: PetSize | 'TODOS';
  ageCategory?: PetAgeCategory | 'TODOS';
  energyLevel?: EnergyLevel | 'TODOS';
  goodWithKids?: boolean;
  goodWithDogs?: boolean;
  goodWithCats?: boolean;
  apartmentFriendly?: boolean;
  yardRequired?: boolean;
  vaccinated?: boolean;
  dewormed?: boolean;
  sterilized?: boolean;
  search?: string;
}
