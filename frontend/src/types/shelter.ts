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
  verifiedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  verifications?: ShelterVerificationEvent[];
}

export interface ShelterVerificationEvent {
  id: string;
  previousStatus: ShelterStatus;
  newStatus: ShelterStatus;
  reason?: string | null;
  createdAt: string;
}

/** Usuario tal como lo devuelve el backend (rol global desde PostgreSQL). */
export interface BackendUserSummary {
  id: string;
  email: string;
  role: 'USUARIO' | 'RESCATISTA' | 'ADMINISTRADOR';
  isActive: boolean;
  profile?: { firstName: string; lastName: string; phone?: string | null } | null;
}

export interface ShelterAffiliation {
  id: string;
  shelterId: string;
  rescuerId: string;
  message?: string | null;
  status: AffiliationStatus;
  resolvedAt?: string | null;
  rejectedAt?: string | null;
  withdrawnAt?: string | null;
  createdAt: string;
  shelter?: { id: string; name: string; city: string; state: string; status: ShelterStatus };
  rescuer?: BackendUserSummary;
}

/** Refugio con datos administrativos (GET /admin/shelters). */
export interface AdminShelter extends Shelter {
  owner?: BackendUserSummary;
  verifications?: ShelterVerificationEvent[];
}

export type RescuerRequestStatus = 'PENDIENTE' | 'APROBADA' | 'RECHAZADA' | 'SUSPENDIDA' | 'REVOCADA';

export interface RescuerRequestReview {
  id: string;
  previousStatus: RescuerRequestStatus;
  newStatus: RescuerRequestStatus;
  reason?: string | null;
  createdAt: string;
}

export interface RescuerRequest {
  id: string;
  userId: string;
  phone: string;
  motivation: string;
  experience?: string | null;
  status: RescuerRequestStatus;
  reviewedAt?: string | null;
  createdAt: string;
  reviews?: RescuerRequestReview[];
  user?: BackendUserSummary;
}

export interface CreateRescuerRequestPayload {
  phone: string;
  inePath: string;
  motivation: string;
  experience?: string;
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
