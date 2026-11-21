import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';

const trimOptionalString = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
};

/**
 * DTO para solicitud de afiliación de un rescatista a un refugio verificado
 * (POST /api/v1/shelters/:id/affiliations).
 */
export class CreateAffiliationDto {
  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'El mensaje debe ser una cadena de texto' })
  @MaxLength(1000, {
    message: 'El mensaje de solicitud no debe exceder 1000 caracteres',
  })
  message?: string;
}
