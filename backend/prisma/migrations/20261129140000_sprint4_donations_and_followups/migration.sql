-- CreateEnum
CREATE TYPE "DonationStatus" AS ENUM ('PENDIENTE', 'APROBADA', 'RECHAZADA', 'CANCELADA', 'REEMBOLSADA');

-- CreateTable
CREATE TABLE "adoption_follow_ups" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "applicationId" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "notes" TEXT NOT NULL,
    "photoPaths" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "adoption_follow_ups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "donations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "shelterId" UUID NOT NULL,
    "donorId" UUID NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" VARCHAR(10) NOT NULL DEFAULT 'MXN',
    "message" VARCHAR(200),
    "status" "DonationStatus" NOT NULL DEFAULT 'PENDIENTE',
    "mpPreferenceId" VARCHAR(150),
    "mpPaymentId" VARCHAR(150),
    "mpStatus" VARCHAR(50),
    "mpStatusDetail" VARCHAR(100),
    "confirmedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "donations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "adoption_follow_ups_applicationId_createdAt_idx" ON "adoption_follow_ups"("applicationId", "createdAt");

-- CreateIndex
CREATE INDEX "adoption_follow_ups_authorId_idx" ON "adoption_follow_ups"("authorId");

-- CreateIndex
CREATE UNIQUE INDEX "donations_mpPreferenceId_key" ON "donations"("mpPreferenceId");

-- CreateIndex
CREATE UNIQUE INDEX "donations_mpPaymentId_key" ON "donations"("mpPaymentId");

-- CreateIndex
CREATE INDEX "donations_shelterId_status_idx" ON "donations"("shelterId", "status");

-- CreateIndex
CREATE INDEX "donations_donorId_createdAt_idx" ON "donations"("donorId", "createdAt");

-- AddForeignKey
ALTER TABLE "adoption_follow_ups" ADD CONSTRAINT "adoption_follow_ups_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "adoption_applications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "adoption_follow_ups" ADD CONSTRAINT "adoption_follow_ups_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donations" ADD CONSTRAINT "donations_shelterId_fkey" FOREIGN KEY ("shelterId") REFERENCES "shelters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donations" ADD CONSTRAINT "donations_donorId_fkey" FOREIGN KEY ("donorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
