import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const trimOptionalString = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
};

/**
 * DTO para solicitud del rol global RESCATISTA (POST /api/v1/rescuers/request).
 * - No acepta nombres/apellidos: la identidad se toma estrictamente de `Profile`
 *   (`firstName`, `lastName`) en PostgreSQL (RF-25).
 * - `inePath` debe ser una ruta de objeto privada en `rescuers-ine/<uid>/<uuid>.<ext>`.
 */
export class CreateRescuerRequestDto {
  @Transform(trimString)
  @IsString({ message: 'El teléfono debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'El teléfono de contacto es obligatorio' })
  @MaxLength(20, { message: 'El teléfono no debe exceder 20 caracteres' })
  phone!: string;

  @Transform(trimString)
  @IsString({
    message: 'La ruta del documento INE debe ser una cadena de texto',
  })
  @IsNotEmpty({ message: 'La ruta del documento INE es obligatoria' })
  @MaxLength(500, {
    message: 'La ruta del documento INE no debe exceder 500 caracteres',
  })
  inePath!: string;

  @Transform(trimString)
  @IsString({ message: 'El motivo de solicitud debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'El motivo de solicitud es obligatorio' })
  @MinLength(20, {
    message: 'El motivo de solicitud debe tener al menos 20 caracteres',
  })
  @MaxLength(2000, {
    message: 'El motivo de solicitud no debe exceder 2000 caracteres',
  })
  motivation!: string;

  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'La experiencia debe ser una cadena de texto' })
  @MaxLength(2000, {
    message: 'La experiencia no debe exceder 2000 caracteres',
  })
  experience?: string;
}
