import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsArray,
  IsDateString,
  IsMongoId,
  ArrayMaxSize,
} from 'class-validator';
import {
  EstadoIntervencion,
  ModalidadIntervencion,
  TipoRegistroIntervencion,
} from '../enums/intervention.enums';

export class CreateInterventionDto {
  @IsMongoId({ message: 'reporteId debe ser un ObjectId válido' })
  @IsNotEmpty({ message: 'reporteId es obligatorio' })
  reporteId!: string;

  @IsMongoId({ message: 'intervencionOrigenId debe ser un ObjectId válido' })
  @IsOptional()
  intervencionOrigenId?: string;

  @IsEnum(ModalidadIntervencion, {
    message: 'modalidad debe ser INDEPENDIENTE, COLABORACION o REFUGIO',
  })
  @IsNotEmpty()
  modalidad!: ModalidadIntervencion;

  @IsEnum(TipoRegistroIntervencion, {
    message: 'tipoRegistro debe ser ORDINARIO o POSTERIOR_EMERGENCIA',
  })
  @IsOptional()
  tipoRegistro?: TipoRegistroIntervencion = TipoRegistroIntervencion.ORDINARIO;

  @IsString()
  @IsOptional()
  refugioId?: string;

  @IsArray()
  @IsString({ each: true })
  @ArrayMaxSize(2, {
    message: 'Se permite un máximo de 2 rescatistas por intervención (RB-16)',
  })
  @IsOptional()
  rescatistas?: string[];

  @IsString()
  @IsNotEmpty({ message: 'La descripción de la intervención es obligatoria' })
  descripcion!: string;

  @IsDateString({}, { message: 'fechaEvento debe ser una fecha ISO válida' })
  @IsNotEmpty({ message: 'fechaEvento es obligatoria' })
  fechaEvento!: string;

  @IsEnum(EstadoIntervencion)
  @IsOptional()
  estado?: EstadoIntervencion;

  @IsString()
  @IsOptional()
  resultado?: string;

  @IsString()
  @IsOptional()
  motivoRegistroPosterior?: string;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  evidencias?: string[];
}
