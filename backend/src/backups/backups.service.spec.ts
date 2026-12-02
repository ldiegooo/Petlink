import * as crypto from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as net from 'node:net';
import * as os from 'node:os';
import * as path from 'node:path';
import * as tls from 'node:tls';
import { promisify } from 'node:util';
import * as zlib from 'node:zlib';
import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mongo, Types, type Connection } from 'mongoose';
import * as pg from 'pg';
import { AuthenticatedUser } from '../auth/jwt-auth.guard';
import { BackupScope, BackupStatus } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { sanitizeBackupErrorMessage } from './backup-error.sanitizer';
import {
  BACKUP_FORMAT_ID,
  POSTGRES_BACKUP_TABLES,
  POSTGRES_REDACTED_COLUMNS,
} from './backup.constants';
import {
  BackupArtifactPayload,
  MongoBackupDump,
  MongoBackupExporterPort,
  PostgresBackupDump,
  PostgresBackupExporterPort,
} from './backup.types';
import { BackupsService } from './backups.service';
import { MongoBackupExporter } from './exporters/mongo-backup.exporter';
import { PostgresBackupExporter } from './exporters/postgres-backup.exporter';

const gunzipAsync = promisify(zlib.gunzip);

const ADMIN_ACTOR: AuthenticatedUser = {
  userId: '00000000-0000-4000-8000-000000000103',
  sub: '11111111-1111-4111-8111-111111111103',
  email: 'admin@petlink.test',
  role: 'ADMINISTRADOR',
};

function createFakePostgresDump(): PostgresBackupDump {
  return {
    engine: 'postgresql',
    schemaName: 'public',
    exportedAt: '2026-12-01T18:00:00.000Z',
    schema: {
      enums: [
        {
          name: 'GlobalRole',
          values: ['USUARIO', 'RESCATISTA', 'ADMINISTRADOR'],
        },
      ],
      columns: [
        {
          tableName: 'users',
          columnName: 'id',
          dataType: 'uuid',
          udtName: 'uuid',
          isNullable: false,
          columnDefault: 'gen_random_uuid()',
          ordinalPosition: 1,
        },
        {
          tableName: 'users',
          columnName: 'email',
          dataType: 'character varying',
          udtName: 'varchar',
          isNullable: false,
          columnDefault: null,
          ordinalPosition: 2,
        },
      ],
      indexes: [
        {
          tableName: 'users',
          indexName: 'users_email_key',
          indexDef:
            'CREATE UNIQUE INDEX users_email_key ON public.users USING btree (email)',
        },
      ],
      constraints: [
        {
          tableName: 'profiles',
          constraintName: 'profiles_user_id_fkey',
          constraintType: 'FOREIGN KEY',
          columnName: 'user_id',
          referencedTable: 'users',
          referencedColumn: 'id',
        },
      ],
    },
    tables: {
      users: [
        {
          id: ADMIN_ACTOR.userId,
          email: ADMIN_ACTOR.email,
          role: 'ADMINISTRADOR',
          is_active: true,
        },
      ],
      profiles: [
        {
          id: '00000000-0000-4000-8000-000000000201',
          user_id: ADMIN_ACTOR.userId,
          first_name: 'Admin',
          last_name: 'Petlink',
        },
      ],
    },
    tableCounts: {
      users: 1,
      profiles: 1,
    },
  };
}

function createFakeMongoDump(): MongoBackupDump {
  const sampleId = new Types.ObjectId('65f000000000000000000001');
  const sampleDate = new Date('2026-12-01T17:30:00.000Z');
  const serializedReport = mongo.BSON.EJSON.serialize(
    {
      _id: sampleId,
      tipoReporte: 'PERDIDA',
      especie: 'PERRO',
      nombreMascota: 'Max',
      ubicacion: { type: 'Point', coordinates: [-101.1949, 19.706] },
      createdAt: sampleDate,
    },
    { relaxed: false },
  );

  return {
    engine: 'mongodb',
    dbName: 'petlink_mongo_test',
    exportedAt: '2026-12-01T18:00:00.000Z',
    serialization: 'EJSON-canonical',
    collections: {
      reportes_mascotas: {
        exists: true,
        options: {
          validator: { $jsonSchema: { bsonType: 'object' } },
          validationLevel: 'strict',
        },
        indexes: [
          { name: '_id_', key: { _id: 1 } },
          { name: 'ubicacion_2dsphere', key: { ubicacion: '2dsphere' } },
        ],
        documents: [serializedReport],
      },
      avistamientos: {
        exists: true,
        options: null,
        indexes: [{ name: '_id_', key: { _id: 1 } }],
        documents: [],
      },
      reportes_maltrato: {
        exists: true,
        options: null,
        indexes: [{ name: '_id_', key: { _id: 1 } }],
        documents: [],
      },
      intervenciones_rescate: {
        exists: true,
        options: null,
        indexes: [{ name: '_id_', key: { _id: 1 } }],
        documents: [],
      },
      denuncias_retiro_indebido: {
        exists: true,
        options: null,
        indexes: [{ name: '_id_', key: { _id: 1 } }],
        documents: [],
      },
    },
    collectionCounts: {
      reportes_mascotas: 1,
      avistamientos: 0,
      reportes_maltrato: 0,
      intervenciones_rescate: 0,
      denuncias_retiro_indebido: 0,
    },
  };
}

interface StoredRecord {
  id: string;
  scope: BackupScope;
  status: BackupStatus;
  fileName: string | null;
  storagePath: string | null;
  sizeBytes: number | null;
  sha256: string | null;
  tableCounts: Record<string, number> | null;
  collectionCounts: Record<string, number> | null;
  createdById: string;
  errorMessage: string | null;
  createdAt: Date;
  completedAt: Date | null;
}

function createInMemoryBackupPrisma() {
  const records: StoredRecord[] = [];
  const prisma = {
    records,
    backupRecord: {
      create: jest.fn(async ({ data }: { data: Partial<StoredRecord> }) => {
        const created: StoredRecord = {
          id: crypto.randomUUID(),
          scope: data.scope!,
          status: data.status ?? BackupStatus.EN_PROGRESO,
          fileName: data.fileName ?? null,
          storagePath: data.storagePath ?? null,
          sizeBytes: data.sizeBytes ?? null,
          sha256: data.sha256 ?? null,
          tableCounts: data.tableCounts ?? null,
          collectionCounts: data.collectionCounts ?? null,
          createdById: data.createdById!,
          errorMessage: data.errorMessage ?? null,
          createdAt: new Date(),
          completedAt: data.completedAt ?? null,
        };
        records.push(created);
        return { ...created };
      }),
      update: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Record<string, unknown>;
        }) => {
          const found = records.find((r) => r.id === where.id);
          if (!found) throw new Error('Not found');
          const clean: Record<string, unknown> = { ...data };
          for (const field of ['tableCounts', 'collectionCounts']) {
            const val = clean[field];
            if (
              val !== undefined &&
              val !== null &&
              typeof val === 'object' &&
              (val as { constructor?: { name?: string } }).constructor?.name !==
                'Object'
            ) {
              clean[field] = null;
            }
          }
          Object.assign(found, clean);
          return {
            ...found,
            createdBy: {
              id: ADMIN_ACTOR.userId,
              email: ADMIN_ACTOR.email,
              profile: { firstName: 'Admin', lastName: 'Petlink' },
            },
          };
        },
      ),
      findMany: jest.fn(async () =>
        [...records]
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .map((r) => ({
            ...r,
            createdBy: {
              id: ADMIN_ACTOR.userId,
              email: ADMIN_ACTOR.email,
              profile: { firstName: 'Admin', lastName: 'Petlink' },
            },
          })),
      ),
      findUnique: jest.fn(async ({ where }: { where: { id: string } }) => {
        const found = records.find((r) => r.id === where.id);
        if (!found) return null;
        return {
          ...found,
          createdBy: {
            id: ADMIN_ACTOR.userId,
            email: ADMIN_ACTOR.email,
            profile: { firstName: 'Admin', lastName: 'Petlink' },
          },
        };
      }),
    },
  };
  return prisma;
}

describe('BackupsService & Exporters (Sprint 4 Bloque 5 — aislado sin BD compartidas)', () => {
  let tempDir: string;
  let prismaMock: ReturnType<typeof createInMemoryBackupPrisma>;
  let postgresExporter: jest.Mocked<PostgresBackupExporterPort>;
  let mongoExporter: jest.Mocked<MongoBackupExporterPort>;
  let service: BackupsService;
  let netConnectSpy: jest.SpyInstance;
  let tlsConnectSpy: jest.SpyInstance;

  beforeEach(async () => {
    netConnectSpy = jest.spyOn(net.Socket.prototype, 'connect');
    tlsConnectSpy = jest.spyOn(tls, 'connect');

    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'petlink-backups-unit-'));
    prismaMock = createInMemoryBackupPrisma();

    postgresExporter = {
      exportBackup: jest.fn().mockResolvedValue(createFakePostgresDump()),
    };
    mongoExporter = {
      exportBackup: jest.fn().mockResolvedValue(createFakeMongoDump()),
    };

    const configMock = {
      get: jest.fn((key: string, defaultVal?: unknown) =>
        key === 'BACKUP_STORAGE_DIR' ? tempDir : defaultVal,
      ),
    } as unknown as ConfigService;

    service = new BackupsService(
      prismaMock as unknown as PrismaService,
      configMock,
      postgresExporter,
      mongoExporter,
    );
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it('1. genera un respaldo POSTGRESQL lógico comprimido con esquema, filas, conteos y SHA-256 sin conectar a BD reales', async () => {
    const result = await service.createBackup(
      BackupScope.POSTGRESQL,
      ADMIN_ACTOR,
    );

    expect(result.status).toBe(BackupStatus.COMPLETADO);
    expect(result.scope).toBe(BackupScope.POSTGRESQL);
    expect(result.fileName).toMatch(/^petlink-backup-postgresql-.*\.json\.gz$/);
    expect(result.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(result.sizeBytes).toBeGreaterThan(0);
    expect(result.tableCounts).toEqual({ users: 1, profiles: 1 });
    expect(result.collectionCounts).toBeNull();
    expect(
      (result as unknown as Record<string, unknown>).storagePath,
    ).toBeUndefined();

    expect(postgresExporter.exportBackup).toHaveBeenCalledTimes(1);
    expect(mongoExporter.exportBackup).not.toHaveBeenCalled();

    const filePath = path.join(tempDir, result.fileName!);
    const rawGz = await fs.readFile(filePath);
    const computedHash = crypto
      .createHash('sha256')
      .update(rawGz)
      .digest('hex');
    expect(computedHash).toBe(result.sha256);

    const parsed = JSON.parse(
      (await gunzipAsync(rawGz)).toString('utf-8'),
    ) as BackupArtifactPayload;
    expect(parsed.manifest.format).toBe(BACKUP_FORMAT_ID);
    expect(parsed.manifest.engines).toEqual(['postgresql']);
    expect(parsed.postgresql?.schema.enums).toHaveLength(1);
    expect(parsed.postgresql?.tables.users).toHaveLength(1);
    expect(parsed.mongodb).toBeUndefined();

    expect(netConnectSpy).not.toHaveBeenCalled();
    expect(tlsConnectSpy).not.toHaveBeenCalled();
  });

  it('2. genera un respaldo MONGODB preservando tipos BSON (ObjectId, Date) vía EJSON, índices y validadores', async () => {
    const result = await service.createBackup(BackupScope.MONGODB, ADMIN_ACTOR);

    expect(result.status).toBe(BackupStatus.COMPLETADO);
    expect(result.scope).toBe(BackupScope.MONGODB);
    expect(result.tableCounts).toBeNull();
    expect(result.collectionCounts).toEqual({
      reportes_mascotas: 1,
      avistamientos: 0,
      reportes_maltrato: 0,
      intervenciones_rescate: 0,
      denuncias_retiro_indebido: 0,
    });
    expect(mongoExporter.exportBackup).toHaveBeenCalledTimes(1);
    expect(postgresExporter.exportBackup).not.toHaveBeenCalled();

    const rawGz = await fs.readFile(path.join(tempDir, result.fileName!));
    const parsed = JSON.parse(
      (await gunzipAsync(rawGz)).toString('utf-8'),
    ) as BackupArtifactPayload;
    expect(parsed.mongodb?.serialization).toBe('EJSON-canonical');
    const restoredDoc = mongo.BSON.EJSON.deserialize(
      parsed.mongodb!.collections.reportes_mascotas.documents[0] as Record<
        string,
        unknown
      >,
    ) as { _id: unknown; createdAt: unknown };
    expect(restoredDoc._id).toBeInstanceOf(mongo.ObjectId);
    expect(restoredDoc.createdAt).toBeInstanceOf(Date);
    expect(parsed.mongodb?.collections.reportes_mascotas.indexes).toHaveLength(
      2,
    );
    expect(
      parsed.mongodb?.collections.reportes_mascotas.options,
    ).toHaveProperty('validator');
  });

  it('3. MongoBackupExporter serializa únicamente las 5 colecciones permitidas de PETLINK e ignora colecciones ajenas', async () => {
    const oid = new Types.ObjectId('65f000000000000000000099');
    const createdAt = new Date('2026-12-01T12:00:00.000Z');
    const mockDb = {
      databaseName: 'petlink_mongo_mock',
      listCollections: jest.fn(() => ({
        toArray: jest.fn().mockResolvedValue([
          {
            name: 'reportes_mascotas',
            options: { validator: { $jsonSchema: { bsonType: 'object' } } },
          },
          { name: 'coleccion_privada_ajena', options: {} },
        ]),
      })),
      collection: jest.fn((name: string) => ({
        find: jest.fn(() => ({
          toArray: jest
            .fn()
            .mockResolvedValue(
              name === 'reportes_mascotas'
                ? [{ _id: oid, nombreMascota: 'Luna', createdAt }]
                : [],
            ),
        })),
        indexes: jest
          .fn()
          .mockResolvedValue([{ name: '_id_', key: { _id: 1 } }]),
      })),
    };

    const mockConnection = {
      readyState: 1,
      db: mockDb,
    } as unknown as Connection;

    const configMock = {
      get: jest.fn().mockReturnValue('petlink_mongo_mock'),
    } as unknown as ConfigService;

    const exporter = new MongoBackupExporter(configMock, mockConnection);
    const dump = await exporter.exportBackup();

    expect(Object.keys(dump.collections)).toEqual([
      'reportes_mascotas',
      'avistamientos',
      'reportes_maltrato',
      'intervenciones_rescate',
      'denuncias_retiro_indebido',
    ]);
    expect(dump.collections).not.toHaveProperty('coleccion_privada_ajena');
    expect(dump.collectionCounts.reportes_mascotas).toBe(1);
    expect(dump.collections.avistamientos.exists).toBe(false);

    const deserialized = mongo.BSON.EJSON.deserialize(
      dump.collections.reportes_mascotas.documents[0] as Record<
        string,
        unknown
      >,
    ) as { _id: unknown; createdAt: unknown };
    expect(deserialized._id).toBeInstanceOf(mongo.ObjectId);
    expect(deserialized.createdAt).toBeInstanceOf(Date);
  });

  it('4. respaldo FULL incluye ambos motores (PostgreSQL + MongoDB) con sus conteos completos', async () => {
    const result = await service.createBackup(BackupScope.FULL, ADMIN_ACTOR);

    expect(result.status).toBe(BackupStatus.COMPLETADO);
    expect(result.tableCounts).toEqual({ users: 1, profiles: 1 });
    expect(result.collectionCounts?.reportes_mascotas).toBe(1);

    const rawGz = await fs.readFile(path.join(tempDir, result.fileName!));
    const parsed = JSON.parse(
      (await gunzipAsync(rawGz)).toString('utf-8'),
    ) as BackupArtifactPayload;
    expect(parsed.manifest.engines).toEqual(['postgresql', 'mongodb']);
    expect(parsed.postgresql).toBeDefined();
    expect(parsed.mongodb).toBeDefined();
  });

  it('5. error parcial en respaldo FULL marca FALLIDO, nunca COMPLETADO, no deja archivos residuales y sanitiza credenciales', async () => {
    mongoExporter.exportBackup.mockRejectedValueOnce(
      new Error(
        'Authentication failed at mongodb+srv://admin:SuperSecret123!@cluster0.mongodb.net/petlink_mongo with Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.signature12345',
      ),
    );

    await expect(
      service.createBackup(BackupScope.FULL, ADMIN_ACTOR),
    ).rejects.toThrow(InternalServerErrorException);

    expect(prismaMock.records).toHaveLength(1);
    const failed = prismaMock.records[0];
    expect(failed.status).toBe(BackupStatus.FALLIDO);
    expect(failed.fileName).toBeNull();
    expect(failed.storagePath).toBeNull();
    expect(failed.sha256).toBeNull();
    expect(failed.completedAt).toBeInstanceOf(Date);
    expect(failed.errorMessage).toContain('[MONGODB_URI_REDACTED]');
    expect(failed.errorMessage).not.toContain('SuperSecret123!');
    expect(failed.errorMessage).not.toContain('cluster0.mongodb.net');
    expect(failed.errorMessage).not.toContain('eyJhbGciOiJIUzI1NiJ9');

    const filesInDir = await fs.readdir(tempDir);
    expect(filesInDir).toEqual([]);
  });

  it('6. verifica integridad correctamente cuando el archivo no ha sido alterado y detecta corrupción/alteración', async () => {
    const created = await service.createBackup(
      BackupScope.POSTGRESQL,
      ADMIN_ACTOR,
    );

    const okCheck = await service.verifyBackup(created.id);
    expect(okCheck.valid).toBe(true);
    expect(okCheck.fileExists).toBe(true);
    expect(okCheck.hashMatches).toBe(true);
    expect(okCheck.decompressed).toBe(true);
    expect(okCheck.structureValid).toBe(true);

    // Corromper el archivo en disco
    const storedPath = path.join(tempDir, created.fileName!);
    await fs.writeFile(storedPath, Buffer.from('corrupted-payload-bytes'));

    const corruptedCheck = await service.verifyBackup(created.id);
    expect(corruptedCheck.valid).toBe(false);
    expect(corruptedCheck.fileExists).toBe(true);
    expect(corruptedCheck.hashMatches).toBe(false);
    expect(corruptedCheck.decompressed).toBe(false);
    expect(corruptedCheck.reason).toMatch(/SHA-256/i);

    // También debe rechazar la descarga del archivo alterado
    await expect(service.prepareDownload(created.id)).rejects.toThrow(
      ConflictException,
    );
  });

  it('7. rechaza descargar o verificar respaldos FALLIDO y EN_PROGRESO', async () => {
    postgresExporter.exportBackup.mockRejectedValueOnce(
      new Error(
        'Timeout en postgresql://postgres:secret@db.host:5432/postgres',
      ),
    );

    await expect(
      service.createBackup(BackupScope.POSTGRESQL, ADMIN_ACTOR),
    ).rejects.toThrow(InternalServerErrorException);

    const failedId = prismaMock.records[0].id;
    await expect(service.prepareDownload(failedId)).rejects.toThrow(
      ConflictException,
    );
    await expect(service.verifyBackup(failedId)).rejects.toThrow(
      ConflictException,
    );
  });

  it('8. bloquea manipulación de rutas (path traversal) y directorios públicos del frontend', async () => {
    const unsafeConfig = {
      get: jest.fn((key: string) =>
        key === 'BACKUP_STORAGE_DIR'
          ? path.resolve('/repo/frontend/public/backups')
          : undefined,
      ),
    } as unknown as ConfigService;

    const unsafeService = new BackupsService(
      prismaMock as unknown as PrismaService,
      unsafeConfig,
      postgresExporter,
      mongoExporter,
    );
    expect(() => unsafeService.getStorageDirectory()).toThrow(
      InternalServerErrorException,
    );

    // Simular un registro manipulado en BD intentando path traversal
    const tamperedId = crypto.randomUUID();
    prismaMock.records.push({
      id: tamperedId,
      scope: BackupScope.POSTGRESQL,
      status: BackupStatus.COMPLETADO,
      fileName: '../../.env',
      storagePath: path.resolve(tempDir, '../../.env'),
      sizeBytes: 120,
      sha256: 'a'.repeat(64),
      tableCounts: null,
      collectionCounts: null,
      createdById: ADMIN_ACTOR.userId,
      errorMessage: null,
      createdAt: new Date(),
      completedAt: new Date(),
    });

    const verification = await service.verifyBackup(tamperedId);
    expect(verification.valid).toBe(false);
    expect(verification.fileExists).toBe(false);
    await expect(service.prepareDownload(tamperedId)).rejects.toThrow(
      ConflictException,
    );
    await expect(service.findByIdForAdmin('../etc/passwd')).rejects.toThrow(
      BadRequestException,
    );
    await expect(
      service.findByIdForAdmin('00000000-0000-4000-8000-000000009999'),
    ).rejects.toThrow(NotFoundException);
  });

  it('9. sanitizeBackupErrorMessage oculta URIs PostgreSQL, MongoDB, JWT y contraseñas', () => {
    const raw = new Error(
      'Fallo en postgresql://postgres:pass123@db.supabase.co:5432/postgres y password=mi_clave_secreta api_key=abc123',
    );
    const sanitized = sanitizeBackupErrorMessage(raw);
    expect(sanitized).toContain('[POSTGRES_URI_REDACTED]');
    expect(sanitized).toContain('password=[REDACTED]');
    expect(sanitized).toContain('api_key=[REDACTED]');
    expect(sanitized).not.toContain('pass123');
    expect(sanitized).not.toContain('mi_clave_secreta');
    expect(sanitized).not.toContain('abc123');
  });

  it('10. PostgresBackupExporter usa DIRECT_URL, transacción REPEATABLE READ READ ONLY, incluye tablas del equipo y omite activeSessionId sin conectar a BD reales', async () => {
    expect(POSTGRES_BACKUP_TABLES).toContain('adoption_follow_ups');
    expect(POSTGRES_BACKUP_TABLES).toContain('donations');
    expect(POSTGRES_BACKUP_TABLES).toContain('user_audit_logs');
    expect(POSTGRES_BACKUP_TABLES).not.toContain('backup_records');
    expect(POSTGRES_REDACTED_COLUMNS.users).toEqual(['activeSessionId']);

    const executedQueries: string[] = [];
    const connectSpy = jest
      .spyOn(pg.Client.prototype, 'connect')
      .mockResolvedValue(undefined as never);
    const endSpy = jest
      .spyOn(pg.Client.prototype, 'end')
      .mockResolvedValue(undefined as never);
    const querySpy = jest
      .spyOn(pg.Client.prototype, 'query')
      .mockImplementation((async (sql: unknown) => {
        const text = String(sql);
        executedQueries.push(text);
        if (text.includes('information_schema.tables')) {
          return { rows: [{ table_name: 'users' }] };
        }
        if (text.includes('pg_enum')) {
          return {
            rows: [{ enum_name: 'GlobalRole', enum_value: 'ADMINISTRADOR' }],
          };
        }
        if (text.includes('information_schema.columns')) {
          return {
            rows: [
              {
                table_name: 'users',
                column_name: 'id',
                data_type: 'uuid',
                udt_name: 'uuid',
                is_nullable: 'NO',
                column_default: null,
                ordinal_position: 1,
              },
              {
                table_name: 'users',
                column_name: 'email',
                data_type: 'character varying',
                udt_name: 'varchar',
                is_nullable: 'NO',
                column_default: null,
                ordinal_position: 2,
              },
              {
                table_name: 'users',
                column_name: 'activeSessionId',
                data_type: 'uuid',
                udt_name: 'uuid',
                is_nullable: 'YES',
                column_default: null,
                ordinal_position: 3,
              },
            ],
          };
        }
        if (text.includes('pg_indexes')) {
          return {
            rows: [
              {
                tablename: 'users',
                indexname: 'users_email_key',
                indexdef: 'CREATE UNIQUE INDEX users_email_key ON public.users',
              },
            ],
          };
        }
        if (text.includes('information_schema.table_constraints')) {
          return { rows: [] };
        }
        if (text.includes('FROM "public"."users"')) {
          return {
            rows: [{ id: ADMIN_ACTOR.userId, email: ADMIN_ACTOR.email }],
          };
        }
        return { rows: [] };
      }) as never);

    const configMock = {
      get: jest.fn((key: string) => {
        if (key === 'DIRECT_URL') {
          return 'postgresql://postgres:synthetic@127.0.0.1:5432/petlink_test';
        }
        if (key === 'DATABASE_URL') {
          return 'postgresql://postgres:pooler@127.0.0.1:6543/petlink_test?pgbouncer=true';
        }
        return undefined;
      }),
    } as unknown as ConfigService;

    const exporter = new PostgresBackupExporter(configMock);
    const dump = await exporter.exportBackup();

    expect(connectSpy).toHaveBeenCalledTimes(1);
    expect(endSpy).toHaveBeenCalledTimes(1);
    expect(querySpy).toHaveBeenCalled();
    expect(executedQueries[0]).toBe(
      'BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY',
    );
    const selectUsersQuery = executedQueries.find((q) =>
      q.includes('FROM "public"."users"'),
    );
    expect(selectUsersQuery).toBeDefined();
    expect(selectUsersQuery).toContain('"id", "email"');
    expect(selectUsersQuery).not.toContain('activeSessionId');
    expect(dump.tableCounts).toEqual({ users: 1 });
    expect(dump.schema.enums).toEqual([
      { name: 'GlobalRole', values: ['ADMINISTRADOR'] },
    ]);
    expect(netConnectSpy).not.toHaveBeenCalled();
    expect(tlsConnectSpy).not.toHaveBeenCalled();
  });

  it('11. rechaza con ConflictException si se solicita un segundo respaldo concurrente', async () => {
    let markStarted!: () => void;
    const started = new Promise<void>((resolve) => {
      markStarted = resolve;
    });
    let releaseFirst!: () => void;
    postgresExporter.exportBackup.mockImplementationOnce(
      () =>
        new Promise<PostgresBackupDump>((resolve) => {
          markStarted();
          releaseFirst = () => resolve(createFakePostgresDump());
        }),
    );

    const firstPromise = service.createBackup(
      BackupScope.POSTGRESQL,
      ADMIN_ACTOR,
    );
    await started;

    await expect(
      service.createBackup(BackupScope.MONGODB, ADMIN_ACTOR),
    ).rejects.toThrow(ConflictException);

    releaseFirst();
    const firstResult = await firstPromise;
    expect(firstResult.status).toBe(BackupStatus.COMPLETADO);
  });
});
