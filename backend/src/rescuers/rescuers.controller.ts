import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthenticatedUser, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { CreateRescuerRequestDto } from './dto/create-rescuer-request.dto';
import { RescuersService } from './rescuers.service';

@Controller('rescuers')
@UseGuards(JwtAuthGuard)
export class RescuersController {
  constructor(private readonly rescuersService: RescuersService) {}

  /**
   * RF-25: Solicitud del rol global RESCATISTA por un usuario autenticado.
   * Exige perfil completo (`firstName`, `lastName`) y ruta de INE privada (`rescuers-ine/<uid>/<uuid>.<ext>`).
   */
  @Post('request')
  @HttpCode(HttpStatus.CREATED)
  createRequest(
    @Body() dto: CreateRescuerRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.rescuersService.createRequest(dto, user);
  }

  /**
   * Consulta el historial propio de solicitudes de rol rescatista (sin exponer `inePath`).
   * Accesible también si el rol global está actualmente suspendido o revocado.
   */
  @Get('requests/mine')
  findMine(@CurrentUser() user: AuthenticatedUser) {
    return this.rescuersService.findMine(user);
  }
}
