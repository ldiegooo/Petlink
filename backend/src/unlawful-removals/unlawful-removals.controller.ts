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
import { UnlawfulRemovalsService } from './unlawful-removals.service';
import { CreateUnlawfulRemovalDto } from './dto/create-unlawful-removal.dto';
import { ReviewUnlawfulRemovalDto } from './dto/review-unlawful-removal.dto';
import { JwtAuthGuard, AuthenticatedUser } from '../auth/jwt-auth.guard';
import { RolesGuard, Roles } from '../auth/roles.guard';
import { CurrentUser } from '../reports/guards/current-user.decorator';
import { GlobalRole } from '../generated/prisma/enums';

@Controller()
export class UnlawfulRemovalsController {
  constructor(
    private readonly unlawfulRemovalsService: UnlawfulRemovalsService,
  ) {}

  /**
   * TAREA-S4-06 (ACT-F11-03):
   * Registro confidencial de denuncias por retiros o traslados indebidos
   * (POST /api/v1/reports/unlawful-removal y POST /api/v1/unlawful-removals).
   */
  @Post(['reports/unlawful-removal', 'unlawful-removals'])
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() dto: CreateUnlawfulRemovalDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.unlawfulRemovalsService.create(dto, user.sub);
  }

  /**
   * TAREA-S4-06 (ACT-F11-04):
   * Consulta por el denunciante del estado general de sus denuncias sin datos sensibles
   * de terceros ni detalles reservados (RF-30, RB-26).
   */
  @Get(['reports/unlawful-removal/mine', 'unlawful-removals/mine'])
  @UseGuards(JwtAuthGuard)
  async findMine(@CurrentUser() user: AuthenticatedUser) {
    return this.unlawfulRemovalsService.findMine(user.sub);
  }

  /**
   * Consulta individual de estado de una denuncia por su denunciante (RB-26).
   */
  @Get(['reports/unlawful-removal/:id/status', 'unlawful-removals/:id/status'])
  @UseGuards(JwtAuthGuard)
  async findOneStatus(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.unlawfulRemovalsService.findOneStatusForReporter(id, user.sub);
  }

  /**
   * Listado reservado a la Administración Central (GET /api/v1/admin/unlawful-removals).
   */
  @Get(['admin/unlawful-removals', 'admin/reports/unlawful-removal'])
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(GlobalRole.ADMINISTRADOR)
  async findAllForAdmin(@Query('status') status?: string) {
    return this.unlawfulRemovalsService.findAllForAdmin(status);
  }

  /**
   * Actualización de estado de revisión administrativa (PENDIENTE | EN_REVISION).
   */
  @Patch([
    'admin/unlawful-removals/:id/review',
    'reports/unlawful-removal/:id/review',
    'unlawful-removals/:id/review',
  ])
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(GlobalRole.ADMINISTRADOR)
  async updateReviewStatus(
    @Param('id') id: string,
    @Body() dto: ReviewUnlawfulRemovalDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.unlawfulRemovalsService.updateReviewStatus(id, dto, user.sub);
  }
}
