import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Datos de perfil para el alta. No acepta rol, email, supabaseUid ni isActive:
 * la identidad sale del JWT verificado y el rol siempre es USUARIO al crear.
 */
export class SyncUserDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  lastName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;
}
