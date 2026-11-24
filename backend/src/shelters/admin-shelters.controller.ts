import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthenticatedUser, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { VerifyShelterDto } from './dto/verify-shelter.dto';
import { SheltersService } from './shelters.service';

@Controller('admin/shelters')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMINISTRADOR')
export class AdminSheltersController {
  constructor(private readonly sheltersService: SheltersService) {}

  /**
   * ACT-F07-02: Listado de solicitudes de refugio en estado PENDIENTE.
   * Exclusivo para ADMINISTRADOR.
   */
  @Get()
  findAll(@Query('status') status?: string) {
    return this.sheltersService.findAllForAdmin(status);
  }

  @Get('pending')
  findPending() {
    return this.sheltersService.findPendingForAdmin();
  }

  /**
   * RF-03, RB-01: Verificación administrativa de un refugio
   * (aprobar, rechazar o suspender con registro en historial).
   */
  @Patch(':id/verify')
  verify(
    @Param('id') id: string,
    @Body() dto: VerifyShelterDto,
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.sheltersService.verifyShelter(id, dto, admin);
  }
}
