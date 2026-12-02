import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthenticatedUser, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { UsersService } from './users.service';
import { QueryAdminUsersDto } from './dto/query-admin-users.dto';
import { UpdateUserRoleDto } from './dto/update-user-role.dto';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import { RevokeUserSessionDto } from './dto/revoke-user-session.dto';

/**
 * Gestión administrativa de usuarios (Sprint 4 Bloque 4).
 * Restringido exclusivamente al rol global ADMINISTRADOR.
 * No expone eliminación física (`DELETE`): las cuentas solo se desactivan
 * lógicamente para preservar integridad referencial y trazabilidad.
 */
@Controller('admin/users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMINISTRADOR')
export class AdminUsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  findAll(@Query() query: QueryAdminUsersDto) {
    return this.usersService.findAllForAdmin(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.usersService.findByIdForAdmin(id);
  }

  @Patch(':id/role')
  updateRole(
    @Param('id') id: string,
    @Body() dto: UpdateUserRoleDto,
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.usersService.updateUserRole(id, dto, admin);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.usersService.updateUserStatus(id, dto, admin);
  }

  @Post(':id/revoke-session')
  @HttpCode(HttpStatus.OK)
  revokeSession(
    @Param('id') id: string,
    @Body() dto: RevokeUserSessionDto,
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.usersService.revokeUserSession(id, dto, admin);
  }
}
