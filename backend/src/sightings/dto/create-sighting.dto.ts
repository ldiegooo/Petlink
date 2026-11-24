import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsDateString,
  IsArray,
  ArrayMinSize,
  ValidateNested,
  IsMongoId,
} from 'class-validator';
import { Type } from 'class-transformer';
import { UbicacionDto } from '../../reports/dto/create-report.dto';

export class CreateSightingDto {
  @IsMongoId({ message: 'reporteId debe ser un ObjectId válido de MongoDB' })
  @IsNotEmpty({ message: 'reporteId es obligatorio' })
  reporteId!: string;

  @IsString()
  @IsNotEmpty({ message: 'La observación del avistamiento es obligatoria' })
  observacion!: string;

  @IsString()
  @IsOptional()
  caracteristicasObservadas?: string;

  @ValidateNested()
  @Type(() => UbicacionDto)
  @IsNotEmpty({ message: 'La ubicación es obligatoria' })
  ubicacion!: UbicacionDto;

  @IsDateString(
    {},
    { message: 'eventDate debe ser una fecha válida en formato ISO' },
  )
  @IsNotEmpty({ message: 'eventDate es obligatoria' })
  eventDate!: string;

  @IsArray({ message: 'evidencia debe ser un arreglo de URLs' })
  @ArrayMinSize(1, {
    message: 'Se requiere al menos una evidencia para registrar el avistamiento',
  })
  @IsString({ each: true })
  evidencia!: string[];

  // NOTA: usuarioId, capturedAt, creadoEn y estadoRevision son generados
  // exclusivamente por el servidor (RF-24, RF-26, RB-14).
}
