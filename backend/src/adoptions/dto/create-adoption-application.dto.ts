import {
  IsBoolean,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

/**
 * DTO para solicitud privada de adopción responsable (RF-08, RF-10).
 * Alineado al modelo Prisma `AdoptionApplication`.
 */
export class CreateAdoptionApplicationDto {
  @IsString({ message: 'housingType debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'El tipo de vivienda es obligatorio' })
  @MinLength(3, { message: 'housingType debe tener al menos 3 caracteres' })
  @MaxLength(100, { message: 'housingType no puede exceder 100 caracteres' })
  housingType!: string;

  @IsBoolean({ message: 'hasYard debe ser un valor booleano' })
  hasYard!: boolean;

  @IsString({ message: 'householdConditions debe ser una cadena de texto' })
  @MinLength(20, {
    message:
      'Describe las condiciones del hogar con al menos 20 caracteres.',
  })
  @MaxLength(2000, {
    message: 'householdConditions no puede exceder 2000 caracteres.',
  })
  householdConditions!: string;

  @IsString({ message: 'petExperience debe ser una cadena de texto' })
  @MinLength(20, {
    message:
      'Describe tu experiencia y antecedentes de tenencia responsable con al menos 20 caracteres.',
  })
  @MaxLength(2000, {
    message: 'petExperience no puede exceder 2000 caracteres.',
  })
  petExperience!: string;

  @IsString({ message: 'commitmentStatement debe ser una cadena de texto' })
  @MinLength(20, {
    message:
      'Redacta tu declaración de compromiso responsable con al menos 20 caracteres.',
  })
  @MaxLength(2000, {
    message: 'commitmentStatement no puede exceder 2000 caracteres.',
  })
  commitmentStatement!: string;
}
