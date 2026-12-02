import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class UpdateUserStatusDto {
  @IsBoolean({ message: 'isActive debe ser un valor booleano' })
  @IsNotEmpty({ message: 'isActive es obligatorio' })
  isActive!: boolean;

  @IsOptional()
  @IsString({ message: 'El motivo debe ser una cadena de texto' })
  @MaxLength(500, {
    message: 'El motivo no puede exceder 500 caracteres',
  })
  reason?: string;
}
