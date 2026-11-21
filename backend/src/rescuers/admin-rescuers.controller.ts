import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthenticatedUser, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { ReviewRescuerRequestDto } from './dto/review-rescuer-request.dto';
import { RescuersService } from './rescuers.service';

@Controller('admin/rescuers')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMINISTRADOR')
export class AdminRescuersController {
  constructor(private readonly rescuersService: RescuersService) {}

  /**
   * Lista las solicitudes de rescatista para la Administración Central (sin exponer `inePath`).
   */
  @Get('requests')
  findAll(@Query('status') status?: string) {
    return this.rescuersService.findAllForAdmin(status);
  }

  /**
   * RF-25, RB-20: Aprueba, rechaza, suspende o revoca una solicitud de rol global RESCATISTA.
   */
  @Patch(':id/review')
  review(
    @Param('id') id: string,
    @Body() dto: ReviewRescuerRequestDto,
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.rescuersService.reviewRequest(id, dto, admin);
  }

  /**
   * Acceso privado exclusivo para ADMINISTRADOR al documento INE mediante URL firmada de 60 s.
   */
  @Get(':id/ine-url')
  @Header('Cache-Control', 'no-store')
  getIneSignedUrl(@Param('id') id: string) {
    return this.rescuersService.getIneSignedUrl(id);
  }
}
