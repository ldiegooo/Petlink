import { Module } from '@nestjs/common';
import { RescuersController } from './rescuers.controller';
import { AdminRescuersController } from './admin-rescuers.controller';
import { RescuersService } from './rescuers.service';

@Module({
  controllers: [RescuersController, AdminRescuersController],
  providers: [RescuersService],
  exports: [RescuersService],
})
export class RescuersModule {}
