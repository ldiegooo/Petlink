import { Module } from '@nestjs/common';
import { AdminBackupsController } from './admin-backups.controller';
import {
  MONGO_BACKUP_EXPORTER,
  POSTGRES_BACKUP_EXPORTER,
} from './backup.constants';
import { BackupsService } from './backups.service';
import { MongoBackupExporter } from './exporters/mongo-backup.exporter';
import { PostgresBackupExporter } from './exporters/postgres-backup.exporter';

@Module({
  controllers: [AdminBackupsController],
  providers: [
    BackupsService,
    PostgresBackupExporter,
    MongoBackupExporter,
    {
      provide: POSTGRES_BACKUP_EXPORTER,
      useExisting: PostgresBackupExporter,
    },
    {
      provide: MONGO_BACKUP_EXPORTER,
      useExisting: MongoBackupExporter,
    },
  ],
  exports: [BackupsService],
})
export class BackupsModule {}
