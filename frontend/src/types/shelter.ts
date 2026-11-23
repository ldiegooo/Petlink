/**
 * Tipos de datos para el módulo de Refugios y Afiliaciones (RF-02, RF-03, RF-04, RF-28, RB-01, RB-02, RB-04).
 * Cumple con el modelo Shelter, ShelterAffiliation y AdoptionPet en PostgreSQL / Prisma.
 */

import { PetSpecies, PetSex, PetSize, PetAgeCategory, EnergyLevel, HandlingLevel, TrainingLevel } from './adoption';

export type ShelterStatus = 'PENDIENTE' | 'APROBADO' | 'RECHAZADO' | 'SUSPENDIDO';

export type AffiliationStatus = 'PENDIENTE' | 'APROBADA' | 'RECHAZADA' | 'REVOCADA' | 'RETIRADA';

export interface Shelter {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  address: string;
  city: string;
  state: string;
  contactEmail: string;
  contactPhone: string;
  websiteUrl?: string;
  evidencePaths: string[];
  status: ShelterStatus;
  verifiedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RescuerProfileSummary {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  avatarUrl?: string;
}

export interface ShelterAffiliation {
  id: string;
  shelterId: string;
  rescuerId: string;
  message?: string;
  status: AffiliationStatus;
  resolvedAt?: string;
  rejectedAt?: string;
  createdAt: string;
  rescuer?: RescuerProfileSummary;
}

export interface RegisterShelterPayload {
  name: string;
  description: string;
  address: string;
  city?: string;
  state?: string;
  contactEmail: string;
  contactPhone: string;
  websiteUrl?: string;
  evidencePaths?: string[];
}

export interface PublishAdoptionPetPayload {
  shelterId: string;
  name: string;
  species: PetSpecies;
  breed?: string;
  sex: PetSex;
  size: PetSize;
  ageCategory: PetAgeCategory;
  ageMonths?: number;
  description: string;
  photoPaths: string[];
  energyLevel: EnergyLevel;
  handlingLevel?: HandlingLevel;
  trainingLevel?: TrainingLevel;
  goodWithPeople: boolean;
  goodWithKids: boolean;
  goodWithDogs: boolean;
  goodWithCats: boolean;
  apartmentFriendly: boolean;
  yardRequired: boolean;
  medicalRecord: {
    vaccinated: boolean;
    vaccinationDetails?: string;
    dewormed: boolean;
    dewormingDetails?: string;
    sterilized: boolean;
    healthConditions?: string;
    specialCare?: string;
  };
}
