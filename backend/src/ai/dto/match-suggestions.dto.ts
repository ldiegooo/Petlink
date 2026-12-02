import {
  IsOptional,
  IsString,
  IsEnum,
  ValidateNested,
  IsMongoId,
  IsDateString,
  IsInt,
  Min,
  Max,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  MascotaDetalleDto,
  UbicacionDto,
} from '../../reports/dto/create-report.dto';
import { TipoReporte } from '../../reports/enums/report-type.enum';

export class MatchSuggestionsRequestDto {
  @IsMongoId({ message: 'reporteId debe ser un ObjectId válido de MongoDB' })
  @IsOptional()
  reporteId?: string;

  @IsEnum(TipoReporte, {
    message: 'tipoReporte debe ser PERDIDA o ENCONTRADA',
  })
  @IsOptional()
  tipoReporte?: TipoReporte;

  @ValidateNested()
  @Type(() => MascotaDetalleDto)
  @IsOptional()
  mascota?: MascotaDetalleDto;

  @ValidateNested()
  @Type(() => UbicacionDto)
  @IsOptional()
  ubicacion?: UbicacionDto;

  @IsDateString()
  @IsOptional()
  fechaEvento?: string;

  @IsString()
  @IsOptional()
  @MaxLength(2000, {
    message: 'descripcion no puede exceder 2000 caracteres',
  })
  descripcion?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  @IsOptional()
  limit?: number = 5;
}
