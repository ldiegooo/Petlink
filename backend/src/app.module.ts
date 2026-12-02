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
import { AbuseReportsModule } from './abuse-reports/abuse-reports.module';
import { UnlawfulRemovalsModule } from './unlawful-removals/unlawful-removals.module';
import { AiModule } from './ai/ai.module';
import { UsersModule } from './users/users.module';
import { BackupsModule } from './backups/backups.module';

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
    AbuseReportsModule,
    UnlawfulRemovalsModule,
    AiModule,
    PrismaModule,
    AuthModule,
    UsersModule,
    BackupsModule,
    SheltersModule,
    RescuersModule,
    AdoptionsModule,
    DonationsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

