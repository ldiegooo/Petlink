import { IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { EstadoRevisionMaltrato } from '../enums/abuse-report-status.enum';

export class ModerateAbuseReportDto {
  @IsEnum(EstadoRevisionMaltrato, {
    message:
      'estadoRevision debe ser PENDIENTE, EN_REVISION, ATENDIDO o DESCARTADO',
  })
  @IsNotEmpty({ message: 'estadoRevision es obligatorio' })
  estadoRevision!: EstadoRevisionMaltrato;

  @IsString()
  @IsOptional()
  @MaxLength(1500, {
    message: 'Las observaciones no pueden exceder 1500 caracteres',
  })
  observaciones?: string;
}
