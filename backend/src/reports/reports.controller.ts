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
import {
  UpdateOwnReportStatusDto,
  ConfirmReunificationDto,
  LifecycleCheckDto,
} from './dto/update-report-status.dto';
import { JwtAuthGuard, AuthenticatedUser } from './guards/jwt-auth.guard';
import { RolesGuard, Roles } from '../auth/roles.guard';
import { GlobalRole } from '../generated/prisma/enums';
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
   * Consulta controlada del detalle completo de un reporte (datos de contacto y
   * coordenadas registradas) exclusivamente para el propietario o ADMINISTRADOR.
   */
  @Get(':id/detail')
  @UseGuards(JwtAuthGuard)
  async findAuthorizedDetail(
    @Param('id') reportId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.reportsService.findAuthorizedById(reportId, user);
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

  /**
   * TAREA-S4-08 (ACT-F08-05):
   * Verificación estricta de reunificación familiar (`REUNIDA_CON_SU_FAMILIA`)
   * exigiendo confirmación expresa de entrega o de la familia (RF-32, RB-24).
   */
  @Post(':id/confirm-reunification')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async confirmReunification(
    @Param('id') reportId: string,
    @Body() dto: ConfirmReunificationDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, any>> {
    return this.reportsService.confirmFamilyReunification(
      reportId,
      dto,
      user.sub,
    );
  }


  /**
   * TAREA-S4-08 (ACT-F08-04):
   * Confirmación de vigencia a los 90 días o reactivación de un reporte en condición INACTIVO.
   * Prohíbe reactivar reportes cerrados definitivamente por moderación o reunificación (RF-32, RB-25).
   */
  @Patch(':id/reactivate')
  @UseGuards(JwtAuthGuard)
  async reactivateOrConfirmContinue(
    @Param('id') reportId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.reportsService.confirmContinueOrReactivate(reportId, user.sub);
  }

  /**
   * TAREA-S4-08 (ACT-F08-04):
   * Evaluación y procesamiento del ciclo de vida a 90 días (aviso e inactivación) (RF-32, RB-25).
   * Restringido a ADMINISTRADOR.
   */
  @Post('lifecycle/check-90-days')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(GlobalRole.ADMINISTRADOR)
  @HttpCode(HttpStatus.OK)
  async runLifecycleCheck(@Body() dto: LifecycleCheckDto) {
    return this.reportsService.process90DayLifecycle(dto);
  }
}

