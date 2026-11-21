import { Transform } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
  ValidateBy,
  ValidateIf,
  ValidationArguments,
} from 'class-validator';

export const ADMIN_VERIFICATION_STATUSES = [
  'APROBADO',
  'RECHAZADO',
  'SUSPENDIDO',
] as const;

export type AdminVerificationStatus =
  (typeof ADMIN_VERIFICATION_STATUSES)[number];

/**
 * Normaliza `reason`:
 * - `null`, `undefined` o cadena vacía / solo espacios -> `undefined`.
 * - Cadena con texto -> `.trim()`.
 * Otros tipos (números, objetos) se dejan intactos para que `@IsString` los rechace.
 */
const normalizeOptionalReason = ({ value }: { value: unknown }) => {
  if (value === null || value === undefined) return undefined;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length === 0 ? undefined : trimmed;
  }
  return value;
};

/**
 * DTO para verificación administrativa de refugios
 * (PATCH /api/v1/admin/shelters/:id/verify).
 * - Solo permite resolver hacia APROBADO, RECHAZADO o SUSPENDIDO.
 * - Para APROBADO: `reason` es opcional (acepta undefined, null o cadena vacía;
 *   si se proporciona un comentario, permite texto corto y limita a 1000 caracteres).
 * - Para RECHAZADO y SUSPENDIDO: exige cadena no vacía de entre 10 y 1000 caracteres.
 */
export class VerifyShelterDto {
  @IsIn(ADMIN_VERIFICATION_STATUSES, {
    message: 'El estado debe ser uno de: APROBADO, RECHAZADO, SUSPENDIDO',
  })
  status!: AdminVerificationStatus;

  @Transform(normalizeOptionalReason)
  @ValidateIf(
    (o: VerifyShelterDto) =>
      o.status === 'RECHAZADO' ||
      o.status === 'SUSPENDIDO' ||
      o.reason !== undefined,
  )
  @IsString({ message: 'El motivo debe ser una cadena de texto' })
  @IsNotEmpty({
    message:
      'El motivo es obligatorio para rechazar o suspender un refugio (RF-03)',
  })
  @MaxLength(1000, { message: 'El motivo no debe exceder 1000 caracteres' })
  @ValidateBy({
    name: 'minLengthForRejectionOrSuspension',
    validator: {
      validate(value: unknown, args?: ValidationArguments): boolean {
        const dto = args?.object as VerifyShelterDto | undefined;
        if (dto?.status === 'RECHAZADO' || dto?.status === 'SUSPENDIDO') {
          return typeof value === 'string' && value.length >= 10;
        }
        return true;
      },
      defaultMessage(): string {
        return 'El motivo debe tener al menos 10 caracteres descriptivos para rechazar o suspender un refugio';
      },
    },
  })
  reason?: string;
}
