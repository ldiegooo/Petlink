import * as crypto from 'node:crypto';
import { createReadStream, type ReadStream } from 'node:fs';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { promisify } from 'node:util';
import * as zlib from 'node:zlib';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthenticatedUser } from '../auth/jwt-auth.guard';
import { BackupScope, BackupStatus, Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { sanitizeBackupErrorMessage } from './backup-error.sanitizer';
import {
  BACKUP_FILENAME_REGEX,
  BACKUP_FORMAT_ID,
  BACKUP_FORMAT_VERSION,
  BACKUP_RETENTION_POLICY_NOTE,
  MONGO_BACKUP_EXPORTER,
  POSTGRES_BACKUP_EXPORTER,
  POSTGRES_REDACTED_COLUMNS,
} from './backup.constants';
import {
  AdminBackupSummary,
  BackupArtifactPayload,
  BackupVerificationResult,
  MongoBackupDump,
  MongoBackupExporterPort,
  PostgresBackupDump,
  PostgresBackupExporterPort,
} from './backup.types';

const gzipAsync = promisify(zlib.gzip);
const gunzipAsync = promisify(zlib.gunzip);

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const BACKUP_ADMIN_SELECT = {
  id: true,
  scope: true,
  status: true,
  fileName: true,
  sizeBytes: true,
  sha256: true,
  tableCounts: true,
  collectionCounts: true,
  errorMessage: true,
  createdAt: true,
  completedAt: true,
  createdBy: {
    select: {
      id: true,
      email: true,
      profile: {
        select: {
          firstName: true,
          lastName: true,
        },
      },
    },
  },
} satisfies Prisma.BackupRecordSelect;

type RawBackupAdminRecord = {
  id: string;
  scope: BackupScope;
  status: BackupStatus;
  fileName: string | null;
  sizeBytes: number | null;
  sha256: string | null;
  tableCounts: unknown;
  collectionCounts: unknown;
  errorMessage: string | null;
  createdAt: Date;
  completedAt: Date | null;
  createdBy?: {
    id: string;
    email: string;
    profile?: {
      firstName: string;
      lastName: string;
    } | null;
  } | null;
};

@Injectable()
export class BackupsService {
  private readonly logger = new Logger(BackupsService.name);
  private backupInProgress = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    @Inject(POSTGRES_BACKUP_EXPORTER)
    private readonly postgresExporter: PostgresBackupExporterPort,
    @Inject(MONGO_BACKUP_EXPORTER)
    private readonly mongoExporter: MongoBackupExporterPort,
  ) {}

  /**
   * Resuelve el directorio privado de almacenamiento de respaldos y verifica
   * que nunca apunte a directorios públicos del frontend.
   */
  getStorageDirectory(): string {
    const configured = this.configService
      .get<string>('BACKUP_STORAGE_DIR')
      ?.trim();
    const resolved = configured
      ? path.resolve(configured)
      : path.resolve(process.cwd(), 'backups');

    const normalizedForCheck = resolved.replace(/\\/g, '/').toLowerCase();
    if (
      normalizedForCheck.includes('/frontend/public') ||
      normalizedForCheck.includes('/frontend/dist') ||
      normalizedForCheck.endsWith('/public')
    ) {
      throw new InternalServerErrorException(
        'Configuración insegura: el directorio de respaldos no puede ubicarse dentro de carpetas públicas del frontend.',
      );
    }

    return resolved;
  }

  async createBackup(
    scope: BackupScope,
    admin: AuthenticatedUser,
  ): Promise<AdminBackupSummary> {
    if (this.backupInProgress) {
      throw new ConflictException(
        'Ya existe un respaldo en ejecución. Espere a que finalice antes de iniciar uno nuevo.',
      );
    }

    this.backupInProgress = true;
    let tempFilePath: string | null = null;
    let finalFilePath: string | null = null;
    let backupId: string | null = null;

    try {
      const storageDir = this.getStorageDirectory();
      await fs.mkdir(storageDir, { recursive: true, mode: 0o700 });

      const initialRecord = await this.prisma.backupRecord.create({
        data: {
          scope,
          status: BackupStatus.EN_PROGRESO,
          createdById: admin.userId,
        },
        select: {
          id: true,
          createdAt: true,
        },
      });
      backupId = initialRecord.id;

      let postgresDump: PostgresBackupDump | undefined;
      let mongoDump: MongoBackupDump | undefined;

      if (scope === BackupScope.POSTGRESQL || scope === BackupScope.FULL) {
        postgresDump = await this.postgresExporter.exportBackup();
      }

      if (scope === BackupScope.MONGODB || scope === BackupScope.FULL) {
        mongoDump = await this.mongoExporter.exportBackup();
      }

      const engines: Array<'postgresql' | 'mongodb'> = [];
      if (postgresDump) engines.push('postgresql');
      if (mongoDump) engines.push('mongodb');

      const tableCounts = postgresDump ? postgresDump.tableCounts : null;
      const collectionCounts = mongoDump ? mongoDump.collectionCounts : null;

      const payload: BackupArtifactPayload = {
        manifest: {
          format: BACKUP_FORMAT_ID,
          version: BACKUP_FORMAT_VERSION,
          backupId: initialRecord.id,
          scope,
          createdAt: initialRecord.createdAt.toISOString(),
          createdBy: {
            id: admin.userId,
            email: admin.email,
          },
          engines,
          tableCounts,
          collectionCounts,
          exclusions: {
            postgresExcludedSchemas: ['auth', 'storage', 'realtime', 'vault'],
            postgresExcludedTables: ['backup_records'],
            postgresRedactedColumns: POSTGRES_REDACTED_COLUMNS,
            secretsExcluded: true,
          },
          retentionPolicy: {
            automaticDeletion: false,
            note: BACKUP_RETENTION_POLICY_NOTE,
          },
        },
        ...(postgresDump ? { postgresql: postgresDump } : {}),
        ...(mongoDump ? { mongodb: mongoDump } : {}),
      };

      const serializedJson = JSON.stringify(payload);
      const compressed = await gzipAsync(Buffer.from(serializedJson, 'utf-8'), {
        level: 9,
      });
      const sha256 = crypto
        .createHash('sha256')
        .update(compressed)
        .digest('hex');

      const fileName = this.buildSafeFileName(
        scope,
        initialRecord.createdAt,
        initialRecord.id,
      );
      finalFilePath = this.resolveWithinStorageDir(storageDir, fileName);
      tempFilePath = path.resolve(
        storageDir,
        `.${fileName}.${crypto.randomUUID()}.tmp`,
      );

      await fs.writeFile(tempFilePath, compressed, { mode: 0o600 });
      await fs.rename(tempFilePath, finalFilePath);
      tempFilePath = null;

      const completed = await this.prisma.backupRecord.update({
        where: { id: initialRecord.id },
        data: {
          status: BackupStatus.COMPLETADO,
          fileName,
          storagePath: finalFilePath,
          sizeBytes: compressed.byteLength,
          sha256,
          tableCounts: tableCounts
            ? (tableCounts as Prisma.InputJsonValue)
            : Prisma.JsonNull,
          collectionCounts: collectionCounts
            ? (collectionCounts as Prisma.InputJsonValue)
            : Prisma.JsonNull,
          errorMessage: null,
          completedAt: new Date(),
        },
        select: BACKUP_ADMIN_SELECT,
      });

      // Una vez actualizado el registro exitosamente, ya no debe borrarse el archivo.
      finalFilePath = null;

      return this.toAdminSummary(completed as unknown as RawBackupAdminRecord);
    } catch (error) {
      if (tempFilePath) {
        await fs.unlink(tempFilePath).catch(() => undefined);
      }
      if (finalFilePath) {
        await fs.unlink(finalFilePath).catch(() => undefined);
      }

      const safeMessage = sanitizeBackupErrorMessage(error);
      this.logger.warn(
        `Respaldo ${scope} fallido (backupId=${backupId ?? 'sin-id'}): ${safeMessage}`,
      );

      if (backupId) {
        await this.prisma.backupRecord
          .update({
            where: { id: backupId },
            data: {
              status: BackupStatus.FALLIDO,
              fileName: null,
              storagePath: null,
              sizeBytes: null,
              sha256: null,
              errorMessage: safeMessage,
              completedAt: new Date(),
            },
          })
          .catch(() => undefined);
      }

      throw new InternalServerErrorException({
        statusCode: 500,
        message: safeMessage,
        backupId,
        status: BackupStatus.FALLIDO,
      });
    } finally {
      this.backupInProgress = false;
    }
  }

  async findAllForAdmin(): Promise<AdminBackupSummary[]> {
    const records = await this.prisma.backupRecord.findMany({
      orderBy: { createdAt: 'desc' },
      select: BACKUP_ADMIN_SELECT,
    });

    return records.map((record) =>
      this.toAdminSummary(record as unknown as RawBackupAdminRecord),
    );
  }

  async findByIdForAdmin(id: string): Promise<AdminBackupSummary> {
    this.assertValidUuid(id);

    const record = await this.prisma.backupRecord.findUnique({
      where: { id },
      select: BACKUP_ADMIN_SELECT,
    });

    if (!record) {
      throw new NotFoundException('Registro de respaldo no encontrado.');
    }

    return this.toAdminSummary(record as unknown as RawBackupAdminRecord);
  }

  async verifyBackup(id: string): Promise<BackupVerificationResult> {
    this.assertValidUuid(id);

    const record = await this.prisma.backupRecord.findUnique({
      where: { id },
      select: {
        id: true,
        scope: true,
        status: true,
        fileName: true,
        storagePath: true,
        sha256: true,
      },
    });

    if (!record) {
      throw new NotFoundException('Registro de respaldo no encontrado.');
    }

    if (record.status !== BackupStatus.COMPLETADO) {
      throw new ConflictException(
        'Solo se puede verificar la integridad de respaldos en estado COMPLETADO.',
      );
    }

    return this.evaluateIntegrity(record);
  }

  async prepareDownload(id: string): Promise<{
    stream: ReadStream;
    fileName: string;
    sizeBytes: number;
    sha256: string;
  }> {
    this.assertValidUuid(id);

    const record = await this.prisma.backupRecord.findUnique({
      where: { id },
      select: {
        id: true,
        scope: true,
        status: true,
        fileName: true,
        storagePath: true,
        sizeBytes: true,
        sha256: true,
      },
    });

    if (!record) {
      throw new NotFoundException('Registro de respaldo no encontrado.');
    }

    if (record.status !== BackupStatus.COMPLETADO) {
      throw new ConflictException(
        'Solo se pueden descargar respaldos en estado COMPLETADO.',
      );
    }

    const verification = await this.evaluateIntegrity(record);
    if (!verification.valid || !record.fileName || !record.sha256) {
      throw new ConflictException(
        verification.reason ||
          'El archivo de respaldo no superó la verificación de integridad y no puede descargarse.',
      );
    }

    const safePath = this.resolveStoredBackupPath(
      record.fileName,
      record.storagePath,
    );
    const stat = await fs.stat(safePath);

    return {
      stream: createReadStream(safePath),
      fileName: record.fileName,
      sizeBytes: stat.size,
      sha256: record.sha256,
    };
  }

  private async evaluateIntegrity(record: {
    id: string;
    scope: BackupScope;
    fileName: string | null;
    storagePath: string | null;
    sha256: string | null;
  }): Promise<BackupVerificationResult> {
    const checkedAt = new Date().toISOString();

    let resolvedPath: string;
    try {
      if (!record.fileName || !record.sha256) {
        return {
          valid: false,
          backupId: record.id,
          scope: record.scope,
          fileName: record.fileName,
          expectedSha256: record.sha256,
          actualSha256: null,
          fileExists: false,
          hashMatches: false,
          decompressed: false,
          structureValid: false,
          checkedAt,
          reason:
            'El registro de respaldo no cuenta con metadatos de archivo o checksum SHA-256.',
        };
      }
      resolvedPath = this.resolveStoredBackupPath(
        record.fileName,
        record.storagePath,
      );
    } catch (error) {
      return {
        valid: false,
        backupId: record.id,
        scope: record.scope,
        fileName: record.fileName,
        expectedSha256: record.sha256,
        actualSha256: null,
        fileExists: false,
        hashMatches: false,
        decompressed: false,
        structureValid: false,
        checkedAt,
        reason: sanitizeBackupErrorMessage(error),
      };
    }

    let fileBytes: Buffer;
    try {
      fileBytes = await fs.readFile(resolvedPath);
    } catch {
      return {
        valid: false,
        backupId: record.id,
        scope: record.scope,
        fileName: record.fileName,
        expectedSha256: record.sha256,
        actualSha256: null,
        fileExists: false,
        hashMatches: false,
        decompressed: false,
        structureValid: false,
        checkedAt,
        reason: 'El archivo físico de respaldo no existe en el almacenamiento.',
      };
    }

    const actualSha256 = crypto
      .createHash('sha256')
      .update(fileBytes)
      .digest('hex');
    const hashMatches = actualSha256 === record.sha256;

    let decompressed = false;
    let structureValid = false;
    let reason: string | null = null;

    try {
      const rawBuffer = await gunzipAsync(fileBytes);
      decompressed = true;
      const parsed = JSON.parse(
        rawBuffer.toString('utf-8'),
      ) as Partial<BackupArtifactPayload>;

      structureValid = this.isValidArtifactStructure(
        parsed,
        record.id,
        record.scope,
      );
      if (!structureValid) {
        reason =
          'El contenido descomprimido del respaldo no cumple con la estructura esperada de PETLINK.';
      }
    } catch {
      reason =
        'El archivo de respaldo está corrupto o no se pudo descomprimir como JSON gzip válido.';
    }

    if (!hashMatches) {
      reason =
        'La suma de verificación SHA-256 no coincide: el archivo pudo haber sido alterado o corrompido.';
    }

    const valid = hashMatches && decompressed && structureValid;

    return {
      valid,
      backupId: record.id,
      scope: record.scope,
      fileName: record.fileName,
      expectedSha256: record.sha256,
      actualSha256,
      fileExists: true,
      hashMatches,
      decompressed,
      structureValid,
      checkedAt,
      reason: valid ? null : reason,
    };
  }

  private isValidArtifactStructure(
    parsed: Partial<BackupArtifactPayload>,
    expectedBackupId: string,
    expectedScope: BackupScope,
  ): boolean {
    if (!parsed || typeof parsed !== 'object') return false;
    const manifest = parsed.manifest;
    if (!manifest || typeof manifest !== 'object') return false;
    if (manifest.format !== BACKUP_FORMAT_ID) return false;
    if (manifest.backupId !== expectedBackupId) return false;
    if (manifest.scope !== expectedScope) return false;

    const needsPg =
      expectedScope === BackupScope.POSTGRESQL ||
      expectedScope === BackupScope.FULL;
    const needsMongo =
      expectedScope === BackupScope.MONGODB ||
      expectedScope === BackupScope.FULL;

    if (needsPg) {
      if (
        !parsed.postgresql ||
        parsed.postgresql.engine !== 'postgresql' ||
        typeof parsed.postgresql.tables !== 'object' ||
        typeof parsed.postgresql.tableCounts !== 'object'
      ) {
        return false;
      }
    }

    if (needsMongo) {
      if (
        !parsed.mongodb ||
        parsed.mongodb.engine !== 'mongodb' ||
        typeof parsed.mongodb.collections !== 'object' ||
        typeof parsed.mongodb.collectionCounts !== 'object'
      ) {
        return false;
      }
    }

    return true;
  }

  private buildSafeFileName(
    scope: BackupScope,
    createdAt: Date,
    backupId: string,
  ): string {
    const compactTimestamp = createdAt
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}Z$/, 'Z');
    const fileName = `petlink-backup-${scope.toLowerCase()}-${compactTimestamp}-${backupId.toLowerCase()}.json.gz`;

    if (!BACKUP_FILENAME_REGEX.test(fileName)) {
      throw new InternalServerErrorException(
        'No se pudo construir un nombre de archivo seguro para el respaldo.',
      );
    }

    return fileName;
  }

  private resolveWithinStorageDir(
    storageDir: string,
    fileName: string,
  ): string {
    if (!BACKUP_FILENAME_REGEX.test(fileName)) {
      throw new BadRequestException(
        'El nombre del archivo de respaldo no cumple el formato permitido.',
      );
    }

    const normalizedRoot = path.resolve(storageDir);
    const candidate = path.resolve(normalizedRoot, fileName);

    if (
      !candidate.startsWith(`${normalizedRoot}${path.sep}`) ||
      path.dirname(candidate) !== normalizedRoot
    ) {
      throw new BadRequestException(
        'Ruta de archivo de respaldo fuera del directorio privado autorizado.',
      );
    }

    return candidate;
  }

  private resolveStoredBackupPath(
    fileName: string,
    storedPath: string | null,
  ): string {
    const storageDir = this.getStorageDirectory();
    const expectedPath = this.resolveWithinStorageDir(storageDir, fileName);

    if (storedPath) {
      const normalizedStored = path.resolve(storedPath);
      if (normalizedStored !== expectedPath) {
        throw new BadRequestException(
          'La ruta registrada del archivo de respaldo no coincide con el almacenamiento privado autorizado.',
        );
      }
    }

    return expectedPath;
  }

  private assertValidUuid(id: string): void {
    if (!UUID_REGEX.test(id)) {
      throw new BadRequestException(
        'El identificador del respaldo no es un UUID válido.',
      );
    }
  }

  private toAdminSummary(record: RawBackupAdminRecord): AdminBackupSummary {
    return {
      id: record.id,
      scope: record.scope,
      status: record.status,
      fileName: record.fileName,
      sizeBytes: record.sizeBytes,
      sha256: record.sha256,
      tableCounts: this.normalizeCountRecord(record.tableCounts),
      collectionCounts: this.normalizeCountRecord(record.collectionCounts),
      errorMessage: record.errorMessage,
      createdAt: record.createdAt,
      completedAt: record.completedAt,
      createdBy: record.createdBy
        ? {
            id: record.createdBy.id,
            email: record.createdBy.email,
            profile: record.createdBy.profile
              ? {
                  firstName: record.createdBy.profile.firstName,
                  lastName: record.createdBy.profile.lastName,
                }
              : null,
          }
        : null,
    };
  }

  private normalizeCountRecord(value: unknown): Record<string, number> | null {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return null;
    }
    const result: Record<string, number> = {};
    for (const [key, count] of Object.entries(
      value as Record<string, unknown>,
    )) {
      if (typeof count === 'number' && Number.isFinite(count)) {
        result[key] = count;
      }
    }
    return result;
  }
}
