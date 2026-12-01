import { IsBoolean, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { EstadoCaso } from '../enums/case-status.enum';
import { EstadoPublicacion } from '../enums/publication-status.enum';

/**
 * DTO para que el propietario autenticado actualice el estado de su propio reporte
 * (PATCH /api/v1/reports/:id/status).
 * - Nunca acepta `usuarioId`, fechas ni estados de moderación administrativa.
 * - TAREA-S4-08 (RF-32, RB-24): Incluye campos de verificación de confirmación de
 *   entrega o de la familia para la transición a `REUNIDA_CON_SU_FAMILIA`.
 */
export class UpdateOwnReportStatusDto {
  @IsOptional()
  @IsEnum(EstadoCaso, {
    message:
      'estadoCaso debe ser uno de: PERDIDA, ENCONTRADA, BAJO_RESGUARDO, REUNIDA_CON_SU_FAMILIA',
  })
  estadoCaso?: EstadoCaso;

  @IsOptional()
  @IsEnum([EstadoPublicacion.CERRADO_POR_USUARIO], {
    message:
      'estadoPublicacion solo puede actualizarse a CERRADO_POR_USUARIO por el propietario',
  })
  estadoPublicacion?: EstadoPublicacion;

  @IsOptional()
  @IsBoolean({
    message: 'confirmacionReunificacion debe ser un valor booleano',
  })
  confirmacionReunificacion?: boolean;

  @IsOptional()
  @IsEnum(['CONFIRMACION_FAMILIA', 'CONSTANCIA_ENTREGA'], {
    message:
      'tipoConfirmacion debe ser CONFIRMACION_FAMILIA o CONSTANCIA_ENTREGA',
  })
  tipoConfirmacion?: 'CONFIRMACION_FAMILIA' | 'CONSTANCIA_ENTREGA';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  detalleConfirmacion?: string;
}

/**
 * DTO dedicado para confirmar formalmente la reunificación familiar de un reporte
 * (POST /api/v1/reports/:id/confirm-reunification) (TAREA-S4-08, RF-32, RB-24).
 */
export class ConfirmReunificationDto {
  @IsBoolean({
    message: 'confirmacionExpresa debe ser un valor booleano verdadero (true)',
  })
  confirmacionExpresa!: boolean;

  @IsEnum(['CONFIRMACION_FAMILIA', 'CONSTANCIA_ENTREGA'], {
    message:
      'tipoConfirmacion debe ser CONFIRMACION_FAMILIA o CONSTANCIA_ENTREGA',
  })
  tipoConfirmacion!: 'CONFIRMACION_FAMILIA' | 'CONSTANCIA_ENTREGA';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  detalleConfirmacion?: string;
}

/**
 * DTO para el ciclo de vida a 90 días (TAREA-S4-08, RF-32, RB-25).
 * Nota: El plazo adicional de gracia tras el aviso de 90 días está sujeto a la
 * Decisión Pendiente 3 del ERS 2.2 (Sección 5.2).
 */
export class LifecycleCheckDto {
  @IsOptional()
  @IsBoolean()
  inactivarSinConfirmacion?: boolean;
}

