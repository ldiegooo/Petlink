import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AbuseReportsController } from './abuse-reports.controller';
import { AbuseReportsService } from './abuse-reports.service';
import {
  ReporteMaltrato,
  ReporteMaltratoSchema,
} from './schemas/reporte-maltrato.schema';
import { ReportsModule } from '../reports/reports.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ReporteMaltrato.name, schema: ReporteMaltratoSchema },
    ]),
    ReportsModule,
  ],
  controllers: [AbuseReportsController],
  providers: [AbuseReportsService],
  exports: [AbuseReportsService],
})
export class AbuseReportsModule {}
