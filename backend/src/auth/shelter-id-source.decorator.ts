import {
  BadRequestException,
  ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import type { Reflector } from '@nestjs/core';

export const SHELTER_ID_SOURCE_KEY = 'petlink:shelter-id-source';

export interface ShelterIdSourceConfig {
  from: 'params' | 'body';
  field: string;
}

const DEFAULT_SHELTER_ID_SOURCE: ShelterIdSourceConfig = {
  from: 'params',
  field: 'shelterId',
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Define explícitamente de dónde deben extraer el `shelterId` los guards
 * `ShelterOwnerGuard` y `ShelterAffiliateGuard`.
 * Por defecto (si no se especifica el decorador): `{ from: 'params', field: 'shelterId' }`.
 */
export const ShelterIdSource = (
  from: 'params' | 'body',
  field: string = 'shelterId',
) =>
  SetMetadata(SHELTER_ID_SOURCE_KEY, {
    from,
    field,
  } satisfies ShelterIdSourceConfig);

/**
 * Extrae y valida como UUID el `shelterId` desde la fuente configurada (`params` o `body`).
 * Lanza `BadRequestException` (400) si está ausente o no es un UUID válido.
 */
export function resolveTargetShelterId(
  context: ExecutionContext,
  reflector: Reflector,
): string {
  const config =
    reflector.getAllAndOverride<ShelterIdSourceConfig | undefined>(
      SHELTER_ID_SOURCE_KEY,
      [context.getHandler(), context.getClass()],
    ) ?? DEFAULT_SHELTER_ID_SOURCE;

  const req = context.switchToHttp().getRequest<{
    params?: Record<string, unknown>;
    body?: Record<string, unknown>;
  }>();

  const sourceContainer = config.from === 'body' ? req.body : req.params;
  const rawValue =
    sourceContainer && typeof sourceContainer === 'object'
      ? sourceContainer[config.field]
      : undefined;

  if (typeof rawValue !== 'string' || !UUID_REGEX.test(rawValue.trim())) {
    throw new BadRequestException(
      `Identificador de refugio (${config.from}.${config.field}) inválido o no proporcionado`,
    );
  }

  return rawValue.trim();
}
