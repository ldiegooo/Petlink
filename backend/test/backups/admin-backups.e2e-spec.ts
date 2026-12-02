import * as crypto from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { promisify } from 'node:util';
import * as zlib from 'node:zlib';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { mongo, Types } from 'mongoose';
import * as request from 'supertest';
import { AdminBackupsController } from '../../src/backups/admin-backups.controller';
import {
  BACKUP_FORMAT_ID,
  MONGO_BACKUP_EXPORTER,
  POSTGRES_BACKUP_EXPORTER,
} from '../../src/backups/backup.constants';
import {
  BackupArtifactPayload,
  MongoBackupDump,
  MongoBackupExporterPort,
  PostgresBackupDump,
  PostgresBackupExporterPort,
} from '../../src/backups/backup.types';
import { BackupsService } from '../../src/backups/backups.service';
import {
  authTestProviders,
  createConfigMock,
  createPrismaMock,
  TEST_USERS,
} from '../helpers/app-test.module';
import { generateSupabaseToken } from '../helpers/jwt-test.helper';

const gunzipAsync = promisify(zlib.gunzip);

function buildMockPostgresDump(): PostgresBackupDump {
  return {
    engine: 'postgresql',
    schemaName: 'public',
    exportedAt: '2026-12-01T18:10:00.000Z',
    schema: {
      enums: [
        {
          name: 'GlobalRole',
          values: ['USUARIO', 'RESCATISTA', 'ADMINISTRADOR'],
        },
      ],
      columns: [],
      indexes: [],
      constraints: [],
    },
    tables: {
      users: [
        {
          id: TEST_USERS.administrador.id,
          email: TEST_USERS.administrador.email,
        },
      ],
      shelters: [
        { id: '00000000-0000-4000-8000-000000000501', name: 'Refugio Test' },
      ],
    },
    tableCounts: {
      users: 1,
      shelters: 1,
    },
  };
}

function buildMockMongoDump(): MongoBackupDump {
  const sampleId = new Types.ObjectId('65f000000000000000000010');
  const serialized = mongo.BSON.EJSON.serialize(
    {
      _id: sampleId,
      tipoReporte: 'PERDIDA',
      especie: 'GATO',
      createdAt: new Date('2026-12-01T18:05:00.000Z'),
    },
    { relaxed: false },
  );

  return {
    engine: 'mongodb',
    dbName: 'petlink_mongo_e2e',
    exportedAt: '2026-12-01T18:10:00.000Z',
    serialization: 'EJSON-canonical',
    collections: {
      reportes_mascotas: {
        exists: true,
        options: { validator: { $jsonSchema: { bsonType: 'object' } } },
        indexes: [{ name: '_id_', key: { _id: 1 } }],
        documents: [serialized],
      },
      avistamientos: {
        exists: true,
        options: null,
        indexes: [],
        documents: [],
      },
      reportes_maltrato: {
        exists: true,
        options: null,
        indexes: [],
        documents: [],
      },
      intervenciones_rescate: {
        exists: true,
        options: null,
        indexes: [],
        documents: [],
      },
      denuncias_retiro_indebido: {
        exists: true,
        options: null,
        indexes: [],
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

describe('Sistema de respaldos administrativos (E2E — Sprint 4 Bloque 5)', () => {
  let app: INestApplication;
  let tempStorageDir: string;
  let prismaMock: ReturnType<typeof createPrismaMock>;
  let postgresExporter: jest.Mocked<PostgresBackupExporterPort>;
  let mongoExporter: jest.Mocked<MongoBackupExporterPort>;

  let adminToken: string;
  let usuarioToken: string;
  let rescatistaToken: string;
  let inactivoToken: string;

  beforeAll(() => {
    adminToken = generateSupabaseToken(TEST_USERS.administrador.supabaseUid);
    usuarioToken = generateSupabaseToken(TEST_USERS.usuario.supabaseUid);
    rescatistaToken = generateSupabaseToken(TEST_USERS.rescatista.supabaseUid);
    inactivoToken = generateSupabaseToken(TEST_USERS.inactivo.supabaseUid);
  });

  beforeEach(async () => {
    tempStorageDir = await fs.mkdtemp(
      path.join(os.tmpdir(), 'petlink-backups-e2e-'),
    );
    prismaMock = createPrismaMock();
    postgresExporter = {
      exportBackup: jest.fn().mockResolvedValue(buildMockPostgresDump()),
    };
    mongoExporter = {
      exportBackup: jest.fn().mockResolvedValue(buildMockMongoDump()),
    };

    const configMock = createConfigMock({
      BACKUP_STORAGE_DIR: tempStorageDir,
    });

    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [AdminBackupsController],
      providers: [
        ...authTestProviders(prismaMock, configMock),
        BackupsService,
        { provide: POSTGRES_BACKUP_EXPORTER, useValue: postgresExporter },
        { provide: MONGO_BACKUP_EXPORTER, useValue: mongoExporter },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
    await fs.rm(tempStorageDir, { recursive: true, force: true });
  });

  describe('1. Control de acceso exclusivo para ADMINISTRADOR', () => {
    it('rechaza peticiones sin token con 401 y cuentas USUARIO / RESCATISTA / inactivas con 403', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/admin/backups')
        .expect(401);

      await request(app.getHttpServer())
        .post('/api/v1/admin/backups')
        .set('Authorization', `Bearer ${usuarioToken}`)
        .send({ scope: 'POSTGRESQL' })
        .expect(403);

      await request(app.getHttpServer())
        .get('/api/v1/admin/backups')
        .set('Authorization', `Bearer ${rescatistaToken}`)
        .expect(403);

      await request(app.getHttpServer())
        .post('/api/v1/admin/backups')
        .set('Authorization', `Bearer ${inactivoToken}`)
        .send({ scope: 'FULL' })
        .expect(403);
    });
  });

  describe('2. Generación, historial, verificación y descarga autenticada', () => {
    it('genera respaldo POSTGRESQL, verifica integridad, consulta historial y descarga archivo íntegro sin exponer storagePath', async () => {
      const createRes = await request(app.getHttpServer())
        .post('/api/v1/admin/backups')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ scope: 'POSTGRESQL' })
        .expect(201);

      const backup = createRes.body;
      expect(backup.status).toBe('COMPLETADO');
      expect(backup.scope).toBe('POSTGRESQL');
      expect(backup.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(backup.tableCounts).toEqual({ users: 1, shelters: 1 });
      expect(backup.collectionCounts).toBeNull();
      expect(backup.storagePath).toBeUndefined();

      // Historial
      const listRes = await request(app.getHttpServer())
        .get('/api/v1/admin/backups')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(listRes.body).toHaveLength(1);
      expect(listRes.body[0].id).toBe(backup.id);
      expect(listRes.body[0].createdBy.email).toBe(
        TEST_USERS.administrador.email,
      );

      // Detalle
      const detailRes = await request(app.getHttpServer())
        .get(`/api/v1/admin/backups/${backup.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(detailRes.body.id).toBe(backup.id);

      // Verificación de integridad
      const verifyRes = await request(app.getHttpServer())
        .get(`/api/v1/admin/backups/${backup.id}/verify`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(verifyRes.body.valid).toBe(true);
      expect(verifyRes.body.hashMatches).toBe(true);
      expect(verifyRes.body.structureValid).toBe(true);

      // Descarga autenticada con headers seguros
      const downloadRes = await request(app.getHttpServer())
        .get(`/api/v1/admin/backups/${backup.id}/download`)
        .set('Authorization', `Bearer ${adminToken}`)
        .buffer(true)
        .parse((res, cb) => {
          const chunks: Buffer[] = [];
          res.on('data', (chunk: Buffer) => chunks.push(chunk));
          res.on('end', () => cb(null, Buffer.concat(chunks)));
        })
        .expect(200);

      expect(downloadRes.headers['content-type']).toContain('application/gzip');
      expect(downloadRes.headers['content-disposition']).toContain(
        `filename="${backup.fileName}"`,
      );
      expect(downloadRes.headers['x-backup-sha256']).toBe(backup.sha256);
      expect(downloadRes.headers['cache-control']).toBe('no-store');
      expect(downloadRes.headers['x-content-type-options']).toBe('nosniff');

      const downloadedBytes = downloadRes.body as Buffer;
      const hash = crypto
        .createHash('sha256')
        .update(downloadedBytes)
        .digest('hex');
      expect(hash).toBe(backup.sha256);

      const parsed = JSON.parse(
        (await gunzipAsync(downloadedBytes)).toString('utf-8'),
      ) as BackupArtifactPayload;
      expect(parsed.manifest.format).toBe(BACKUP_FORMAT_ID);
      expect(parsed.postgresql?.tableCounts).toEqual({ users: 1, shelters: 1 });

      // No administradores tampoco pueden descargar ni verificar
      await request(app.getHttpServer())
        .get(`/api/v1/admin/backups/${backup.id}/download`)
        .set('Authorization', `Bearer ${usuarioToken}`)
        .expect(403);
    });

    it('genera respaldo MONGODB y respaldo FULL con ambos motores y conteos', async () => {
      const mongoRes = await request(app.getHttpServer())
        .post('/api/v1/admin/backups')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ scope: 'MONGODB' })
        .expect(201);

      expect(mongoRes.body.status).toBe('COMPLETADO');
      expect(mongoRes.body.collectionCounts.reportes_mascotas).toBe(1);
      expect(mongoRes.body.tableCounts).toBeNull();

      const fullRes = await request(app.getHttpServer())
        .post('/api/v1/admin/backups')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ scope: 'FULL' })
        .expect(201);

      expect(fullRes.body.status).toBe('COMPLETADO');
      expect(fullRes.body.tableCounts).toEqual({ users: 1, shelters: 1 });
      expect(fullRes.body.collectionCounts.reportes_mascotas).toBe(1);

      const stored = await fs.readFile(
        path.join(tempStorageDir, fullRes.body.fileName),
      );
      const parsed = JSON.parse(
        (await gunzipAsync(stored)).toString('utf-8'),
      ) as BackupArtifactPayload;
      expect(parsed.manifest.engines).toEqual(['postgresql', 'mongodb']);
      expect(parsed.postgresql).toBeDefined();
      expect(parsed.mongodb).toBeDefined();
    });
  });

  describe('3. Fallos parciales, corrupción, sanitización y protección contra path traversal', () => {
    it('marca respaldo FULL como FALLIDO si falla uno de los motores, sanitiza secretos y rechaza su descarga', async () => {
      mongoExporter.exportBackup.mockRejectedValueOnce(
        new Error(
          'Atlas error mongodb+srv://petlink:SecretPass99@cluster.mongodb.net/petlink_mongo',
        ),
      );

      const failRes = await request(app.getHttpServer())
        .post('/api/v1/admin/backups')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ scope: 'FULL' })
        .expect(500);

      expect(failRes.body.status).toBe('FALLIDO');
      expect(failRes.body.message).toContain('[MONGODB_URI_REDACTED]');
      expect(failRes.body.message).not.toContain('SecretPass99');
      expect(failRes.body.backupId).toBeDefined();

      // El historial refleja FALLIDO y mensaje sanitizado
      const listRes = await request(app.getHttpServer())
        .get('/api/v1/admin/backups')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(listRes.body[0].status).toBe('FALLIDO');
      expect(listRes.body[0].errorMessage).not.toContain('SecretPass99');

      // Descarga de respaldo fallido rechazada con 409
      await request(app.getHttpServer())
        .get(`/api/v1/admin/backups/${failRes.body.backupId}/download`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(409);
    });

    it('detecta archivo corrupto al verificar y bloquea su descarga', async () => {
      const createRes = await request(app.getHttpServer())
        .post('/api/v1/admin/backups')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ scope: 'POSTGRESQL' })
        .expect(201);

      const targetPath = path.join(tempStorageDir, createRes.body.fileName);
      await fs.writeFile(targetPath, Buffer.from('archivo-manipulado'));

      const verifyRes = await request(app.getHttpServer())
        .get(`/api/v1/admin/backups/${createRes.body.id}/verify`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(verifyRes.body.valid).toBe(false);
      expect(verifyRes.body.hashMatches).toBe(false);

      await request(app.getHttpServer())
        .get(`/api/v1/admin/backups/${createRes.body.id}/download`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(409);
    });

    it('rechaza campos arbitrarios de ruta en el payload, path traversal en :id y no expone eliminación de archivos', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/admin/backups')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ scope: 'POSTGRESQL', storagePath: '../../../etc/passwd' })
        .expect(400);

      await request(app.getHttpServer())
        .get('/api/v1/admin/backups/..%2F..%2F.env/download')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(400);

      await request(app.getHttpServer())
        .delete('/api/v1/admin/backups/00000000-0000-4000-8000-000000000999')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);
    });
  });
});
