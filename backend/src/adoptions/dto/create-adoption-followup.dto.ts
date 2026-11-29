import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

/**
 * DTO para registrar seguimiento postadopción con notas y fotografías (RF-12).
 */
export class CreateAdoptionFollowUpDto {
  @IsString({ message: 'notes debe ser una cadena de texto' })
  @MinLength(10, {
    message: 'Las notas de seguimiento deben tener al menos 10 caracteres.',
  })
  @MaxLength(2000, {
    message: 'Las notas de seguimiento no pueden exceder 2000 caracteres.',
  })
  notes!: string;

  @IsOptional()
  @IsArray({ message: 'photoPaths debe ser un arreglo de rutas' })
  @ArrayMaxSize(5, {
    message: 'Se permiten máximo 5 fotografías por registro de seguimiento.',
  })
  @IsString({ each: true, message: 'Cada ruta en photoPaths debe ser texto' })
  photoPaths?: string[];
}
