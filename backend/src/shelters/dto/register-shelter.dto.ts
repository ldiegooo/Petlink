import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
} from 'class-validator';
import { MAX_SHELTER_EVIDENCES } from '../shelter-evidence.policy';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const trimOptionalString = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
};

/**
 * DTO para solicitud de registro de refugio (POST /api/v1/shelters/register).
 * No acepta `status`, `ownerId` ni `verifiedAt`: el propietario se toma del
 * usuario autenticado en PostgreSQL (`req.user.userId`) y el estado inicial
 * siempre es `PENDIENTE` (RF-02, RB-01).
 */
export class RegisterShelterDto {
  @Transform(trimString)
  @IsString({ message: 'El nombre del refugio debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'El nombre del refugio es obligatorio' })
  @MaxLength(150, {
    message: 'El nombre del refugio no debe exceder 150 caracteres',
  })
  name!: string;

  @Transform(trimString)
  @IsString({ message: 'La descripción debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'La descripción del refugio es obligatoria' })
  @MaxLength(2000, {
    message: 'La descripción no debe exceder 2000 caracteres',
  })
  description!: string;

  @Transform(trimString)
  @IsString({ message: 'La dirección debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'La dirección del refugio es obligatoria' })
  @MaxLength(300, { message: 'La dirección no debe exceder 300 caracteres' })
  address!: string;

  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'La ciudad debe ser una cadena de texto' })
  @MaxLength(100, { message: 'La ciudad no debe exceder 100 caracteres' })
  city?: string;

  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'El estado/entidad debe ser una cadena de texto' })
  @MaxLength(100, {
    message: 'El estado/entidad no debe exceder 100 caracteres',
  })
  state?: string;

  @Transform(trimString)
  @IsEmail({}, { message: 'El correo de contacto debe ser un email válido' })
  @IsNotEmpty({ message: 'El correo de contacto es obligatorio' })
  @MaxLength(255, {
    message: 'El correo de contacto no debe exceder 255 caracteres',
  })
  contactEmail!: string;

  @Transform(trimString)
  @IsString({ message: 'El teléfono de contacto debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'El teléfono de contacto es obligatorio' })
  @MaxLength(20, {
    message: 'El teléfono de contacto no debe exceder 20 caracteres',
  })
  contactPhone!: string;

  @Transform(trimOptionalString)
  @IsOptional()
  @IsUrl(
    { protocols: ['http', 'https'], require_protocol: true },
    { message: 'El sitio web debe ser una URL http/https válida' },
  )
  @MaxLength(500, { message: 'El sitio web no debe exceder 500 caracteres' })
  websiteUrl?: string;

  @IsOptional()
  @IsArray({ message: 'evidencePaths debe ser un arreglo de rutas' })
  @ArrayMaxSize(MAX_SHELTER_EVIDENCES, {
    message: `No se permiten más de ${MAX_SHELTER_EVIDENCES} archivos de evidencia`,
  })
  @IsString({
    each: true,
    message: 'Cada ruta de evidencia debe ser una cadena de texto',
  })
  evidencePaths?: string[];
}
