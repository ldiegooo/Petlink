import {
  Inject,
  Injectable,
  Logger,
  Optional,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createRemoteJWKSet,
  errors as joseErrors,
  jwtVerify,
  type JWTPayload,
  type JWTVerifyGetKey,
} from 'jose';

/**
 * Token opcional para inyectar un resolvedor de claves alternativo
 * (por ejemplo, un JWKS local en pruebas). En producción NO se registra y
 * se usa el JWKS remoto oficial del proyecto Supabase.
 */
export const SUPABASE_JWT_KEY_RESOLVER = Symbol('SUPABASE_JWT_KEY_RESOLVER');

/**
 * Algoritmos asimétricos admitidos por las JWT Signing Keys de Supabase.
 * HS256 se excluye a propósito: el proyecto firma con ES256 (JWKS) y aceptar
 * HS256 abriría la puerta a ataques de confusión de algoritmo.
 */
const ALLOWED_ALGORITHMS = ['ES256', 'RS256'];
const EXPECTED_AUDIENCE = 'authenticated';
const EXPECTED_DB_ROLE = 'authenticated';
const CLOCK_TOLERANCE_SECONDS = 30;
export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

export interface SupabaseJwtClaims extends JWTPayload {
  sub: string;
  email?: string;
  role?: string;
  session_id?: string;
  is_anonymous?: boolean;
  user_metadata?: Record<string, unknown>;
}

/**
 * Verifica criptográficamente los access tokens emitidos por Supabase Auth.
 *
 * - Firma: ES256/RS256 contra el JWKS del proyecto
 *   (`<SUPABASE_URL>/auth/v1/.well-known/jwks.json`), con caché y recarga
 *   automática cuando aparece un `kid` desconocido (rotación de claves).
 * - Claims: `exp` (obligatorio), `iss`, `aud = authenticated`,
 *   `role = authenticated`, `sub` con formato UUID.
 * - Sin secretos de respaldo: si la configuración es inválida, toda
 *   verificación falla (503) y nunca se concede acceso.
 */
@Injectable()
export class SupabaseJwtVerifier {
  private readonly logger = new Logger(SupabaseJwtVerifier.name);
  private readonly issuer?: string;
  private readonly keyResolver?: JWTVerifyGetKey;
  private readonly configError?: string;

  constructor(
    configService: ConfigService,
    @Optional()
    @Inject(SUPABASE_JWT_KEY_RESOLVER)
    injectedResolver?: JWTVerifyGetKey,
  ) {
    const issuer = SupabaseJwtVerifier.resolveIssuer(
      configService.get<string>('SUPABASE_URL'),
    );

    if (!issuer) {
      this.configError =
        'SUPABASE_URL no está definida o no es una URL https válida del proyecto Supabase. ' +
        'Los endpoints protegidos rechazarán todas las solicitudes hasta corregirla.';
      this.logger.error(this.configError);
      return;
    }

    this.issuer = issuer;
    this.keyResolver =
      injectedResolver ??
      createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`), {
        cacheMaxAge: 10 * 60 * 1000,
        cooldownDuration: 30 * 1000,
        timeoutDuration: 5 * 1000,
      });
  }

  /** Deriva el issuer (`https://<ref>.supabase.co/auth/v1`) sin exponer su valor. */
  static resolveIssuer(rawUrl: string | undefined): string | undefined {
    if (typeof rawUrl !== 'string') return undefined;
    const trimmed = rawUrl.trim();
    if (trimmed === '' || /[[\]]/.test(trimmed)) return undefined;

    let url: URL;
    try {
      url = new URL(trimmed);
    } catch {
      return undefined;
    }

    const isLocalDev =
      url.protocol === 'http:' &&
      (url.hostname === 'localhost' || url.hostname === '127.0.0.1');
    if (url.protocol !== 'https:' && !isLocalDev) return undefined;
    // Debe ser solo el origen del proyecto (p. ej. https://<ref>.supabase.co).
    if (
      (url.pathname !== '/' && url.pathname !== '') ||
      url.search ||
      url.hash ||
      url.username ||
      (!isLocalDev && !url.hostname.includes('.'))
    ) {
      return undefined;
    }

    return `${url.origin}/auth/v1`;
  }

  async verify(token: string): Promise<SupabaseJwtClaims> {
    if (this.configError || !this.keyResolver || !this.issuer) {
      throw new ServiceUnavailableException(
        'La autenticación no está configurada correctamente en el servidor.',
      );
    }

    let payload: JWTPayload;
    try {
      ({ payload } = await jwtVerify(token, this.keyResolver, {
        issuer: this.issuer,
        audience: EXPECTED_AUDIENCE,
        algorithms: ALLOWED_ALGORITHMS,
        requiredClaims: ['sub', 'exp', 'iat'],
        clockTolerance: CLOCK_TOLERANCE_SECONDS,
      }));
    } catch (err) {
      throw this.mapVerificationError(err);
    }

    if (payload.role !== EXPECTED_DB_ROLE) {
      throw new UnauthorizedException('Token sin sesión de usuario válida');
    }
    if (typeof payload.sub !== 'string' || !UUID_REGEX.test(payload.sub)) {
      throw new UnauthorizedException('Identidad del token inválida');
    }
    if (payload.session_id !== undefined && !isValidUuid(payload.session_id)) {
      throw new UnauthorizedException('Identificador de sesión inválido');
    }

    return payload as SupabaseJwtClaims;
  }

  private mapVerificationError(err: unknown): Error {
    if (err instanceof joseErrors.JWTExpired) {
      return new UnauthorizedException('Token expirado');
    }
    if (err instanceof joseErrors.JWKSTimeout) {
      this.logger.error(
        'Tiempo de espera agotado al obtener el JWKS de Supabase',
      );
      return new ServiceUnavailableException(
        'No fue posible validar el token en este momento.',
      );
    }
    // Cualquier error que no sea de validación JOSE (red, DNS, JWKS corrupto)
    // es un fallo de infraestructura: se deniega el acceso con 503.
    if (
      err instanceof joseErrors.JWKSInvalid ||
      !(err instanceof joseErrors.JOSEError)
    ) {
      this.logger.error('No fue posible obtener el JWKS de Supabase');
      return new ServiceUnavailableException(
        'No fue posible validar el token en este momento.',
      );
    }
    if (err instanceof joseErrors.JWSSignatureVerificationFailed) {
      return new UnauthorizedException('Firma del token inválida');
    }
    return new UnauthorizedException('Token inválido');
  }
}
