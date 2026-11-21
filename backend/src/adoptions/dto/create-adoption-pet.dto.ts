import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { MAX_ADOPTION_PHOTOS } from '../adoption-photos.policy';

export const PET_SPECIES_VALUES = ['PERRO', 'GATO', 'OTRO'] as const;
export const PET_SEX_VALUES = ['MACHO', 'HEMBRA'] as const;
export const PET_SIZE_VALUES = ['PEQUENO', 'MEDIANO', 'GRANDE'] as const;
export const PET_AGE_CATEGORY_VALUES = [
  'CACHORRO',
  'JOVEN',
  'ADULTO',
  'SENIOR',
] as const;
export const ENERGY_LEVEL_VALUES = ['BAJO', 'MEDIO', 'ALTO'] as const;
export const HANDLING_LEVEL_VALUES = [
  'FACIL',
  'MODERADO',
  'REQUIERE_EXPERIENCIA',
] as const;
export const TRAINING_LEVEL_VALUES = ['NINGUNO', 'BASICO', 'AVANZADO'] as const;

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const trimOptionalString = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
};

/**
 * Antecedentes médicos de la mascota en adopción (RF-06).
 * Incluye indicadores públicos (`vaccinated`, `dewormed`, `sterilized`,
 * `healthConditions`, `specialCare`) y detalles privados exclusivos del refugio
 * (`vaccinationDetails`, `dewormingDetails`, `internalNotes`).
 */
export class CreateMedicalRecordDto {
  @IsBoolean({ message: 'vaccinated debe ser un valor booleano' })
  vaccinated!: boolean;

  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'vaccinationDetails debe ser una cadena de texto' })
  @MaxLength(1000)
  vaccinationDetails?: string;

  @IsBoolean({ message: 'dewormed debe ser un valor booleano' })
  dewormed!: boolean;

  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'dewormingDetails debe ser una cadena de texto' })
  @MaxLength(1000)
  dewormingDetails?: string;

  @IsBoolean({ message: 'sterilized debe ser un valor booleano' })
  sterilized!: boolean;

  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'healthConditions debe ser una cadena de texto' })
  @MaxLength(1000)
  healthConditions?: string;

  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'specialCare debe ser una cadena de texto' })
  @MaxLength(1000)
  specialCare?: string;

  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'internalNotes debe ser una cadena de texto' })
  @MaxLength(2000)
  internalNotes?: string;
}

/**
 * DTO para publicar una mascota en adopción (POST /api/v1/adoptions).
 * - Exige `shelterId` (Decisión 1: un usuario puede ser responsable de varios refugios).
 * - Exige todos los atributos de personalidad y compatibilidad (RF-07).
 * - Exige antecedentes médicos estructurados (`medicalRecord`, RF-06).
 */
export class CreateAdoptionPetDto {
  @IsUUID('4', { message: 'shelterId debe ser un UUID válido' })
  shelterId!: string;

  @Transform(trimString)
  @IsString({ message: 'El nombre de la mascota debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'El nombre de la mascota es obligatorio' })
  @MaxLength(100, { message: 'El nombre no debe exceder 100 caracteres' })
  name!: string;

  @IsIn(PET_SPECIES_VALUES, {
    message: 'species debe ser uno de: PERRO, GATO, OTRO',
  })
  species!: (typeof PET_SPECIES_VALUES)[number];

  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'La raza debe ser una cadena de texto' })
  @MaxLength(100, { message: 'La raza no debe exceder 100 caracteres' })
  breed?: string;

  @IsIn(PET_SEX_VALUES, { message: 'sex debe ser uno de: MACHO, HEMBRA' })
  sex!: (typeof PET_SEX_VALUES)[number];

  @IsIn(PET_SIZE_VALUES, {
    message: 'size debe ser uno de: PEQUENO, MEDIANO, GRANDE',
  })
  size!: (typeof PET_SIZE_VALUES)[number];

  @IsIn(PET_AGE_CATEGORY_VALUES, {
    message: 'ageCategory debe ser uno de: CACHORRO, JOVEN, ADULTO, SENIOR',
  })
  ageCategory!: (typeof PET_AGE_CATEGORY_VALUES)[number];

  @IsOptional()
  @IsInt({ message: 'ageMonths debe ser un número entero' })
  @Min(0, { message: 'ageMonths no puede ser negativo' })
  @Max(360, { message: 'ageMonths no puede exceder 360 meses' })
  ageMonths?: number;

  @Transform(trimString)
  @IsString({ message: 'La descripción debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'La descripción de la mascota es obligatoria' })
  @MinLength(10, {
    message: 'La descripción debe tener al menos 10 caracteres',
  })
  @MaxLength(2000, {
    message: 'La descripción no debe exceder 2000 caracteres',
  })
  description!: string;

  @IsArray({ message: 'photoPaths debe ser un arreglo de rutas de objetos' })
  @ArrayMinSize(1, {
    message: 'Debe proporcionar al menos 1 fotografía (RF-04)',
  })
  @ArrayMaxSize(MAX_ADOPTION_PHOTOS, {
    message: `No se permiten más de ${MAX_ADOPTION_PHOTOS} fotografías`,
  })
  @IsString({ each: true, message: 'Cada ruta de fotografía debe ser texto' })
  photoPaths!: string[];

  // ─── Atributos de Conducta, Personalidad y Compatibilidad (RF-07) ─────────

  @IsIn(ENERGY_LEVEL_VALUES, {
    message: 'energyLevel debe ser uno de: BAJO, MEDIO, ALTO',
  })
  energyLevel!: (typeof ENERGY_LEVEL_VALUES)[number];

  @IsIn(HANDLING_LEVEL_VALUES, {
    message:
      'handlingLevel debe ser uno de: FACIL, MODERADO, REQUIERE_EXPERIENCIA',
  })
  handlingLevel!: (typeof HANDLING_LEVEL_VALUES)[number];

  @IsIn(TRAINING_LEVEL_VALUES, {
    message: 'trainingLevel debe ser uno de: NINGUNO, BASICO, AVANZADO',
  })
  trainingLevel!: (typeof TRAINING_LEVEL_VALUES)[number];

  @IsBoolean({ message: 'goodWithPeople debe ser booleano' })
  goodWithPeople!: boolean;

  @IsBoolean({ message: 'goodWithKids debe ser booleano' })
  goodWithKids!: boolean;

  @IsBoolean({ message: 'goodWithDogs debe ser booleano' })
  goodWithDogs!: boolean;

  @IsBoolean({ message: 'goodWithCats debe ser booleano' })
  goodWithCats!: boolean;

  @IsBoolean({ message: 'apartmentFriendly debe ser booleano' })
  apartmentFriendly!: boolean;

  @IsBoolean({ message: 'yardRequired debe ser booleano' })
  yardRequired!: boolean;

  // ─── Antecedentes Médicos (RF-06) ─────────────────────────────────────────

  @IsObject({ message: 'medicalRecord es obligatorio y debe ser un objeto' })
  @ValidateNested()
  @Type(() => CreateMedicalRecordDto)
  medicalRecord!: CreateMedicalRecordDto;
}
