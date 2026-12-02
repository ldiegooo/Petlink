import { BackupScope, BackupStatus } from '../generated/prisma/client';
import { BACKUP_FORMAT_ID } from './backup.constants';

export interface PostgresEnumMetadata {
  name: string;
  values: string[];
}

export interface PostgresColumnMetadata {
  tableName: string;
  columnName: string;
  dataType: string;
  udtName: string;
  isNullable: boolean;
  columnDefault: string | null;
  ordinalPosition: number;
}

export interface PostgresIndexMetadata {
  tableName: string;
  indexName: string;
  indexDef: string;
}

export interface PostgresConstraintMetadata {
  tableName: string;
  constraintName: string;
  constraintType: string;
  columnName: string | null;
  referencedTable: string | null;
  referencedColumn: string | null;
}

export interface PostgresBackupDump {
  engine: 'postgresql';
  schemaName: 'public';
  exportedAt: string;
  schema: {
    enums: PostgresEnumMetadata[];
    columns: PostgresColumnMetadata[];
    indexes: PostgresIndexMetadata[];
    constraints: PostgresConstraintMetadata[];
  };
  tables: Record<string, Record<string, unknown>[]>;
  tableCounts: Record<string, number>;
}

export interface MongoCollectionDump {
  exists: boolean;
  options: Record<string, unknown> | null;
  indexes: Record<string, unknown>[];
  /** Documentos serializados con BSON Extended JSON (EJSON) sin pérdida de tipos. */
  documents: unknown[];
}

export interface MongoBackupDump {
  engine: 'mongodb';
  dbName: string;
  exportedAt: string;
  serialization: 'EJSON-canonical';
  collections: Record<string, MongoCollectionDump>;
  collectionCounts: Record<string, number>;
}

export interface BackupArtifactManifest {
  format: typeof BACKUP_FORMAT_ID;
  version: string;
  backupId: string;
  scope: BackupScope;
  createdAt: string;
  createdBy: {
    id: string;
    email: string;
  };
  engines: Array<'postgresql' | 'mongodb'>;
  tableCounts: Record<string, number> | null;
  collectionCounts: Record<string, number> | null;
  exclusions: {
    postgresExcludedSchemas: string[];
    postgresExcludedTables: string[];
    postgresRedactedColumns: Readonly<Record<string, readonly string[]>>;
    secretsExcluded: true;
  };
  retentionPolicy: {
    automaticDeletion: false;
    note: string;
  };
}

export interface BackupArtifactPayload {
  manifest: BackupArtifactManifest;
  postgresql?: PostgresBackupDump;
  mongodb?: MongoBackupDump;
}

export interface PostgresBackupExporterPort {
  exportBackup(): Promise<PostgresBackupDump>;
}

export interface MongoBackupExporterPort {
  exportBackup(): Promise<MongoBackupDump>;
}

export interface AdminBackupSummary {
  id: string;
  scope: BackupScope;
  status: BackupStatus;
  fileName: string | null;
  sizeBytes: number | null;
  sha256: string | null;
  tableCounts: Record<string, number> | null;
  collectionCounts: Record<string, number> | null;
  errorMessage: string | null;
  createdAt: Date;
  completedAt: Date | null;
  createdBy: {
    id: string;
    email: string;
    profile: {
      firstName: string;
      lastName: string;
    } | null;
  } | null;
}

export interface BackupVerificationResult {
  valid: boolean;
  backupId: string;
  scope: BackupScope;
  fileName: string | null;
  expectedSha256: string | null;
  actualSha256: string | null;
  fileExists: boolean;
  hashMatches: boolean;
  decompressed: boolean;
  structureValid: boolean;
  checkedAt: string;
  reason: string | null;
}
