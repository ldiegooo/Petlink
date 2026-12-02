import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import type { PrismaService } from './prisma.service';

export interface SerializableTxOptions {
  maxRetries?: number;
  retryDelayMs?: number;
  expectedUniqueTargets?: readonly string[];
  uniqueConflictMessage?: string;
  logger?: Logger;
  operationErrorMessage?: string;
}

/**
 * Extrae los identificadores de restricción / columnas de un error P2002 de Prisma,
 * incluyendo los metadatos de `@prisma/adapter-pg` (`driverAdapterError.cause.constraint`
 * y `meta.modelName`) cuando estén disponibles.
 */
export function extractP2002TargetIdentifiers(err: unknown): string[] {
  if (!err || typeof err !== 'object') return [];
  const meta = (err as { meta?: Record<string, unknown> }).meta;
  if (!meta || typeof meta !== 'object') return [];

  const targets: string[] = [];
  const addTarget = (val: unknown) => {
    if (typeof val === 'string' && val.trim().length > 0) {
      targets.push(val.trim().toLowerCase());
    } else if (Array.isArray(val)) {
      for (const item of val) {
        if (typeof item === 'string' && item.trim().length > 0) {
          targets.push(item.trim().toLowerCase());
        }
      }
    }
  };

  addTarget(meta.target);
  addTarget(meta.constraint);
  addTarget(meta.modelName);

  const driverAdapterError = meta.driverAdapterError as
    | {
        cause?: {
          constraint?: unknown;
          index?: unknown;
          table?: unknown;
          originalMessage?: unknown;
        };
      }
    | undefined;

  if (driverAdapterError && typeof driverAdapterError === 'object') {
    const cause = driverAdapterError.cause;
    if (cause && typeof cause === 'object') {
      if (
        typeof cause.constraint === 'object' &&
        cause.constraint !== null &&
        'fields' in cause.constraint
      ) {
        addTarget((cause.constraint as { fields?: unknown }).fields);
        addTarget((cause.constraint as { name?: unknown }).name);
      } else {
        addTarget(cause.constraint);
      }
      addTarget(cause.index);
      addTarget(cause.table);
    }
  }

  return targets;
}

/**
 * Comprueba si un error P2002 corresponde específicamente a una de las
 * restricciones esperadas (por nombre de índice/constraint, modelo o columnas).
 */
export function isExpectedP2002Constraint(
  err: unknown,
  expectedTargets: readonly string[],
): boolean {
  if ((err as { code?: string })?.code !== 'P2002') return false;
  if (expectedTargets.length === 0) return false;

  const actualTargets = extractP2002TargetIdentifiers(err);
  if (actualTargets.length === 0) return false;

  const expectedLower = expectedTargets.map((t) => t.toLowerCase());
  return expectedLower.some((exp) =>
    actualTargets.some((act) => act === exp || act.includes(exp)),
  );
}

/**
 * Ejecuta una transacción con aislamiento `Serializable` y reintentos acotados
 * ante fallos de serialización / deadlock (`P2034` / SQLSTATE `40001`).
 * - Traduce `P2002` a `409 Conflict` ÚNICAMENTE cuando la restricción coincide
 *   con `expectedUniqueTargets`.
 * - Cualquier `P2002` inesperado se registra sin filtrar detalles internos y
 *   produce `InternalServerErrorException` (500), no 503 ni 409.
 * - Otros fallos de infraestructura/conexión lanzan `ServiceUnavailableException` (503).
 */
export async function runSerializableTransaction<T>(
  prisma: PrismaService,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
  options: SerializableTxOptions = {},
): Promise<T> {
  const maxRetries = options.maxRetries ?? 2;
  const retryDelayMs = options.retryDelayMs ?? 15;
  const expectedUniqueTargets = options.expectedUniqueTargets ?? [];
  const uniqueConflictMessage =
    options.uniqueConflictMessage ??
    'La operación entró en conflicto con un registro activo existente';
  const operationErrorMessage =
    options.operationErrorMessage ??
    'No fue posible completar la operación en este momento.';

  let attempt = 0;

  while (true) {
    try {
      return await prisma.$transaction(
        async (tx) => fn(tx as Prisma.TransactionClient),
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        },
      );
    } catch (err) {
      if (
        err instanceof BadRequestException ||
        err instanceof ConflictException ||
        err instanceof ForbiddenException ||
        err instanceof NotFoundException ||
        err instanceof UnauthorizedException ||
        err instanceof InternalServerErrorException
      ) {
        throw err;
      }

      const code = (err as { code?: string })?.code;

      if (code === 'P2034') {
        if (attempt < maxRetries) {
          attempt += 1;
          await new Promise((resolve) =>
            setTimeout(resolve, retryDelayMs * attempt),
          );
          continue;
        }
        throw new ConflictException(
          'La operación entró en conflicto con otra actualización simultánea; intente de nuevo',
        );
      }

      if (code === 'P2002') {
        if (isExpectedP2002Constraint(err, expectedUniqueTargets)) {
          throw new ConflictException(uniqueConflictMessage);
        }
        options.logger?.error(
          'Violación de restricción única no esperada en PostgreSQL',
        );
        throw new InternalServerErrorException(
          'Ocurrió un error interno de integridad al procesar la solicitud.',
        );
      }

      options.logger?.error('Error al ejecutar transacción en PostgreSQL');
      throw new ServiceUnavailableException(operationErrorMessage);
    }
  }
}

/**
 * Adquiere un bloqueo exclusivo de fila (`SELECT ... FOR UPDATE`) sobre `shelters`.
 */
export async function lockShelterRow(
  tx: Prisma.TransactionClient,
  shelterId: string,
): Promise<void> {
  const txWithRaw = tx as unknown as {
    $queryRaw?: (
      strings: TemplateStringsArray,
      ...values: unknown[]
    ) => Promise<unknown>;
  };
  if (typeof txWithRaw.$queryRaw === 'function') {
    await txWithRaw.$queryRaw`SELECT id FROM "shelters" WHERE id = ${shelterId}::uuid FOR UPDATE`;
  }
}

/**
 * Adquiere un bloqueo exclusivo de fila (`SELECT ... FOR UPDATE`) sobre `users`.
 */
export async function lockUserRow(
  tx: Prisma.TransactionClient,
  userId: string,
): Promise<void> {
  const txWithRaw = tx as unknown as {
    $queryRaw?: (
      strings: TemplateStringsArray,
      ...values: unknown[]
    ) => Promise<unknown>;
  };
  if (typeof txWithRaw.$queryRaw === 'function') {
    await txWithRaw.$queryRaw`SELECT id FROM "users" WHERE id = ${userId}::uuid FOR UPDATE`;
  }
}

/**
 * Adquiere un bloqueo exclusivo de fila (`SELECT ... FOR UPDATE`) sobre `rescuer_requests`.
 */
export async function lockRescuerRequestRow(
  tx: Prisma.TransactionClient,
  requestId: string,
): Promise<void> {
  const txWithRaw = tx as unknown as {
    $queryRaw?: (
      strings: TemplateStringsArray,
      ...values: unknown[]
    ) => Promise<unknown>;
  };
  if (typeof txWithRaw.$queryRaw === 'function') {
    await txWithRaw.$queryRaw`SELECT id FROM "rescuer_requests" WHERE id = ${requestId}::uuid FOR UPDATE`;
  }
}

/**
 * Adquiere un bloqueo exclusivo de fila (`SELECT ... FOR UPDATE`) sobre `shelter_affiliations`.
 */
export async function lockShelterAffiliationRow(
  tx: Prisma.TransactionClient,
  affiliationId: string,
): Promise<void> {
  const txWithRaw = tx as unknown as {
    $queryRaw?: (
      strings: TemplateStringsArray,
      ...values: unknown[]
    ) => Promise<unknown>;
  };
  if (typeof txWithRaw.$queryRaw === 'function') {
    await txWithRaw.$queryRaw`SELECT id FROM "shelter_affiliations" WHERE id = ${affiliationId}::uuid FOR UPDATE`;
  }
}

/**
 * Adquiere un bloqueo exclusivo de fila (`SELECT ... FOR UPDATE`) sobre `adoption_pets`.
 */
export async function lockAdoptionPetRow(
  tx: Prisma.TransactionClient,
  petId: string,
): Promise<void> {
  const txWithRaw = tx as unknown as {
    $queryRaw?: (
      strings: TemplateStringsArray,
      ...values: unknown[]
    ) => Promise<unknown>;
  };
  if (typeof txWithRaw.$queryRaw === 'function') {
    await txWithRaw.$queryRaw`SELECT id FROM "adoption_pets" WHERE id = ${petId}::uuid FOR UPDATE`;
  }
}

/**
 * Adquiere un bloqueo exclusivo de fila (`SELECT ... FOR UPDATE`) sobre `donations`.
 */
export async function lockDonationRow(
  tx: Prisma.TransactionClient,
  donationId: string,
): Promise<void> {
  const txWithRaw = tx as unknown as {
    $queryRaw?: (
      strings: TemplateStringsArray,
      ...values: unknown[]
    ) => Promise<unknown>;
  };
  if (typeof txWithRaw.$queryRaw === 'function') {
    await txWithRaw.$queryRaw`SELECT id FROM "donations" WHERE id = ${donationId}::uuid FOR UPDATE`;
  }
}
