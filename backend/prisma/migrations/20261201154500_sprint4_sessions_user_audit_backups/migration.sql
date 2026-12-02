-- ============================================================================
-- PETLINK — Sprint 4 (Bloque 1): sesiones activas, auditoría de usuarios y respaldos
-- ============================================================================
-- Generada offline con `prisma migrate diff` entre el esquema del Sprint 3 y
-- el schema.prisma actual. Es estrictamente ADITIVA:
--   - Solo agrega 3 columnas nullable a `users`.
--   - Crea 3 enums, 2 tablas nuevas (`user_audit_logs`, `backup_records`),
--     6 índices y 3 llaves foráneas con `ON DELETE RESTRICT`.
--   - No utiliza DROP, TRUNCATE ni modifica datos o restricciones existentes.
-- Aplicar únicamente cuando se autorice: npx prisma migrate deploy (desde backend/)
-- ============================================================================

-- CreateEnum
CREATE TYPE "UserAuditAction" AS ENUM ('ROLE_CHANGED', 'ACTIVATED', 'DEACTIVATED', 'SESSION_REVOKED');

-- CreateEnum
CREATE TYPE "BackupScope" AS ENUM ('FULL', 'POSTGRESQL', 'MONGODB');

-- CreateEnum
CREATE TYPE "BackupStatus" AS ENUM ('EN_PROGRESO', 'COMPLETADO', 'FALLIDO');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "activeDeviceLabel" VARCHAR(150),
ADD COLUMN     "activeSessionId" UUID,
ADD COLUMN     "activeSessionStartedAt" TIMESTAMPTZ(6);

-- CreateTable
CREATE TABLE "user_audit_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "userId" UUID NOT NULL,
    "actorId" UUID NOT NULL,
    "action" "UserAuditAction" NOT NULL,
    "previousRole" "GlobalRole",
    "newRole" "GlobalRole",
    "previousIsActive" BOOLEAN,
    "newIsActive" BOOLEAN,
    "reason" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "backup_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "scope" "BackupScope" NOT NULL,
    "status" "BackupStatus" NOT NULL DEFAULT 'EN_PROGRESO',
    "fileName" VARCHAR(255),
    "storagePath" VARCHAR(500),
    "sizeBytes" INTEGER,
    "sha256" VARCHAR(64),
    "tableCounts" JSONB,
    "collectionCounts" JSONB,
    "createdById" UUID NOT NULL,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMPTZ(6),

    CONSTRAINT "backup_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "user_audit_logs_userId_createdAt_idx" ON "user_audit_logs"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "user_audit_logs_actorId_createdAt_idx" ON "user_audit_logs"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "user_audit_logs_action_createdAt_idx" ON "user_audit_logs"("action", "createdAt");

-- CreateIndex
CREATE INDEX "backup_records_createdAt_idx" ON "backup_records"("createdAt");

-- CreateIndex
CREATE INDEX "backup_records_createdById_createdAt_idx" ON "backup_records"("createdById", "createdAt");

-- CreateIndex
CREATE INDEX "backup_records_scope_status_createdAt_idx" ON "backup_records"("scope", "status", "createdAt");

-- AddForeignKey
ALTER TABLE "user_audit_logs" ADD CONSTRAINT "user_audit_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_audit_logs" ADD CONSTRAINT "user_audit_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "backup_records" ADD CONSTRAINT "backup_records_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
