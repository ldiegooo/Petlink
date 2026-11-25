import {
  Controller,
  Post,
  Get,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ReportsService } from './reports.service';
import { CreateReportDto } from './dto/create-report.dto';
import { QueryReportsDto } from './dto/query-reports.dto';
import { UpdateOwnReportStatusDto } from './dto/update-report-status.dto';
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
   * Consulta exclusivamente los reportes creados por el usuario autenticado
   * (GET /api/v1/reports/mine).
   * La identidad se toma estrictamente de `user.sub` en el token JWT.
   */
  @Get('mine')
  @UseGuards(JwtAuthGuard)
  async findMine(@CurrentUser() user: AuthenticatedUser) {
    return this.reportsService.findByOwner(user.sub);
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

  /**
   * Actualiza el estado de un reporte propio (PATCH /api/v1/reports/:id/status).
   * - Reporte PERDIDA: permite al propietario marcarlo como REUNIDA_CON_SU_FAMILIA.
   * - Reporte ENCONTRADA: permite al propietario cerrar el caso (CERRADO_POR_USUARIO / REUNIDA_CON_SU_FAMILIA).
   * - Rechaza con 403 Forbidden cualquier intento sobre reportes de otro usuario.
   */
  @Patch(':id/status')
  @UseGuards(JwtAuthGuard)
  async updateOwnStatus(
    @Param('id') reportId: string,
    @Body() dto: UpdateOwnReportStatusDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.reportsService.updateOwnReportStatus(reportId, dto, user.sub);
  }
}
