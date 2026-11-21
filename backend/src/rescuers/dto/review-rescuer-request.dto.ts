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

export const ADMIN_RESCUER_REVIEW_STATUSES = [
  'APROBADA',
  'RECHAZADA',
  'SUSPENDIDA',
  'REVOCADA',
] as const;

export type AdminRescuerReviewStatus =
  (typeof ADMIN_RESCUER_REVIEW_STATUSES)[number];

const normalizeOptionalReason = ({ value }: { value: unknown }) => {
  if (value === null || value === undefined) return undefined;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length === 0 ? undefined : trimmed;
  }
  return value;
};

/**
 * DTO para revisión administrativa de solicitudes del rol global RESCATISTA
 * (PATCH /api/v1/admin/rescuers/:id/review).
 * - Para APROBADA: `reason` es opcional (hasta 1000 caracteres).
 * - Para RECHAZADA, SUSPENDIDA y REVOCADA: `reason` es obligatorio (10 a 1000 caracteres).
 */
export class ReviewRescuerRequestDto {
  @IsIn(ADMIN_RESCUER_REVIEW_STATUSES, {
    message:
      'El estado debe ser uno de: APROBADA, RECHAZADA, SUSPENDIDA, REVOCADA',
  })
  status!: AdminRescuerReviewStatus;

  @Transform(normalizeOptionalReason)
  @ValidateIf(
    (o: ReviewRescuerRequestDto) =>
      o.status === 'RECHAZADA' ||
      o.status === 'SUSPENDIDA' ||
      o.status === 'REVOCADA' ||
      o.reason !== undefined,
  )
  @IsString({ message: 'El motivo debe ser una cadena de texto' })
  @IsNotEmpty({
    message:
      'El motivo es obligatorio para rechazar, suspender o revocar el rol de rescatista (RF-25, RB-20)',
  })
  @MaxLength(1000, { message: 'El motivo no debe exceder 1000 caracteres' })
  @ValidateBy({
    name: 'minLengthForRescuerNegativeDecision',
    validator: {
      validate(value: unknown, args?: ValidationArguments): boolean {
        const dto = args?.object as ReviewRescuerRequestDto | undefined;
        if (
          dto?.status === 'RECHAZADA' ||
          dto?.status === 'SUSPENDIDA' ||
          dto?.status === 'REVOCADA'
        ) {
          return typeof value === 'string' && value.length >= 10;
        }
        return true;
      },
      defaultMessage(): string {
        return 'El motivo debe tener al menos 10 caracteres descriptivos para rechazar, suspender o revocar';
      },
    },
  })
  reason?: string;
}
