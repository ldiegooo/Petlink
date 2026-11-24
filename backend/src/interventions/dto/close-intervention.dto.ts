import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { EstadoIntervencion } from '../enums/intervention.enums';

export class CloseInterventionDto {
  @IsEnum(
    [
      EstadoIntervencion.CERRADA_CON_EXITO,
      EstadoIntervencion.CERRADA_SIN_EXITO,
      EstadoIntervencion.CANCELADA,
    ],
    {
      message:
        'estado debe ser CERRADA_CON_EXITO, CERRADA_SIN_EXITO o CANCELADA',
    },
  )
  @IsNotEmpty()
  estado!:
    | EstadoIntervencion.CERRADA_CON_EXITO
    | EstadoIntervencion.CERRADA_SIN_EXITO
    | EstadoIntervencion.CANCELADA;

  @IsString()
  @IsOptional()
  resultado?: string;

  @IsString()
  @IsOptional()
  motivoCancelacion?: string;
}
