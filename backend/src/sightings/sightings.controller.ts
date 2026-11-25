import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { SightingsService } from './sightings.service';
import { CreateSightingDto } from './dto/create-sighting.dto';
import { ReviewSightingDto } from './dto/review-sighting.dto';
import { JwtAuthGuard, AuthenticatedUser } from '../auth/jwt-auth.guard';
import { RolesGuard, Roles } from '../auth/roles.guard';
import { CurrentUser } from '../reports/guards/current-user.decorator';
import { GlobalRole } from '../generated/prisma/enums';

@Controller()
export class SightingsController {
  constructor(private readonly sightingsService: SightingsService) {}

  /**
   * TAREA-S3-05 (ACT-F09-01):
   * Registrar avistamiento comunitario asociado a un reporte activo.
   */
  @Post('sightings')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() createSightingDto: CreateSightingDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.sightingsService.create(createSightingDto, user.sub);
  }

  /**
   * Mapa público de avistamientos validados (GET /api/v1/sightings/map).
   * Devuelve exclusivamente avistamientos con estadoRevision === 'VALIDADO',
   * anonimizados, sin evidencia privada y con ubicacionAproximada (RF-26, RF-27, RB-10, RNF-11).
   */
  @Get('sightings/map')
  async findValidatedForMap() {
    return this.sightingsService.findValidatedForMap();
  }

  /**
   * TAREA-S3-05 (ACT-F09-02):
   * Consulta pública de avistamientos por reporte (identidad anonimizada).
   */
  @Get('reports/:id/sightings')
  async findByReport(@Param('id') reportId: string) {
    return this.sightingsService.findByReportId(reportId);
  }

  /**
   * Listado administrativo global de avistamientos para moderación (GET /api/v1/admin/sightings).
   * Incluye ubicación exacta, evidencia y resumen del reporte asociado.
   * Restringido exclusivamente a ADMINISTRADOR.
   */
  @Get('admin/sightings')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(GlobalRole.ADMINISTRADOR)
  async findAllForAdmin(@Query('status') status?: string) {
    return this.sightingsService.findAllForAdmin(status);
  }

  /**
   * TAREA-S3-06 (ACT-F09-03):
   * Moderación de avistamiento (PENDIENTE, VALIDADO, DESCARTADO).
   * Restringido a ADMINISTRADOR (Decisión Pendiente 1 del ERS aún abierta).
   */
  @Patch('sightings/:id/review')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(GlobalRole.ADMINISTRADOR)
  async review(
    @Param('id') sightingId: string,
    @Body() reviewDto: ReviewSightingDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.sightingsService.review(sightingId, reviewDto, user.sub);
  }
}
