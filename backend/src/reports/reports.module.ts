import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import {
  ReporteMascota,
  ReporteMascotaSchema,
} from './schemas/reporte-mascota.schema';
import { UserCrossValidationService } from './services/user-cross-validation.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ReporteMascota.name, schema: ReporteMascotaSchema },
    ]),
  ],
  controllers: [ReportsController],
  providers: [ReportsService, UserCrossValidationService, JwtAuthGuard],
  exports: [ReportsService, UserCrossValidationService],
})
export class ReportsModule {}
