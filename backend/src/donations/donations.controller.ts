import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthenticatedUser, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { CreateDonationCheckoutDto } from './dto/create-donation-checkout.dto';
import {
  DonationsService,
  MercadoPagoWebhookBody,
  MercadoPagoWebhookQuery,
} from './donations.service';

@Controller()
export class DonationsController {
  constructor(private readonly donationsService: DonationsService) {}

  /**
   * TAREA-S4-01 (RF-16, RNF-02, RB-01):
   * Genera una preferencia de pago en Mercado Pago exclusivamente para refugios APROBADOS.
   */
  @Post('donations/checkout')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  createCheckout(
    @Body() dto: CreateDonationCheckoutDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.donationsService.createCheckout(dto, user);
  }

  /**
   * TAREA-S4-02 (RF-17, RB-06):
   * Webhook oficial de Mercado Pago. Valida firma criptográfica `x-signature` y
   * concilia directamente contra la API de Mercado Pago sin almacenar datos bancarios.
   */
  @Post('donations/webhook')
  @HttpCode(HttpStatus.OK)
  handleWebhook(
    @Body() body: MercadoPagoWebhookBody,
    @Query() query: MercadoPagoWebhookQuery,
    @Headers('x-signature') xSignature?: string,
    @Headers('x-request-id') xRequestId?: string,
  ) {
    return this.donationsService.handleWebhook(body, query, {
      xSignature,
      xRequestId,
    });
  }

  /**
   * Historial de donaciones realizadas por el usuario autenticado.
   */
  @Get('donations/my')
  @UseGuards(JwtAuthGuard)
  findMyDonations(@CurrentUser() user: AuthenticatedUser) {
    return this.donationsService.findMyDonations(user);
  }

  /**
   * Historial de donaciones recibidas por un refugio (solo Responsable Principal o ADMINISTRADOR).
   */
  @Get('shelters/:id/donations')
  @UseGuards(JwtAuthGuard)
  findByShelter(
    @Param('id') shelterId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.donationsService.findByShelter(shelterId, user);
  }
}
