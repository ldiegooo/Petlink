import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SightingsController } from './sightings.controller';
import { SightingsService } from './sightings.service';
import {
  Avistamiento,
  AvistamientoSchema,
} from './schemas/avistamiento.schema';
import {
  ReporteMascota,
  ReporteMascotaSchema,
} from '../reports/schemas/reporte-mascota.schema';
import { ReportsModule } from '../reports/reports.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Avistamiento.name, schema: AvistamientoSchema },
      { name: ReporteMascota.name, schema: ReporteMascotaSchema },
    ]),
    ReportsModule,
  ],
  controllers: [SightingsController],
  providers: [SightingsService],
  exports: [SightingsService],
})
export class SightingsModule {}
