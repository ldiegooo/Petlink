import { IsEnum } from 'class-validator';
import { BackupScope } from '../../generated/prisma/client';

export class CreateBackupDto {
  @IsEnum(BackupScope, {
    message: 'scope debe ser uno de: FULL, POSTGRESQL, MONGODB',
  })
  scope!: BackupScope;
}
