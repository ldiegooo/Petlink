import { IsOptional, IsString, IsInt, Min, Max, IsEnum } from 'class-validator';
import { Type } from 'class-transformer';

export enum TipoReporteFiltro {
  LOST = 'lost',
  FOUND = 'found',
  PERDIDA = 'PERDIDA',
  ENCONTRADA = 'ENCONTRADA',
}

export class QueryReportsDto {
  @IsOptional()
  @IsEnum(TipoReporteFiltro, {
    message: 'El filtro tipo debe ser lost, found, PERDIDA o ENCONTRADA',
  })
  tipo?: string;

  @IsOptional()
  @IsString()
  especie?: string;

  @IsOptional()
  @IsString()
  texto?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 10;

  @IsOptional()
  @IsString()
  incluirReunidos24h?: string;
}
