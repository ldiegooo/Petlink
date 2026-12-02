import { IsString, MaxLength, MinLength } from 'class-validator';

export class RevokeUserSessionDto {
  @IsString({ message: 'El motivo debe ser una cadena de texto' })
  @MinLength(10, {
    message: 'El motivo debe tener al menos 10 caracteres',
  })
  @MaxLength(500, {
    message: 'El motivo no puede exceder 500 caracteres',
  })
  reason!: string;
}
