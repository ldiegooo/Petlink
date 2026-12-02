import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const GLOBAL_ROLE_VALUES = [
  'USUARIO',
  'RESCATISTA',
  'ADMINISTRADOR',
] as const;

export type GlobalRoleValue = (typeof GLOBAL_ROLE_VALUES)[number];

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

export class QueryAdminUsersDto {
  @IsOptional()
  @IsString({ message: 'search debe ser una cadena de texto' })
  @MaxLength(120, { message: 'search no puede exceder 120 caracteres' })
  search?: string;

  @IsOptional()
  @IsIn(GLOBAL_ROLE_VALUES, {
    message: 'role debe ser uno de: USUARIO, RESCATISTA, ADMINISTRADOR',
  })
  role?: GlobalRoleValue;

  @Transform(parseQueryBoolean)
  @IsOptional()
  @IsBoolean({ message: 'isActive debe ser true o false' })
  isActive?: boolean;

  @Type(() => Number)
  @IsOptional()
  @IsInt({ message: 'page debe ser un número entero' })
  @Min(1, { message: 'page debe ser al menos 1' })
  page?: number = 1;

  @Type(() => Number)
  @IsOptional()
  @IsInt({ message: 'limit debe ser un número entero' })
  @Min(1, { message: 'limit debe ser al menos 1' })
  @Max(50, { message: 'limit no puede exceder 50' })
  limit?: number = 10;
}
