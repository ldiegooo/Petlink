import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export enum AuthSyncEvent {
  SIGNED_IN = 'SIGNED_IN',
  INITIAL_SESSION = 'INITIAL_SESSION',
  TOKEN_REFRESHED = 'TOKEN_REFRESHED',
}

/**
 * Datos de perfil y contexto de sincronización para el alta/login.
 * No acepta rol, email, supabaseUid, isActive ni sessionId: la identidad y el
 * `session_id` salen exclusivamente del JWT verificado de Supabase.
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

  @IsOptional()
  @IsEnum(AuthSyncEvent)
  authEvent?: AuthSyncEvent;

  @IsOptional()
  @IsBoolean()
  claimSession?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  deviceLabel?: string;
}
