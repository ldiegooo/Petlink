import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DonationsController } from './donations.controller';
import { DonationsService } from './donations.service';
import { MercadoPagoClient } from './mercado-pago.client';

@Module({
  imports: [AuthModule],
  controllers: [DonationsController],
  providers: [DonationsService, MercadoPagoClient],
  exports: [DonationsService],
})
export class DonationsModule {}
