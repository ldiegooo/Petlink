import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { InterventionsService } from './interventions.service';
import { CreateInterventionDto } from './dto/create-intervention.dto';
import { CloseInterventionDto } from './dto/close-intervention.dto';
import { JwtAuthGuard, AuthenticatedUser } from '../auth/jwt-auth.guard';
import { RolesGuard, Roles } from '../auth/roles.guard';
import { CurrentUser } from '../reports/guards/current-user.decorator';
import { GlobalRole } from '../generated/prisma/enums';

@Controller()
export class InterventionsController {
  constructor(private readonly interventionsService: InterventionsService) {}

  /**
   * TAREA-S3-07 & TAREA-S3-08 (ACT-F10-01, ACT-F10-02, ACT-F10-05):
   * Crear intervención de rescate ordinaria o registro posterior por emergencia.
   * Requiere rol RESCATISTA (o ADMINISTRADOR).
   */
  @Post('interventions')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(GlobalRole.RESCATISTA, GlobalRole.ADMINISTRADOR)
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() dto: CreateInterventionDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.interventionsService.create(dto, user.sub);
  }

  /**
   * TAREA-S3-08 (ACT-F10-04):
   * Cerrar o cancelar una intervención activa (solo el responsable).
   */
  @Patch('interventions/:id/close')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(GlobalRole.RESCATISTA, GlobalRole.ADMINISTRADOR)
  async close(
    @Param('id') id: string,
    @Body() closeDto: CloseInterventionDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.interventionsService.close(id, closeDto, user.sub);
  }

  /**
   * Consultar intervenciones asociadas a un reporte.
   */
  @Get('reports/:id/interventions')
  async findByReport(@Param('id') reportId: string) {
    return this.interventionsService.findByReportId(reportId);
  }
}
