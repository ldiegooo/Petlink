import { Global, Module } from '@nestjs/common';
import { SupabaseJwtVerifier } from './supabase-jwt.verifier';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RolesGuard } from './roles.guard';
import { ShelterOwnerGuard } from './shelter-owner.guard';
import { ShelterAffiliateGuard } from './shelter-affiliate.guard';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { SupabaseTokenGuard } from './supabase-token.guard';

/**
 * Autenticación (Supabase Auth, JWKS) y autorización por rol global y permisos
 * locales de refugio (PostgreSQL).
 * Global para que cualquier módulo pueda usar @UseGuards(JwtAuthGuard, RolesGuard / ShelterOwnerGuard / ShelterAffiliateGuard).
 * Depende de PrismaModule (también global).
 */
@Global()
@Module({
  controllers: [AuthController],
  providers: [
    SupabaseJwtVerifier,
    JwtAuthGuard,
    RolesGuard,
    ShelterOwnerGuard,
    ShelterAffiliateGuard,
    SupabaseTokenGuard,
    AuthService,
  ],
  exports: [
    SupabaseJwtVerifier,
    JwtAuthGuard,
    RolesGuard,
    ShelterOwnerGuard,
    ShelterAffiliateGuard,
  ],
})
export class AuthModule {}
