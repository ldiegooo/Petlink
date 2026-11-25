import { IsEnum, IsOptional } from 'class-validator';
import { EstadoCaso } from '../enums/case-status.enum';
import { EstadoPublicacion } from '../enums/publication-status.enum';

/**
 * DTO para que el propietario autenticado actualice el estado de su propio reporte
 * (PATCH /api/v1/reports/:id/status).
 * - Nunca acepta `usuarioId`, fechas ni estados de moderación administrativa.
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
}
