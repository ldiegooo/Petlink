import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsDateString,
  IsArray,
  ArrayMinSize,
  ArrayMaxSize,
  ValidateNested,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { UbicacionDto } from '../../reports/dto/create-report.dto';

export class CreateAbuseReportDto {
  @IsString()
  @IsNotEmpty({ message: 'La descripción de la denuncia es obligatoria' })
  @MaxLength(2000, {
    message: 'La descripción no puede exceder los 2000 caracteres',
  })
  descripcion!: string;

  @IsString()
  @IsOptional()
  @MaxLength(150)
  tipoSituacion?: string;

  @ValidateNested()
  @Type(() => UbicacionDto)
  @IsNotEmpty({ message: 'La ubicación es obligatoria' })
  ubicacion!: UbicacionDto;

  @IsDateString(
    {},
    { message: 'fechaReporte debe ser una fecha válida en formato ISO' },
  )
  @IsOptional()
  fechaReporte?: string;

  @IsArray({ message: 'evidencias debe ser un arreglo de URLs o rutas' })
  @ArrayMinSize(1, {
    message:
      'Se requiere al menos una evidencia visual para registrar la denuncia de maltrato',
  })
  @ArrayMaxSize(5, {
    message: 'Se permiten como máximo 5 evidencias por denuncia',
  })
  @IsString({ each: true })
  evidencias!: string[];

  // NOTA: usuarioId, estadoRevision, moderacion, creadoEn y actualizadoEn
  // son generados exclusivamente por el servidor (RF-22, RF-24).
}
