import { Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectConnection } from '@nestjs/mongoose';
import { mongo, type Connection } from 'mongoose';
import { MONGO_BACKUP_COLLECTIONS } from '../backup.constants';
import {
  MongoBackupDump,
  MongoBackupExporterPort,
  MongoCollectionDump,
} from '../backup.types';

/**
 * Exportador lógico de MongoDB Atlas (colecciones aprobadas en PETLINK_MONGO.md).
 *
 * Usa la conexión existente administrada por Mongoose (`@Optional() @InjectConnection()`),
 * preservando tipos BSON (ObjectId, Date, GeoJSON, Decimal128) mediante EJSON
 * canónico, además de los índices y validadores `$jsonSchema` de cada colección.
 */
@Injectable()
export class MongoBackupExporter implements MongoBackupExporterPort {
  constructor(
    private readonly configService: ConfigService,
    @Optional() @InjectConnection() private readonly connection?: Connection,
  ) {}

  async exportBackup(): Promise<MongoBackupDump> {
    const db = this.connection?.db;
    const isConnected = this.connection?.readyState === 1;

    if (!db || !isConnected) {
      throw new Error(
        'La conexión con MongoDB no está disponible para generar el respaldo.',
      );
    }

    const dbName =
      db.databaseName ||
      this.configService.get<string>('MONGODB_DB_NAME', 'petlink_mongo');

    const listed = await db.listCollections({}, { nameOnly: false }).toArray();

    const collectionInfoMap = new Map<
      string,
      { options?: Record<string, unknown> }
    >();
    for (const info of listed) {
      if (info && typeof info.name === 'string') {
        collectionInfoMap.set(info.name, {
          options:
            'options' in info &&
            info.options &&
            typeof info.options === 'object'
              ? (info.options as Record<string, unknown>)
              : undefined,
        });
      }
    }

    const collections: Record<string, MongoCollectionDump> = {};
    const collectionCounts: Record<string, number> = {};

    for (const name of MONGO_BACKUP_COLLECTIONS) {
      const metadata = collectionInfoMap.get(name);
      if (!metadata) {
        collections[name] = {
          exists: false,
          options: null,
          indexes: [],
          documents: [],
        };
        collectionCounts[name] = 0;
        continue;
      }

      const collection = db.collection(name);
      const [rawDocs, rawIndexes] = await Promise.all([
        collection.find({}).toArray(),
        collection.indexes(),
      ]);

      const serializedDocs = rawDocs.map((doc) =>
        mongo.BSON.EJSON.serialize(doc, { relaxed: false }),
      );
      const serializedOptions = metadata.options
        ? (mongo.BSON.EJSON.serialize(metadata.options, {
            relaxed: false,
          }) as Record<string, unknown>)
        : null;
      const serializedIndexes = rawIndexes.map(
        (idx) =>
          mongo.BSON.EJSON.serialize(idx, {
            relaxed: false,
          }) as Record<string, unknown>,
      );

      collections[name] = {
        exists: true,
        options: serializedOptions,
        indexes: serializedIndexes,
        documents: serializedDocs,
      };
      collectionCounts[name] = serializedDocs.length;
    }

    return {
      engine: 'mongodb',
      dbName,
      exportedAt: new Date().toISOString(),
      serialization: 'EJSON-canonical',
      collections,
      collectionCounts,
    };
  }
}
