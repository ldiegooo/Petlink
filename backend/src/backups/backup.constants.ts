/**
 * Constantes y listas blancas (allowlists) del sistema de respaldos PETLINK.
 *
 * Solo se respaldan las tablas propias del esquema `public` de PETLINK en
 * PostgreSQL y las 5 colecciones documentadas en `PETLINK_MONGO.md` en MongoDB.
 * Nunca se incluyen esquemas internos de Supabase (`auth`, `storage`, `realtime`),
 * variables de entorno ni credenciales.
 */

export const BACKUP_FORMAT_ID = 'petlink-logical-backup' as const;
export const BACKUP_FORMAT_VERSION = '1.0.0' as const;

/**
 * Tablas del esquema `public` de PETLINK en orden topológico de claves foráneas.
 * Se excluye `backup_records` para evitar autorreferencia circular con el
 * registro EN_PROGRESO que se está generando.
 */
export const POSTGRES_BACKUP_TABLES = [
  'users',
  'profiles',
  'shelters',
  'shelter_verifications',
  'rescuer_requests',
  'rescuer_request_reviews',
  'shelter_affiliations',
  'shelter_affiliation_history',
  'adoption_pets',
  'medical_records',
  'adoption_applications',
  'adoption_follow_ups',
  'donations',
  'user_audit_logs',
  '_prisma_migrations',
] as const;

/**
 * Columnas excluidas de la exportación de filas por seguridad operativa
 * (por ejemplo, identificadores efímeros de sesión activa).
 * Los nombres deben coincidir exactamente con las columnas físicas en PostgreSQL.
 */
export const POSTGRES_REDACTED_COLUMNS: Readonly<
  Record<string, readonly string[]>
> = {
  users: ['activeSessionId'],
};

/**
 * Colecciones aprobadas de PETLINK en MongoDB Atlas (`PETLINK_MONGO.md`).
 */
export const MONGO_BACKUP_COLLECTIONS = [
  'reportes_mascotas',
  'avistamientos',
  'reportes_maltrato',
  'intervenciones_rescate',
  'denuncias_retiro_indebido',
] as const;

/**
 * Patrón estricto para nombres de archivo de respaldo generados por el servidor.
 * Previene traversal de rutas y manipulación del nombre de archivo.
 */
export const BACKUP_FILENAME_REGEX =
  /^petlink-backup-(full|postgresql|mongodb)-\d{8}T\d{6}Z-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.json\.gz$/;

export const BACKUP_RETENTION_POLICY_NOTE =
  'Los respaldos se conservan de forma privada sin eliminación automática. La depuración histórica requiere intervención administrativa explícita.';

export const POSTGRES_BACKUP_EXPORTER = Symbol('POSTGRES_BACKUP_EXPORTER');
export const MONGO_BACKUP_EXPORTER = Symbol('MONGO_BACKUP_EXPORTER');
