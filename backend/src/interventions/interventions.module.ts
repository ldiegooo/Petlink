import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { InterventionsController } from './interventions.controller';
import { InterventionsService } from './interventions.service';
import {
  IntervencionRescate,
  IntervencionRescateSchema,
} from './schemas/intervencion-rescate.schema';
import {
  ReporteMascota,
  ReporteMascotaSchema,
} from '../reports/schemas/reporte-mascota.schema';
import { ReportsModule } from '../reports/reports.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: IntervencionRescate.name, schema: IntervencionRescateSchema },
      { name: ReporteMascota.name, schema: ReporteMascotaSchema },
    ]),
    ReportsModule,
  ],
  controllers: [InterventionsController],
  providers: [InterventionsService],
  exports: [InterventionsService],
})
export class InterventionsModule {}
