import { Module } from '@nestjs/common';
import { SheltersController } from './shelters.controller';
import { AdminSheltersController } from './admin-shelters.controller';
import { ShelterAffiliationsController } from './shelter-affiliations.controller';
import { SheltersService } from './shelters.service';
import { ShelterAffiliationsService } from './shelter-affiliations.service';

@Module({
  controllers: [
    ShelterAffiliationsController,
    SheltersController,
    AdminSheltersController,
  ],
  providers: [SheltersService, ShelterAffiliationsService],
  exports: [SheltersService, ShelterAffiliationsService],
})
export class SheltersModule {}
