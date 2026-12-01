import { IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { EstadoRevisionRetiroIndebido } from '../enums/unlawful-removal.enums';

/**
 * DTO para actualizar el estado de revisión de una denuncia por retiro indebido.
 * NOTA DE GOBERNANZA (Decisión Pendiente 2 ERS 2.2 / PETLINK_MONGO.md Sec. 3.5):
 * No se expone dictamen definitivo (PROCEDENTE / NO_PROCEDENTE) porque los perfiles
 * administrativos facultados para dictaminar permanecen abiertos en el ERS.
 */
export class ReviewUnlawfulRemovalDto {
  @IsEnum(EstadoRevisionRetiroIndebido, {
    message: 'estadoRevision debe ser PENDIENTE o EN_REVISION',
  })
  @IsNotEmpty({ message: 'estadoRevision es obligatorio' })
  estadoRevision!: EstadoRevisionRetiroIndebido;

  @IsString()
  @IsOptional()
  @MaxLength(1500)
  observaciones?: string;
}
