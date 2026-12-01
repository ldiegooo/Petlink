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

export class PersonaSenaladaDto {
  @IsString()
  @IsOptional()
  @MaxLength(100)
  usuarioId?: string | null;

  @IsString()
  @IsNotEmpty({
    message:
      'La descripción o referencia de la persona señalada es obligatoria',
  })
  @MaxLength(1000)
  descripcion!: string;
}

export class CreateUnlawfulRemovalDto {
  @ValidateNested()
  @Type(() => PersonaSenaladaDto)
  @IsNotEmpty({ message: 'Los datos de la persona señalada son obligatorios' })
  personaSenalada!: PersonaSenaladaDto;

  @IsString()
  @IsNotEmpty({ message: 'La descripción del hecho es obligatoria' })
  @MaxLength(2000)
  descripcion!: string;

  @IsDateString(
    {},
    { message: 'fechaEvento debe ser una fecha válida en formato ISO' },
  )
  @IsNotEmpty({ message: 'fechaEvento es obligatoria' })
  fechaEvento!: string;

  @ValidateNested()
  @Type(() => UbicacionDto)
  @IsNotEmpty({ message: 'La ubicación es obligatoria' })
  ubicacion!: UbicacionDto;

  @IsArray({ message: 'evidencias debe ser un arreglo de URLs o rutas' })
  @ArrayMinSize(1, {
    message:
      'Se requiere al menos una evidencia para registrar la denuncia por retiro indebido',
  })
  @ArrayMaxSize(5, {
    message: 'Se permiten como máximo 5 evidencias por denuncia',
  })
  @IsString({ each: true })
  evidencias!: string[];
}
