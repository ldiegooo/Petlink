import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthenticatedUser, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { BackupsService } from './backups.service';
import { CreateBackupDto } from './dto/create-backup.dto';

/**
 * Sistema de respaldos administrativos de PETLINK (Sprint 4 Bloque 5).
 * Restringido exclusivamente al rol global ADMINISTRADOR.
 *
 * Los archivos generados se almacenan fuera de carpetas públicas del frontend
 * y solo pueden descargarse mediante el endpoint autenticado `/:id/download`.
 */
@Controller('admin/backups')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMINISTRADOR')
export class AdminBackupsController {
  constructor(private readonly backupsService: BackupsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @Body() dto: CreateBackupDto,
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.backupsService.createBackup(dto.scope, admin);
  }

  @Get()
  findAll() {
    return this.backupsService.findAllForAdmin();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.backupsService.findByIdForAdmin(id);
  }

  @Get(':id/verify')
  verify(@Param('id') id: string) {
    return this.backupsService.verifyBackup(id);
  }

  @Get(':id/download')
  async download(
    @Param('id') id: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const { stream, fileName, sizeBytes, sha256 } =
      await this.backupsService.prepareDownload(id);

    res.setHeader('Content-Type', 'application/gzip');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Length', String(sizeBytes));
    res.setHeader('X-Backup-SHA256', sha256);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');

    return new StreamableFile(stream);
  }
}
