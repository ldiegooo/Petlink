import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AiController } from './ai.controller';
import { AiRateLimitGuard } from './ai-rate-limit.guard';
import { AiService } from './ai.service';
import {
  ReporteMascota,
  ReporteMascotaSchema,
} from '../reports/schemas/reporte-mascota.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ReporteMascota.name, schema: ReporteMascotaSchema },
    ]),
  ],
  controllers: [AiController],
  providers: [AiService, AiRateLimitGuard],
  exports: [AiService],
})
export class AiModule {}
