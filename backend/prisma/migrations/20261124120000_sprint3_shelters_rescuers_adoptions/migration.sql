-- ============================================================================
-- PETLINK — Sprint 3: refugios, verificación, rescatistas, afiliaciones y adopciones
-- ============================================================================
-- Generada con `prisma migrate diff` entre el esquema de init_users y el
-- schema.prisma actual. Es ADITIVA: solo crea tipos, tablas, índices y llaves
-- foráneas nuevas; no modifica ni borra `users` ni `profiles`.
-- Al final se agregan dos índices únicos parciales que el código del backend
-- espera (no se pueden expresar en schema.prisma).
-- Aplicar con: npx prisma migrate deploy   (desde backend/)
-- ============================================================================

-- CreateEnum
CREATE TYPE "ShelterStatus" AS ENUM ('PENDIENTE', 'APROBADO', 'RECHAZADO', 'SUSPENDIDO');

-- CreateEnum
CREATE TYPE "RescuerRequestStatus" AS ENUM ('PENDIENTE', 'APROBADA', 'RECHAZADA', 'SUSPENDIDA', 'REVOCADA');

-- CreateEnum
CREATE TYPE "AffiliationStatus" AS ENUM ('PENDIENTE', 'APROBADA', 'RECHAZADA', 'REVOCADA', 'RETIRADA');

-- CreateEnum
CREATE TYPE "AffiliationActorRole" AS ENUM ('TITULAR_AFILIACION', 'RESPONSABLE_REFUGIO');

-- CreateEnum
CREATE TYPE "PetSpecies" AS ENUM ('PERRO', 'GATO', 'OTRO');

-- CreateEnum
CREATE TYPE "PetSex" AS ENUM ('MACHO', 'HEMBRA');

-- CreateEnum
CREATE TYPE "PetSize" AS ENUM ('PEQUENO', 'MEDIANO', 'GRANDE');

-- CreateEnum
CREATE TYPE "PetAgeCategory" AS ENUM ('CACHORRO', 'JOVEN', 'ADULTO', 'SENIOR');

-- CreateEnum
CREATE TYPE "EnergyLevel" AS ENUM ('BAJO', 'MEDIO', 'ALTO');

-- CreateEnum
CREATE TYPE "HandlingLevel" AS ENUM ('FACIL', 'MODERADO', 'REQUIERE_EXPERIENCIA');

-- CreateEnum
CREATE TYPE "TrainingLevel" AS ENUM ('NINGUNO', 'BASICO', 'AVANZADO');

-- CreateEnum
CREATE TYPE "AdoptionPetStatus" AS ENUM ('DISPONIBLE', 'EN_PROCESO', 'ADOPTADO', 'PAUSADO');

-- CreateEnum
CREATE TYPE "AdoptionApplicationStatus" AS ENUM ('PENDIENTE', 'EN_REVISION', 'APROBADA', 'RECHAZADA', 'CANCELADA');

-- CreateTable
CREATE TABLE "shelters" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "ownerId" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "description" TEXT NOT NULL,
    "address" VARCHAR(300) NOT NULL,
    "city" VARCHAR(100) NOT NULL DEFAULT 'Morelia',
    "state" VARCHAR(100) NOT NULL DEFAULT 'Michoacán',
    "contactEmail" VARCHAR(255) NOT NULL,
    "contactPhone" VARCHAR(20) NOT NULL,
    "websiteUrl" VARCHAR(500),
    "evidencePaths" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "ShelterStatus" NOT NULL DEFAULT 'PENDIENTE',
    "verifiedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "shelters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shelter_verifications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "shelterId" UUID NOT NULL,
    "reviewerId" UUID NOT NULL,
    "previousStatus" "ShelterStatus" NOT NULL,
    "newStatus" "ShelterStatus" NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shelter_verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rescuer_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "userId" UUID NOT NULL,
    "phone" VARCHAR(20) NOT NULL,
    "inePath" VARCHAR(500) NOT NULL,
    "motivation" TEXT NOT NULL,
    "experience" TEXT,
    "status" "RescuerRequestStatus" NOT NULL DEFAULT 'PENDIENTE',
    "reviewedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "rescuer_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rescuer_request_reviews" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "requestId" UUID NOT NULL,
    "reviewerId" UUID NOT NULL,
    "previousStatus" "RescuerRequestStatus" NOT NULL,
    "newStatus" "RescuerRequestStatus" NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rescuer_request_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shelter_affiliations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "shelterId" UUID NOT NULL,
    "rescuerId" UUID NOT NULL,
    "message" TEXT,
    "status" "AffiliationStatus" NOT NULL DEFAULT 'PENDIENTE',
    "resolvedAt" TIMESTAMPTZ(6),
    "rejectedAt" TIMESTAMPTZ(6),
    "withdrawnAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "shelter_affiliations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shelter_affiliation_history" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "affiliationId" UUID NOT NULL,
    "actorId" UUID NOT NULL,
    "actorRole" "AffiliationActorRole" NOT NULL,
    "actorGlobalRole" "GlobalRole" NOT NULL,
    "previousStatus" "AffiliationStatus" NOT NULL,
    "newStatus" "AffiliationStatus" NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shelter_affiliation_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "adoption_pets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "shelterId" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "species" "PetSpecies" NOT NULL,
    "breed" VARCHAR(100) NOT NULL DEFAULT 'Mestizo',
    "sex" "PetSex" NOT NULL,
    "size" "PetSize" NOT NULL,
    "ageCategory" "PetAgeCategory" NOT NULL,
    "ageMonths" INTEGER,
    "description" TEXT NOT NULL,
    "photoPaths" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "energyLevel" "EnergyLevel" NOT NULL,
    "handlingLevel" "HandlingLevel" NOT NULL,
    "trainingLevel" "TrainingLevel" NOT NULL,
    "goodWithPeople" BOOLEAN NOT NULL,
    "goodWithKids" BOOLEAN NOT NULL,
    "goodWithDogs" BOOLEAN NOT NULL,
    "goodWithCats" BOOLEAN NOT NULL,
    "apartmentFriendly" BOOLEAN NOT NULL,
    "yardRequired" BOOLEAN NOT NULL,
    "status" "AdoptionPetStatus" NOT NULL DEFAULT 'DISPONIBLE',
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "adoption_pets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medical_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "petId" UUID NOT NULL,
    "vaccinated" BOOLEAN NOT NULL DEFAULT false,
    "vaccinationDetails" TEXT,
    "dewormed" BOOLEAN NOT NULL DEFAULT false,
    "dewormingDetails" TEXT,
    "sterilized" BOOLEAN NOT NULL DEFAULT false,
    "healthConditions" TEXT,
    "specialCare" TEXT,
    "internalNotes" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "medical_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "adoption_applications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "petId" UUID NOT NULL,
    "applicantId" UUID NOT NULL,
    "housingType" VARCHAR(100) NOT NULL,
    "hasYard" BOOLEAN NOT NULL,
    "householdConditions" TEXT NOT NULL,
    "petExperience" TEXT NOT NULL,
    "commitmentStatement" TEXT NOT NULL,
    "status" "AdoptionApplicationStatus" NOT NULL DEFAULT 'PENDIENTE',
    "reviewerNotes" TEXT,
    "reviewedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "adoption_applications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "shelters_ownerId_idx" ON "shelters"("ownerId");

-- CreateIndex
CREATE INDEX "shelters_status_idx" ON "shelters"("status");

-- CreateIndex
CREATE INDEX "shelter_verifications_shelterId_createdAt_idx" ON "shelter_verifications"("shelterId", "createdAt");

-- CreateIndex
CREATE INDEX "shelter_verifications_reviewerId_idx" ON "shelter_verifications"("reviewerId");

-- CreateIndex
CREATE INDEX "rescuer_requests_userId_status_idx" ON "rescuer_requests"("userId", "status");

-- CreateIndex
CREATE INDEX "rescuer_requests_status_createdAt_idx" ON "rescuer_requests"("status", "createdAt");

-- CreateIndex
CREATE INDEX "rescuer_request_reviews_requestId_createdAt_idx" ON "rescuer_request_reviews"("requestId", "createdAt");

-- CreateIndex
CREATE INDEX "rescuer_request_reviews_reviewerId_idx" ON "rescuer_request_reviews"("reviewerId");

-- CreateIndex
CREATE INDEX "shelter_affiliations_shelterId_rescuerId_status_idx" ON "shelter_affiliations"("shelterId", "rescuerId", "status");

-- CreateIndex
CREATE INDEX "shelter_affiliations_shelterId_rescuerId_rejectedAt_idx" ON "shelter_affiliations"("shelterId", "rescuerId", "rejectedAt");

-- CreateIndex
CREATE INDEX "shelter_affiliations_rescuerId_status_idx" ON "shelter_affiliations"("rescuerId", "status");

-- CreateIndex
CREATE INDEX "shelter_affiliations_shelterId_status_idx" ON "shelter_affiliations"("shelterId", "status");

-- CreateIndex
CREATE INDEX "shelter_affiliation_history_affiliationId_createdAt_idx" ON "shelter_affiliation_history"("affiliationId", "createdAt");

-- CreateIndex
CREATE INDEX "shelter_affiliation_history_actorId_idx" ON "shelter_affiliation_history"("actorId");

-- CreateIndex
CREATE INDEX "adoption_pets_shelterId_status_idx" ON "adoption_pets"("shelterId", "status");

-- CreateIndex
CREATE INDEX "adoption_pets_status_species_size_ageCategory_sex_idx" ON "adoption_pets"("status", "species", "size", "ageCategory", "sex");

-- CreateIndex
CREATE INDEX "adoption_pets_status_goodWithKids_goodWithDogs_goodWithCats_idx" ON "adoption_pets"("status", "goodWithKids", "goodWithDogs", "goodWithCats", "apartmentFriendly");

-- CreateIndex
CREATE UNIQUE INDEX "medical_records_petId_key" ON "medical_records"("petId");

-- CreateIndex
CREATE INDEX "adoption_applications_petId_status_idx" ON "adoption_applications"("petId", "status");

-- CreateIndex
CREATE INDEX "adoption_applications_applicantId_status_idx" ON "adoption_applications"("applicantId", "status");

-- AddForeignKey
ALTER TABLE "shelters" ADD CONSTRAINT "shelters_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shelter_verifications" ADD CONSTRAINT "shelter_verifications_shelterId_fkey" FOREIGN KEY ("shelterId") REFERENCES "shelters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shelter_verifications" ADD CONSTRAINT "shelter_verifications_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rescuer_requests" ADD CONSTRAINT "rescuer_requests_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rescuer_request_reviews" ADD CONSTRAINT "rescuer_request_reviews_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "rescuer_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rescuer_request_reviews" ADD CONSTRAINT "rescuer_request_reviews_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shelter_affiliations" ADD CONSTRAINT "shelter_affiliations_shelterId_fkey" FOREIGN KEY ("shelterId") REFERENCES "shelters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shelter_affiliations" ADD CONSTRAINT "shelter_affiliations_rescuerId_fkey" FOREIGN KEY ("rescuerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shelter_affiliation_history" ADD CONSTRAINT "shelter_affiliation_history_affiliationId_fkey" FOREIGN KEY ("affiliationId") REFERENCES "shelter_affiliations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shelter_affiliation_history" ADD CONSTRAINT "shelter_affiliation_history_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "adoption_pets" ADD CONSTRAINT "adoption_pets_shelterId_fkey" FOREIGN KEY ("shelterId") REFERENCES "shelters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medical_records" ADD CONSTRAINT "medical_records_petId_fkey" FOREIGN KEY ("petId") REFERENCES "adoption_pets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "adoption_applications" ADD CONSTRAINT "adoption_applications_petId_fkey" FOREIGN KEY ("petId") REFERENCES "adoption_pets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "adoption_applications" ADD CONSTRAINT "adoption_applications_applicantId_fkey" FOREIGN KEY ("applicantId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ----------------------------------------------------------------------------
-- Índices únicos parciales usados por RescuersService y ShelterAffiliationsService
-- ----------------------------------------------------------------------------
-- Un usuario solo puede tener una solicitud de rescatista vigente a la vez.
CREATE UNIQUE INDEX "rescuer_requests_one_active_per_user_idx"
  ON "rescuer_requests" ("userId")
  WHERE "status" IN ('PENDIENTE', 'APROBADA', 'SUSPENDIDA');

-- Un rescatista solo puede tener una afiliación abierta por refugio.
CREATE UNIQUE INDEX "shelter_affiliations_one_open_per_pair_idx"
  ON "shelter_affiliations" ("shelterId", "rescuerId")
  WHERE "status" IN ('PENDIENTE', 'APROBADA');
