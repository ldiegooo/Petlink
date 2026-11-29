import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export const REVIEWABLE_APPLICATION_STATUSES = [
  'EN_REVISION',
  'APROBADA',
  'RECHAZADA',
  'CANCELADA',
] as const;

export type ReviewableApplicationStatus =
  (typeof REVIEWABLE_APPLICATION_STATUSES)[number];

/**
 * DTO para evaluación administrativa por el refugio o cancelación voluntaria (RF-09, RB-05).
 */
export class ReviewAdoptionApplicationDto {
  @IsIn(REVIEWABLE_APPLICATION_STATUSES, {
    message:
      'status debe ser uno de: EN_REVISION, APROBADA, RECHAZADA, CANCELADA',
  })
  status!: ReviewableApplicationStatus;

  @IsOptional()
  @IsString({ message: 'reviewerNotes debe ser una cadena de texto' })
  @MaxLength(1500, {
    message: 'reviewerNotes no puede exceder 1500 caracteres',
  })
  reviewerNotes?: string;
}
