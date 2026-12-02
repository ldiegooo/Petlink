import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../reports/guards/current-user.decorator';
import { AuthenticatedUser, JwtAuthGuard } from './jwt-auth.guard';
import {
  RequestWithSupabaseClaims,
  SupabaseTokenGuard,
} from './supabase-token.guard';
import { AuthService } from './auth.service';
import { SyncUserDto } from './dto/sync-user.dto';
import type { SupabaseJwtClaims } from './supabase-jwt.verifier';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /**
   * Alta/sincronización del usuario de Supabase Auth en public.users.
   * Idempotente: el frontend la llama cada vez que hay una sesión real.
   * El rol nunca se toma del cliente.
   */
  @Post('sync')
  @UseGuards(SupabaseTokenGuard)
  @HttpCode(HttpStatus.OK)
  sync(@Req() req: RequestWithSupabaseClaims, @Body() dto: SyncUserDto) {
    return this.authService.syncUser(
      req.supabaseClaims as SupabaseJwtClaims,
      dto,
    );
  }

  /**
   * Devuelve la identidad autenticada tal como la resuelve el backend
   * (rol y estado desde PostgreSQL). Solo lectura.
   */
  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthenticatedUser) {
    return { user };
  }

  /**
   * Libera la sesión activa en PostgreSQL únicamente si el `session_id` del
   * JWT coincide con la sesión vigente del usuario.
   */
  @Post('logout')
  @UseGuards(SupabaseTokenGuard)
  @HttpCode(HttpStatus.OK)
  logout(@Req() req: RequestWithSupabaseClaims) {
    return this.authService.logout(req.supabaseClaims as SupabaseJwtClaims);
  }
}
