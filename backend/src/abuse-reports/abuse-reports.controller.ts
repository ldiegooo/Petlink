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
import { AbuseReportsService } from './abuse-reports.service';
import { CreateAbuseReportDto } from './dto/create-abuse-report.dto';
import { ModerateAbuseReportDto } from './dto/moderate-abuse-report.dto';
import { JwtAuthGuard, AuthenticatedUser } from '../auth/jwt-auth.guard';
import { RolesGuard, Roles } from '../auth/roles.guard';
import { CurrentUser } from '../reports/guards/current-user.decorator';
import { GlobalRole } from '../generated/prisma/enums';

@Controller()
export class AbuseReportsController {
  constructor(private readonly abuseReportsService: AbuseReportsService) {}

  /**
   * TAREA-S4-05 (ACT-F11-01):
   * Registrar denuncia de maltrato animal (POST /api/v1/reports/abuse y POST /api/v1/abuse-reports).
   */
  @Post(['reports/abuse', 'abuse-reports'])
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() dto: CreateAbuseReportDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.abuseReportsService.create(dto, user.sub);
  }

  /**
   * Consulta de denuncias de maltrato creadas por el usuario autenticado.
   */
  @Get(['reports/abuse/mine', 'abuse-reports/mine'])
  @UseGuards(JwtAuthGuard)
  async findMine(@CurrentUser() user: AuthenticatedUser) {
    return this.abuseReportsService.findByUser(user.sub);
  }

  /**
   * TAREA-S4-05 (ACT-F11-02):
   * Listado administrativo global de denuncias de maltrato (GET /api/v1/admin/abuse-reports).
   * Exclusivo para ADMINISTRADOR (RF-23).
   */
  @Get(['admin/abuse-reports', 'admin/reports/abuse'])
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(GlobalRole.ADMINISTRADOR)
  async findAllForAdmin(@Query('status') status?: string) {
    return this.abuseReportsService.findAllForAdmin(status);
  }

  /**
   * TAREA-S4-05 (ACT-F11-02):
   * Moderación de denuncia de maltrato por la Administración Central
   * (PATCH /api/v1/admin/abuse-reports/:id/review y PATCH /api/v1/reports/abuse/:id/moderate).
   */
  @Patch([
    'admin/abuse-reports/:id/review',
    'reports/abuse/:id/moderate',
    'abuse-reports/:id/moderate',
  ])
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(GlobalRole.ADMINISTRADOR)
  async moderate(
    @Param('id') reportId: string,
    @Body() dto: ModerateAbuseReportDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.abuseReportsService.moderate(reportId, dto, user.sub);
  }
}
