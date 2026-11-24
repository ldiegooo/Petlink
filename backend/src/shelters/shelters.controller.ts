import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthenticatedUser, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { RegisterShelterDto } from './dto/register-shelter.dto';
import { SheltersService } from './shelters.service';

@Controller('shelters')
export class SheltersController {
  constructor(private readonly sheltersService: SheltersService) {}

  /**
   * RF-02: Solicitud de registro de refugio por cualquier usuario autenticado.
   * No requiere rol global RESCATISTA.
   */
  @Post('register')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  register(
    @Body() dto: RegisterShelterDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.sheltersService.register(dto, user);
  }

  /**
   * Consulta los refugios del usuario autenticado (soporta múltiples refugios por usuario).
   */
  @Get('mine')
  @UseGuards(JwtAuthGuard)
  findMine(@CurrentUser() user: AuthenticatedUser) {
    return this.sheltersService.findMine(user);
  }

  /**
   * Listado público de refugios verificados (`APROBADO`).
   * Se declara antes de `:id` para que no lo capture esa ruta.
   */
  @Get()
  findAllPublic() {
    return this.sheltersService.findAllPublic();
  }

  /**
   * Consulta pública de un refugio verificado (`APROBADO`).
   * Nunca expone evidencias, historial de verificación ni datos privados del responsable.
   */
  @Get(':id')
  findPublicById(@Param('id') id: string) {
    return this.sheltersService.findPublicById(id);
  }
}
