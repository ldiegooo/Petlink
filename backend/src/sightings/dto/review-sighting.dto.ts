import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { EstadoRevisionAvistamiento } from '../enums/review-status.enum';

export class ReviewSightingDto {
  @IsEnum(EstadoRevisionAvistamiento, {
    message: 'estadoRevision debe ser PENDIENTE, VALIDADO o DESCARTADO',
  })
  @IsNotEmpty({ message: 'estadoRevision es obligatorio' })
  estadoRevision!: EstadoRevisionAvistamiento;

  @IsString()
  @IsOptional()
  observacionesRevision?: string;
}
