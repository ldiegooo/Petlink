import { Module } from '@nestjs/common';
import { SheltersController } from './shelters.controller';
import { AdminSheltersController } from './admin-shelters.controller';
import { SheltersService } from './shelters.service';

@Module({
  controllers: [SheltersController, AdminSheltersController],
  providers: [SheltersService],
  exports: [SheltersService],
})
export class SheltersModule {}
