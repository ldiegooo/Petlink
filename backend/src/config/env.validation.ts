import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  validateSync,
} from 'class-validator';

export enum Environment {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

const SENSITIVE_VARIABLES = new Set([
  'DATABASE_URL',
  'DIRECT_URL',
  'SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_JWT_SECRET',
  'MONGODB_URI',
  'MERCADO_PAGO_ACCESS_TOKEN',
  'MERCADO_PAGO_PUBLIC_KEY',
  'MERCADO_PAGO_WEBHOOK_SECRET',
]);

export class EnvironmentVariables {
  @IsEnum(Environment, {
    message: 'NODE_ENV debe ser uno de: development, production, test',
  })
  @IsOptional()
  NODE_ENV: Environment = Environment.Development;

  @IsNumber({}, { message: 'PORT debe ser un número entero válido' })
  @Min(1, { message: 'PORT debe ser mayor a 0' })
  @Max(65535, { message: 'PORT no puede ser mayor a 65535' })
  @IsOptional()
  PORT: number = 3000;

  @IsString({ message: 'API_PREFIX debe ser una cadena de texto' })
  @IsOptional()
  API_PREFIX: string = 'api/v1';

  @IsString({ message: 'FRONTEND_URL debe ser una cadena de texto válida' })
  @IsOptional()
  FRONTEND_URL: string = 'http://localhost:5173';

  @IsString({ message: 'BACKEND_URL debe ser una URL pública válida' })
  @IsOptional()
  BACKEND_URL?: string;

  // Persistencia Relacional - PostgreSQL en Supabase (Prisma - S2-02)
  @IsNotEmpty({
    message: 'DATABASE_URL no puede ser una cadena vacía si se define',
  })
  @IsString({ message: 'DATABASE_URL debe ser una cadena de conexión válida' })
  @IsOptional()
  DATABASE_URL?: string;

  @IsString({ message: 'DIRECT_URL debe ser una cadena de conexión válida' })
  @IsOptional()
  DIRECT_URL?: string;

  // Autenticación - Supabase Auth (S2-03)
  @IsString({ message: 'SUPABASE_URL debe ser una URL válida' })
  @IsOptional()
  SUPABASE_URL?: string;

  @IsString({ message: 'SUPABASE_ANON_KEY debe ser una clave válida' })
  @IsOptional()
  SUPABASE_ANON_KEY?: string;

  @IsString({ message: 'SUPABASE_SERVICE_ROLE_KEY debe ser una clave válida' })
  @IsOptional()
  SUPABASE_SERVICE_ROLE_KEY?: string;

  @IsString({ message: 'SUPABASE_JWT_SECRET debe ser una clave válida' })
  @IsOptional()
  SUPABASE_JWT_SECRET?: string;

  // Persistencia NoSQL - MongoDB Atlas (Mongoose - S2-05 / INT-2)
  @IsString({ message: 'MONGODB_URI debe ser una URI válida de MongoDB' })
  @IsOptional()
  MONGODB_URI?: string;

  @IsString({
    message: 'MONGODB_DB_NAME debe ser un nombre de base de datos válido',
  })
  @IsOptional()
  MONGODB_DB_NAME: string = 'petlink_mongo';

  // Pasarela de Pagos - Mercado Pago (Fase 15)
  @IsString({ message: 'MERCADO_PAGO_ACCESS_TOKEN debe ser un token válido' })
  @IsOptional()
  MERCADO_PAGO_ACCESS_TOKEN?: string;

  @IsString({ message: 'MERCADO_PAGO_PUBLIC_KEY debe ser una clave válida' })
  @IsOptional()
  MERCADO_PAGO_PUBLIC_KEY?: string;

  @IsString({
    message: 'MERCADO_PAGO_WEBHOOK_SECRET debe ser una clave válida',
  })
  @IsOptional()
  MERCADO_PAGO_WEBHOOK_SECRET?: string;

  // Sistema de Respaldos Privados (Sprint 4 Bloque 5)
  @IsString({
    message: 'BACKUP_STORAGE_DIR debe ser una ruta de directorio válida',
  })
  @IsOptional()
  BACKUP_STORAGE_DIR?: string;
}

export function validate(
  config: Record<string, unknown>,
): EnvironmentVariables {
  const validatedConfig = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });

  const errors = validateSync(validatedConfig, {
    skipMissingProperties: false,
  });

  if (errors.length > 0) {
    const errorDetails = errors
      .map((err) => {
        const constraints = err.constraints
          ? Object.values(err.constraints).join('; ')
          : 'Valor inválido';
        const rawValue = config[err.property];
        const isSensitive = SENSITIVE_VARIABLES.has(err.property);
        const displayValue = isSensitive
          ? '[VALOR_CONFIDENCIAL_OCULTO]'
          : JSON.stringify(rawValue);

        return `  - ${err.property}: ${constraints} (valor recibido: ${rawValue !== undefined ? displayValue : 'ausente/no definido'})`;
      })
      .join('\n');

    throw new Error(
      `[ConfigValidationError] Error en la configuración de variables de entorno:\n${errorDetails}\nPor favor verifique su archivo .env o consulte .env.example.`,
    );
  }

  return validatedConfig;
}
