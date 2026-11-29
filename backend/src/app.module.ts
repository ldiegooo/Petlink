import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { validate } from './config/env.validation';
import { DatabaseModule } from './database/mongoose.module';
import { ReportsModule } from './reports/reports.module';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { SheltersModule } from './shelters/shelters.module';
import { RescuersModule } from './rescuers/rescuers.module';
import { AdoptionsModule } from './adoptions/adoptions.module';
import { SightingsModule } from './sightings/sightings.module';
import { InterventionsModule } from './interventions/interventions.module';
import { DonationsModule } from './donations/donations.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate,
      envFilePath: ['.env.local', '.env'],
    }),
    DatabaseModule.forRoot(),
    ReportsModule,
    SightingsModule,
    InterventionsModule,
    PrismaModule,
    AuthModule,
    SheltersModule,
    RescuersModule,
    AdoptionsModule,
    DonationsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
