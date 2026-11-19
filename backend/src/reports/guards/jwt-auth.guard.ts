/**
 * Compatibilidad: el guard real vive en src/auth/jwt-auth.guard.ts.
 * Verifica JWT de Supabase vía JWKS (ES256) y carga el usuario desde PostgreSQL.
 */
export { JwtAuthGuard } from '../../auth/jwt-auth.guard';
export type { AuthenticatedUser } from '../../auth/jwt-auth.guard';
