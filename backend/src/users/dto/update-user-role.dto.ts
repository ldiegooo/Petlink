import {
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  GLOBAL_ROLE_VALUES,
  type GlobalRoleValue,
} from './query-admin-users.dto';

export class UpdateUserRoleDto {
  @IsIn(GLOBAL_ROLE_VALUES, {
    message: 'role debe ser uno de: USUARIO, RESCATISTA, ADMINISTRADOR',
  })
  @IsNotEmpty({ message: 'El rol es obligatorio' })
  role!: GlobalRoleValue;

  @IsString({ message: 'El motivo debe ser una cadena de texto' })
  @MinLength(10, {
    message: 'El motivo debe tener al menos 10 caracteres',
  })
  @MaxLength(500, {
    message: 'El motivo no puede exceder 500 caracteres',
  })
  reason!: string;
}
