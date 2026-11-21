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

export const OWNER_AFFILIATION_REVIEW_STATUSES = [
  'APROBADA',
  'RECHAZADA',
  'REVOCADA',
] as const;

export type OwnerAffiliationReviewStatus =
  (typeof OWNER_AFFILIATION_REVIEW_STATUSES)[number];

const normalizeOptionalReason = ({ value }: { value: unknown }) => {
  if (value === null || value === undefined) return undefined;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length === 0 ? undefined : trimmed;
  }
  return value;
};

/**
 * DTO para administración de afiliaciones por el Responsable Principal del refugio
 * (PATCH /api/v1/shelters/:id/affiliations/:affiliationId).
 * - Para APROBADA: `reason` es opcional (hasta 1000 caracteres).
 * - Para RECHAZADA y REVOCADA: `reason` es obligatorio (10 a 1000 caracteres, RF-28).
 */
export class ReviewAffiliationDto {
  @IsIn(OWNER_AFFILIATION_REVIEW_STATUSES, {
    message: 'El estado debe ser uno de: APROBADA, RECHAZADA, REVOCADA',
  })
  status!: OwnerAffiliationReviewStatus;

  @Transform(normalizeOptionalReason)
  @ValidateIf(
    (o: ReviewAffiliationDto) =>
      o.status === 'RECHAZADA' ||
      o.status === 'REVOCADA' ||
      o.reason !== undefined,
  )
  @IsString({ message: 'El motivo debe ser una cadena de texto' })
  @IsNotEmpty({
    message:
      'El motivo es obligatorio para rechazar o revocar una afiliación (RF-28)',
  })
  @MaxLength(1000, { message: 'El motivo no debe exceder 1000 caracteres' })
  @ValidateBy({
    name: 'minLengthForAffiliationNegativeDecision',
    validator: {
      validate(value: unknown, args?: ValidationArguments): boolean {
        const dto = args?.object as ReviewAffiliationDto | undefined;
        if (dto?.status === 'RECHAZADA' || dto?.status === 'REVOCADA') {
          return typeof value === 'string' && value.length >= 10;
        }
        return true;
      },
      defaultMessage(): string {
        return 'El motivo debe tener al menos 10 caracteres descriptivos para rechazar o revocar una afiliación';
      },
    },
  })
  reason?: string;
}
