import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthenticatedUser, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { ShelterOwnerGuard } from '../auth/shelter-owner.guard';
import { ShelterIdSource } from '../auth/shelter-id-source.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { CreateAffiliationDto } from './dto/create-affiliation.dto';
import { ReviewAffiliationDto } from './dto/review-affiliation.dto';
import { ShelterAffiliationsService } from './shelter-affiliations.service';

@Controller('shelters')
@UseGuards(JwtAuthGuard)
export class ShelterAffiliationsController {
  constructor(
    private readonly affiliationsService: ShelterAffiliationsService,
  ) {}

  /**
   * Consulta el historial propio de afiliaciones del usuario autenticado
   * (accesible también si su rol global RESCATISTA fue suspendido o revocado).
   */
  @Get('affiliations/mine')
  findMine(@CurrentUser() user: AuthenticatedUser) {
    return this.affiliationsService.findMine(user);
  }

  /**
   * RF-28, RB-03: Un usuario con rol global RESCATISTA solicita afiliarse a un refugio APROBADO.
   */
  @Post(':id/affiliations')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('RESCATISTA')
  @HttpCode(HttpStatus.CREATED)
  create(
    @Param('id') shelterId: string,
    @Body() dto: CreateAffiliationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.affiliationsService.createAffiliation(shelterId, dto, user);
  }

  /**
   * Lista las afiliaciones de un refugio (exclusivo para su Responsable Principal o ADMINISTRADOR).
   */
  @Get(':id/affiliations')
  findByShelter(
    @Param('id') shelterId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.affiliationsService.findByShelterForOwnerOrAdmin(
      shelterId,
      user,
    );
  }

  /**
   * RF-28, RB-19: Retiro voluntario de afiliación por parte del titular.
   * Conserva el registro histórico cambiando su estado a RETIRADA.
   */
  @Delete(':id/affiliations/me')
  @HttpCode(HttpStatus.OK)
  withdrawMine(
    @Param('id') shelterId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.affiliationsService.withdrawMyAffiliation(shelterId, user);
  }

  /**
   * RF-28, RB-02, RB-04: El Responsable Principal del refugio aprueba, rechaza o revoca una afiliación.
   */
  @Patch(':id/affiliations/:affiliationId')
  @UseGuards(JwtAuthGuard, ShelterOwnerGuard)
  @ShelterIdSource('params', 'id')
  review(
    @Param('id') shelterId: string,
    @Param('affiliationId') affiliationId: string,
    @Body() dto: ReviewAffiliationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.affiliationsService.reviewAffiliation(
      shelterId,
      affiliationId,
      dto,
      user,
    );
  }
}
