import { Global, Module } from '@nestjs/common';
import { SupabaseJwtVerifier } from './supabase-jwt.verifier';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RolesGuard } from './roles.guard';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { SupabaseTokenGuard } from './supabase-token.guard';

/**
 * Autenticación (Supabase Auth, JWKS) y autorización por rol (PostgreSQL).
 * Global para que cualquier módulo pueda usar @UseGuards(JwtAuthGuard, RolesGuard).
 * Depende de PrismaModule (también global).
 */
@Global()
@Module({
  controllers: [AuthController],
  providers: [
    SupabaseJwtVerifier,
    JwtAuthGuard,
    RolesGuard,
    SupabaseTokenGuard,
    AuthService,
  ],
  exports: [SupabaseJwtVerifier, JwtAuthGuard, RolesGuard],
})
export class AuthModule {}
