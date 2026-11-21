import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthenticatedUser, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ShelterOwnerGuard } from '../auth/shelter-owner.guard';
import { ShelterIdSource } from '../auth/shelter-id-source.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AdoptionsService } from './adoptions.service';
import { CreateAdoptionPetDto } from './dto/create-adoption-pet.dto';
import { UpdateAdoptionPetDto } from './dto/update-adoption-pet.dto';
import { QueryAdoptionsDto } from './dto/query-adoptions.dto';

@Controller()
export class AdoptionsController {
  constructor(private readonly adoptionsService: AdoptionsService) {}

  /**
   * RF-04, RF-06, RF-07: Publicar una nueva mascota en adopción junto con su ficha médica.
   * Restringido al Responsable Principal (`ownerId`) de un refugio `APROBADO`.
   */
  @Post('adoptions')
  @UseGuards(JwtAuthGuard, ShelterOwnerGuard)
  @ShelterIdSource('body', 'shelterId')
  @HttpCode(HttpStatus.CREATED)
  create(
    @Body() dto: CreateAdoptionPetDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.adoptionsService.create(dto, user);
  }

  /**
   * RF-05, RNF-05: Consulta pública del catálogo de mascotas en adopción con filtros y paginación.
   * Nunca expone campos médicos privados ni mascotas de refugios no aprobados.
   */
  @Get('adoptions')
  findAllPublic(@Query() query: QueryAdoptionsDto) {
    return this.adoptionsService.findAllPublic(query);
  }

  /**
   * RF-05, RNF-05: Consulta pública de una ficha detallada de adopción.
   */
  @Get('adoptions/:id')
  findPublicById(@Param('id') id: string) {
    return this.adoptionsService.findPublicById(id);
  }

  /**
   * RF-04, RB-02, RB-22: Actualización de una ficha de adopción y antecedentes médicos.
   * Restringido al Responsable Principal (`ownerId`) de un refugio `APROBADO`.
   */
  @Patch('adoptions/:id')
  @UseGuards(JwtAuthGuard)
  update(
    @Param('id') id: string,
    @Body() dto: UpdateAdoptionPetDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.adoptionsService.update(id, dto, user);
  }

  /**
   * Inventario privado de mascotas en adopción de un refugio.
   * Accesible exclusivamente para su Responsable Principal o un ADMINISTRADOR,
   * incluso si el refugio se encuentra suspendido temporalmente (RB-22, RB-23).
   */
  @Get('shelters/:id/adoptions')
  @UseGuards(JwtAuthGuard)
  findByShelter(
    @Param('id') shelterId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.adoptionsService.findByShelterForOwnerOrAdmin(shelterId, user);
  }
}
