import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import {
  ENERGY_LEVEL_VALUES,
  HANDLING_LEVEL_VALUES,
  PET_AGE_CATEGORY_VALUES,
  PET_SEX_VALUES,
  PET_SIZE_VALUES,
  PET_SPECIES_VALUES,
  TRAINING_LEVEL_VALUES,
} from './create-adoption-pet.dto';

/**
 * Transformación explícita y segura para booleanos en Query Params.
 * Evita que `Boolean("false") === true` distorsione los filtros.
 * Si recibe un valor no booleano (ej. `"abc"`), lo deja intacto para que `@IsBoolean()` lo rechace con 400.
 */
const parseQueryBoolean = ({ value }: { value: unknown }) => {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true') return true;
    if (normalized === 'false') return false;
  }
  return value;
};

/**
 * DTO para consulta pública filtrada y paginada del catálogo de adopciones
 * (GET /api/v1/adoptions) (RF-05).
 */
export class QueryAdoptionsDto {
  @IsOptional()
  @IsIn(PET_SPECIES_VALUES, {
    message: 'species debe ser uno de: PERRO, GATO, OTRO',
  })
  species?: (typeof PET_SPECIES_VALUES)[number];

  @IsOptional()
  @IsIn(PET_SEX_VALUES, { message: 'sex debe ser uno de: MACHO, HEMBRA' })
  sex?: (typeof PET_SEX_VALUES)[number];

  @IsOptional()
  @IsIn(PET_SIZE_VALUES, {
    message: 'size debe ser uno de: PEQUENO, MEDIANO, GRANDE',
  })
  size?: (typeof PET_SIZE_VALUES)[number];

  @IsOptional()
  @IsIn(PET_AGE_CATEGORY_VALUES, {
    message: 'ageCategory debe ser uno de: CACHORRO, JOVEN, ADULTO, SENIOR',
  })
  ageCategory?: (typeof PET_AGE_CATEGORY_VALUES)[number];

  @IsOptional()
  @IsIn(ENERGY_LEVEL_VALUES, {
    message: 'energyLevel debe ser uno de: BAJO, MEDIO, ALTO',
  })
  energyLevel?: (typeof ENERGY_LEVEL_VALUES)[number];

  @IsOptional()
  @IsIn(HANDLING_LEVEL_VALUES)
  handlingLevel?: (typeof HANDLING_LEVEL_VALUES)[number];

  @IsOptional()
  @IsIn(TRAINING_LEVEL_VALUES)
  trainingLevel?: (typeof TRAINING_LEVEL_VALUES)[number];

  @Transform(parseQueryBoolean)
  @IsOptional()
  @IsBoolean({ message: 'goodWithPeople debe ser true o false' })
  goodWithPeople?: boolean;

  @Transform(parseQueryBoolean)
  @IsOptional()
  @IsBoolean({ message: 'goodWithKids debe ser true o false' })
  goodWithKids?: boolean;

  @Transform(parseQueryBoolean)
  @IsOptional()
  @IsBoolean({ message: 'goodWithDogs debe ser true o false' })
  goodWithDogs?: boolean;

  @Transform(parseQueryBoolean)
  @IsOptional()
  @IsBoolean({ message: 'goodWithCats debe ser true o false' })
  goodWithCats?: boolean;

  @Transform(parseQueryBoolean)
  @IsOptional()
  @IsBoolean({ message: 'apartmentFriendly debe ser true o false' })
  apartmentFriendly?: boolean;

  @Transform(parseQueryBoolean)
  @IsOptional()
  @IsBoolean({ message: 'yardRequired debe ser true o false' })
  yardRequired?: boolean;

  @Transform(parseQueryBoolean)
  @IsOptional()
  @IsBoolean({ message: 'vaccinated debe ser true o false' })
  vaccinated?: boolean;

  @Transform(parseQueryBoolean)
  @IsOptional()
  @IsBoolean({ message: 'dewormed debe ser true o false' })
  dewormed?: boolean;

  @Transform(parseQueryBoolean)
  @IsOptional()
  @IsBoolean({ message: 'sterilized debe ser true o false' })
  sterilized?: boolean;

  @IsOptional()
  @IsUUID('4', { message: 'shelterId debe ser un UUID válido' })
  shelterId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page debe ser un número entero' })
  @Min(1, { message: 'page debe ser mayor o igual a 1' })
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit debe ser un número entero' })
  @Min(1, { message: 'limit debe ser al menos 1' })
  @Max(50, { message: 'limit no debe exceder 50' })
  limit: number = 12;
}
