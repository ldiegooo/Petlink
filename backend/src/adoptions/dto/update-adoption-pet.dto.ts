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
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { MAX_ADOPTION_PHOTOS } from '../adoption-photos.policy';
import {
  ENERGY_LEVEL_VALUES,
  HANDLING_LEVEL_VALUES,
  PET_AGE_CATEGORY_VALUES,
  PET_SEX_VALUES,
  PET_SIZE_VALUES,
  PET_SPECIES_VALUES,
  TRAINING_LEVEL_VALUES,
} from './create-adoption-pet.dto';

export const ADOPTION_PET_STATUS_VALUES = [
  'DISPONIBLE',
  'EN_PROCESO',
  'ADOPTADO',
  'PAUSADO',
] as const;

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const trimOptionalString = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
};

export class UpdateMedicalRecordDto {
  @IsOptional()
  @IsBoolean({ message: 'vaccinated debe ser booleano' })
  vaccinated?: boolean;

  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'vaccinationDetails debe ser texto' })
  @MaxLength(1000)
  vaccinationDetails?: string | null;

  @IsOptional()
  @IsBoolean({ message: 'dewormed debe ser booleano' })
  dewormed?: boolean;

  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'dewormingDetails debe ser texto' })
  @MaxLength(1000)
  dewormingDetails?: string | null;

  @IsOptional()
  @IsBoolean({ message: 'sterilized debe ser booleano' })
  sterilized?: boolean;

  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'healthConditions debe ser texto' })
  @MaxLength(1000)
  healthConditions?: string | null;

  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'specialCare debe ser texto' })
  @MaxLength(1000)
  specialCare?: string | null;

  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'internalNotes debe ser texto' })
  @MaxLength(2000)
  internalNotes?: string | null;
}

/**
 * DTO para actualización parcial de una ficha de adopción por el Responsable Principal
 * (PATCH /api/v1/adoptions/:id).
 */
export class UpdateAdoptionPetDto {
  @Transform(trimString)
  @IsOptional()
  @IsString({ message: 'El nombre debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'El nombre no puede quedar vacío' })
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsIn(PET_SPECIES_VALUES)
  species?: (typeof PET_SPECIES_VALUES)[number];

  @Transform(trimString)
  @IsOptional()
  @IsString({ message: 'La raza debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'La raza no puede quedar vacía' })
  @MaxLength(100)
  breed?: string;

  @IsOptional()
  @IsIn(PET_SEX_VALUES)
  sex?: (typeof PET_SEX_VALUES)[number];

  @IsOptional()
  @IsIn(PET_SIZE_VALUES)
  size?: (typeof PET_SIZE_VALUES)[number];

  @IsOptional()
  @IsIn(PET_AGE_CATEGORY_VALUES)
  ageCategory?: (typeof PET_AGE_CATEGORY_VALUES)[number];

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(360)
  ageMonths?: number | null;

  @Transform(trimString)
  @IsOptional()
  @IsString({ message: 'La descripción debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'La descripción no puede quedar vacía' })
  @MinLength(10)
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_ADOPTION_PHOTOS)
  @IsString({ each: true })
  photoPaths?: string[];

  @IsOptional()
  @IsIn(ENERGY_LEVEL_VALUES)
  energyLevel?: (typeof ENERGY_LEVEL_VALUES)[number];

  @IsOptional()
  @IsIn(HANDLING_LEVEL_VALUES)
  handlingLevel?: (typeof HANDLING_LEVEL_VALUES)[number];

  @IsOptional()
  @IsIn(TRAINING_LEVEL_VALUES)
  trainingLevel?: (typeof TRAINING_LEVEL_VALUES)[number];

  @IsOptional()
  @IsBoolean()
  goodWithPeople?: boolean;

  @IsOptional()
  @IsBoolean()
  goodWithKids?: boolean;

  @IsOptional()
  @IsBoolean()
  goodWithDogs?: boolean;

  @IsOptional()
  @IsBoolean()
  goodWithCats?: boolean;

  @IsOptional()
  @IsBoolean()
  apartmentFriendly?: boolean;

  @IsOptional()
  @IsBoolean()
  yardRequired?: boolean;

  @IsOptional()
  @IsIn(ADOPTION_PET_STATUS_VALUES, {
    message:
      'status debe ser uno de: DISPONIBLE, EN_PROCESO, ADOPTADO, PAUSADO',
  })
  status?: (typeof ADOPTION_PET_STATUS_VALUES)[number];

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => UpdateMedicalRecordDto)
  medicalRecord?: UpdateMedicalRecordDto;
}
