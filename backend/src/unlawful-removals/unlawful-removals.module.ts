import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { UnlawfulRemovalsController } from './unlawful-removals.controller';
import { UnlawfulRemovalsService } from './unlawful-removals.service';
import {
  DenunciaRetiroIndebido,
  DenunciaRetiroIndebidoSchema,
} from './schemas/denuncia-retiro-indebido.schema';
import { ReportsModule } from '../reports/reports.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: DenunciaRetiroIndebido.name,
        schema: DenunciaRetiroIndebidoSchema,
      },
    ]),
    ReportsModule,
  ],
  controllers: [UnlawfulRemovalsController],
  providers: [UnlawfulRemovalsService],
  exports: [UnlawfulRemovalsService],
})
export class UnlawfulRemovalsModule {}
