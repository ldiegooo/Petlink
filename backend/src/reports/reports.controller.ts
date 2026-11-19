import {
  Controller,
  Post,
  Get,
  Body,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ReportsService } from './reports.service';
import { CreateReportDto } from './dto/create-report.dto';
import { QueryReportsDto } from './dto/query-reports.dto';
import { JwtAuthGuard, AuthenticatedUser } from './guards/jwt-auth.guard';
import { CurrentUser } from './guards/current-user.decorator';
import { ConfigService } from '@nestjs/config';
import { assertOwnedPhotoUrls } from './report-photos.policy';

@Controller('reports')
export class ReportsController {
  constructor(
    private readonly reportsService: ReportsService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * TAREA-S2-06 (ACT-F08-01):
   * Publicar reporte de mascota extraviada o encontrada.
   * Requiere autenticación JWT y valida existencia del usuario en PostgreSQL.
   */
  @Post()
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() createReportDto: CreateReportDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    // Fotos: solo URLs del Storage del proyecto en la carpeta del propio usuario
    assertOwnedPhotoUrls(
      createReportDto.mascota?.fotos,
      this.configService.get<string>('SUPABASE_URL'),
      user.sub,
    );
    // La identidad se extrae estrictamente del token JWT (RF-01, RB-07)
    return this.reportsService.create(createReportDto, user.sub);
  }

  /**
   * TAREA-S2-07 (ACT-F08-02):
   * Consultar reportes con filtros y paginación.
   * Endpoint público (RF-14, CU-06).
   */
  @Get()
  async findAll(@Query() queryDto: QueryReportsDto) {
    return this.reportsService.findAll(queryDto);
  }
}
