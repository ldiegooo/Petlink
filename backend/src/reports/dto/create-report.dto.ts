import {
  IsString,
  IsNotEmpty,
  IsEnum,
  IsArray,
  IsOptional,
  ValidateNested,
  IsDateString,
  ArrayMinSize,
  ArrayMaxSize,
  IsNumber,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { TipoReporte } from '../enums/report-type.enum';

export class UbicacionDto {
  @IsString()
  @IsNotEmpty()
  type: string = 'Point';

  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(2)
  @IsNumber({}, { each: true })
  coordinates!: number[]; // [longitud, latitud]

  @IsString()
  @IsOptional()
  referencia?: string;
}

export class MascotaDetalleDto {
  @IsString()
  @IsOptional()
  nombre?: string;

  @IsString()
  @IsNotEmpty({ message: 'La especie de la mascota es obligatoria' })
  especie!: string;

  @IsString()
  @IsOptional()
  raza?: string;

  @IsString()
  @IsOptional()
  color?: string;

  @IsString()
  @IsOptional()
  tamano?: string;

  @IsString()
  @IsOptional()
  @IsEnum(['MACHO', 'HEMBRA', 'DESCONOCIDO'], {
    message: 'El sexo debe ser MACHO, HEMBRA o DESCONOCIDO',
  })
  sexo?: string;

  @IsString()
  @IsOptional()
  edadAproximada?: string;

  @IsString()
  @IsOptional()
  caracteristicasDistintivas?: string;

  @IsArray()
  @ArrayMaxSize(5, { message: 'Se permiten como máximo 5 fotografías' })
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  @IsOptional()
  fotos?: string[];
}

export class CreateReportDto {
  @IsEnum(TipoReporte, {
    message: 'tipoReporte debe ser PERDIDA o ENCONTRADA',
  })
  @IsNotEmpty()
  tipoReporte!: TipoReporte;

  @ValidateNested()
  @Type(() => MascotaDetalleDto)
  @IsNotEmpty({ message: 'Los detalles de la mascota son obligatorios' })
  mascota!: MascotaDetalleDto;

  @IsDateString({}, { message: 'fechaEvento debe ser una fecha válida en formato ISO' })
  @IsNotEmpty({ message: 'fechaEvento es obligatoria' })
  fechaEvento!: string;

  @ValidateNested()
  @Type(() => UbicacionDto)
  @IsNotEmpty({ message: 'La ubicación es obligatoria' })
  ubicacion!: UbicacionDto;

  @IsString()
  @IsOptional()
  descripcion?: string;

  @IsString()
  @IsOptional()
  contactoReferencia?: string;

  // NOTA: No se aceptan usuarioId, creadoEn, actualizadoEn, estadoCaso,
  // ni estadoPublicacion desde el cliente; se derivan e inmutan en el servidor (RF-24, RB-07).
}
