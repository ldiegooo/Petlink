import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client } from 'pg';
import {
  POSTGRES_BACKUP_TABLES,
  POSTGRES_REDACTED_COLUMNS,
} from '../backup.constants';
import {
  PostgresBackupDump,
  PostgresBackupExporterPort,
  PostgresColumnMetadata,
  PostgresConstraintMetadata,
  PostgresEnumMetadata,
  PostgresIndexMetadata,
} from '../backup.types';

function quoteIdentifier(identifier: string): string {
  return `"${identifier.replace(/"/g, '""')}"`;
}

/**
 * Exportador lógico de PostgreSQL (esquema `public` de PETLINK).
 *
 * No abre conexiones durante la inicialización del módulo: solo conecta
 * cuando un administrador ejecuta explícitamente un respaldo POSTGRESQL o FULL.
 * Utiliza una transacción `REPEATABLE READ READ ONLY` para obtener una
 * fotografía consistente sin bloquear escrituras ni depender de `pg_dump`.
 */
@Injectable()
export class PostgresBackupExporter implements PostgresBackupExporterPort {
  constructor(private readonly configService: ConfigService) {}

  async exportBackup(): Promise<PostgresBackupDump> {
    const directUrl = this.configService.get<string>('DIRECT_URL')?.trim();
    const databaseUrl = this.configService.get<string>('DATABASE_URL')?.trim();
    const connectionString = directUrl || databaseUrl;

    if (!connectionString) {
      throw new Error(
        'No se encontró configuración de conexión PostgreSQL (DIRECT_URL o DATABASE_URL).',
      );
    }

    if (
      !connectionString.startsWith('postgresql://') &&
      !connectionString.startsWith('postgres://')
    ) {
      throw new Error(
        'La cadena de conexión PostgreSQL configurada no tiene un protocolo válido.',
      );
    }

    const client = new Client({
      connectionString,
      connectionTimeoutMillis: 15_000,
      statement_timeout: 60_000,
    });

    await client.connect();

    try {
      await client.query(
        'BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY',
      );

      const allowlist = [...POSTGRES_BACKUP_TABLES];

      const existingTablesResult = await client.query<{ table_name: string }>(
        `SELECT table_name
         FROM information_schema.tables
         WHERE table_schema = 'public'
           AND table_type = 'BASE TABLE'
           AND table_name = ANY($1::text[])`,
        [allowlist],
      );

      const existingSet = new Set(
        existingTablesResult.rows.map((r) => r.table_name),
      );
      const orderedExistingTables = allowlist.filter((t) => existingSet.has(t));

      const enumsResult = await client.query<{
        enum_name: string;
        enum_value: string;
      }>(
        `SELECT t.typname AS enum_name, e.enumlabel AS enum_value
         FROM pg_type t
         JOIN pg_enum e ON t.oid = e.enumtypid
         JOIN pg_namespace n ON n.oid = t.typnamespace
         WHERE n.nspname = 'public'
         ORDER BY t.typname, e.enumsortorder`,
      );

      const enumMap = new Map<string, string[]>();
      for (const row of enumsResult.rows) {
        const current = enumMap.get(row.enum_name) ?? [];
        current.push(row.enum_value);
        enumMap.set(row.enum_name, current);
      }
      const enums: PostgresEnumMetadata[] = Array.from(enumMap.entries()).map(
        ([name, values]) => ({ name, values }),
      );

      const columnsResult = await client.query<{
        table_name: string;
        column_name: string;
        data_type: string;
        udt_name: string;
        is_nullable: string;
        column_default: string | null;
        ordinal_position: number;
      }>(
        `SELECT table_name, column_name, data_type, udt_name, is_nullable, column_default, ordinal_position
         FROM information_schema.columns
         WHERE table_schema = 'public'
           AND table_name = ANY($1::text[])
         ORDER BY table_name, ordinal_position`,
        [orderedExistingTables],
      );

      const columns: PostgresColumnMetadata[] = columnsResult.rows.map((r) => ({
        tableName: r.table_name,
        columnName: r.column_name,
        dataType: r.data_type,
        udtName: r.udt_name,
        isNullable: r.is_nullable === 'YES',
        columnDefault: r.column_default,
        ordinalPosition: Number(r.ordinal_position),
      }));

      const indexesResult = await client.query<{
        tablename: string;
        indexname: string;
        indexdef: string;
      }>(
        `SELECT tablename, indexname, indexdef
         FROM pg_indexes
         WHERE schemaname = 'public'
           AND tablename = ANY($1::text[])
         ORDER BY tablename, indexname`,
        [orderedExistingTables],
      );

      const indexes: PostgresIndexMetadata[] = indexesResult.rows.map((r) => ({
        tableName: r.tablename,
        indexName: r.indexname,
        indexDef: r.indexdef,
      }));

      const constraintsResult = await client.query<{
        table_name: string;
        constraint_name: string;
        constraint_type: string;
        column_name: string | null;
        referenced_table: string | null;
        referenced_column: string | null;
      }>(
        `SELECT
           tc.table_name,
           tc.constraint_name,
           tc.constraint_type,
           kcu.column_name,
           ccu.table_name AS referenced_table,
           ccu.column_name AS referenced_column
         FROM information_schema.table_constraints tc
         LEFT JOIN information_schema.key_column_usage kcu
           ON tc.constraint_name = kcu.constraint_name
          AND tc.table_schema = kcu.table_schema
         LEFT JOIN information_schema.constraint_column_usage ccu
           ON tc.constraint_name = ccu.constraint_name
          AND tc.table_schema = ccu.table_schema
          AND tc.constraint_type = 'FOREIGN KEY'
         WHERE tc.table_schema = 'public'
           AND tc.table_name = ANY($1::text[])
         ORDER BY tc.table_name, tc.constraint_name, kcu.ordinal_position`,
        [orderedExistingTables],
      );

      const constraints: PostgresConstraintMetadata[] =
        constraintsResult.rows.map((r) => ({
          tableName: r.table_name,
          constraintName: r.constraint_name,
          constraintType: r.constraint_type,
          columnName: r.column_name,
          referencedTable: r.referenced_table,
          referencedColumn: r.referenced_column,
        }));

      const tables: Record<string, Record<string, unknown>[]> = {};
      const tableCounts: Record<string, number> = {};

      for (const tableName of orderedExistingTables) {
        const redacted = new Set(POSTGRES_REDACTED_COLUMNS[tableName] ?? []);
        const tableColumns = columns
          .filter(
            (c) => c.tableName === tableName && !redacted.has(c.columnName),
          )
          .map((c) => quoteIdentifier(c.columnName));

        if (tableColumns.length === 0) {
          tables[tableName] = [];
          tableCounts[tableName] = 0;
          continue;
        }

        const rowsResult = await client.query<Record<string, unknown>>(
          `SELECT ${tableColumns.join(', ')} FROM "public".${quoteIdentifier(tableName)}`,
        );

        tables[tableName] = rowsResult.rows;
        tableCounts[tableName] = rowsResult.rows.length;
      }

      await client.query('COMMIT');

      return {
        engine: 'postgresql',
        schemaName: 'public',
        exportedAt: new Date().toISOString(),
        schema: {
          enums,
          columns,
          indexes,
          constraints,
        },
        tables,
        tableCounts,
      };
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      await client.end().catch(() => undefined);
    }
  }
}
