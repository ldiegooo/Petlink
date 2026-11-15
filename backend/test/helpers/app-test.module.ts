/**
 * app-test.module.ts
 * ─────────────────────────────────────────────────────────────
 * Módulo NestJS de prueba completamente aislado.
 *
 * Registra los Guards y la estrategia JWT con la clave fija de
 * test (TEST_JWT_SECRET), sin conectarse a Supabase, PostgreSQL
 * ni MongoDB. Expone un endpoint protegido por rol para que las
 * suites de Supertest puedan validar los comportamientos HTTP.
 * ─────────────────────────────────────────────────────────────
 */

import {
  Controller,
  Get,
  Module,
  UseGuards,
  Request,
  UnauthorizedException,
  ForbiddenException,
  SetMetadata,
  Injectable,
  ExecutionContext,
  CanActivate,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as crypto from 'crypto';
import { TEST_JWT_SECRET, TestRole } from './jwt-test.helper';

// ─── Constante de metadatos de roles ──────────────────────────────────────

export const ROLES_KEY = 'roles';
export const Roles = (...roles: TestRole[]) => SetMetadata(ROLES_KEY, roles);

// ─── Guard JWT de prueba ───────────────────────────────────────────────────

/**
 * JwtAuthGuardTest
 * Verifica el token del header Authorization usando HMAC-SHA256
 * con la clave fija de prueba. No contacta a Supabase ni a ningún
 * servicio externo.
 */
@Injectable()
export class JwtAuthGuardTest implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<{
      headers: Record<string, string | undefined>;
      user?: { sub: string; role: TestRole };
    }>();

    const authHeader = req.headers['authorization'];

    // TC-AUTH-01: sin header Authorization
    if (!authHeader) {
      throw new UnauthorizedException('Token no proporcionado');
    }

    // TC-AUTH-05: formato incorrecto (falta "Bearer ")
    if (!authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Formato de token inválido');
    }

    const token = authHeader.slice(7); // quitar "Bearer "

    // TC-AUTH-02: token mal formado (no tiene exactamente 3 segmentos)
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new UnauthorizedException('Token con formato incorrecto');
    }

    try {
      // Verificar firma manualmente (mismo algoritmo que jwt-test.helper.ts)
      const [header, payload, signature] = parts;
      const expectedSig = crypto
        .createHmac('sha256', TEST_JWT_SECRET)
        .update(`${header}.${payload}`)
        .digest('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');

      // TC-AUTH-03: firma incorrecta
      if (signature !== expectedSig) {
        throw new UnauthorizedException('Firma del token inválida');
      }

      // Decodificar payload
      const decoded = JSON.parse(
        Buffer.from(payload, 'base64').toString('utf8'),
      ) as { sub: string; role: TestRole; exp: number; iat: number };

      // TC-AUTH-04: token expirado
      const now = Math.floor(Date.now() / 1000);
      if (decoded.exp < now) {
        throw new UnauthorizedException('Token expirado');
      }

      // Adjuntar usuario al request para los guards de roles
      req.user = { sub: decoded.sub, role: decoded.role };
      return true;
    } catch (err) {
      if (err instanceof UnauthorizedException) throw err;
      throw new UnauthorizedException('Token inválido o corrupto');
    }
  }
}

// ─── Guard de Roles de prueba ──────────────────────────────────────────────

/**
 * RolesGuardTest
 * Verifica que el usuario autenticado tenga al menos uno de los
 * roles requeridos por el decorador @Roles(). Si la ruta no tiene
 * @Roles definido, se permite el acceso.
 */
@Injectable()
export class RolesGuardTest implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<TestRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    // Sin @Roles: acceso libre (solo autenticación)
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const req = context.switchToHttp().getRequest<{
      user?: { sub: string; role: TestRole };
    }>();

    const userRole = req.user?.role;

    if (!userRole || !requiredRoles.includes(userRole)) {
      throw new ForbiddenException(
        `Acceso denegado. Se requiere uno de: [${requiredRoles.join(', ')}]`,
      );
    }

    return true;
  }
}

// ─── Controlador de prueba ─────────────────────────────────────────────────

/**
 * TestController
 * Expone endpoints mínimos para ejercitar los Guards en las suites.
 *
 *   GET /api/v1/test/public    → sin guards (200 siempre)
 *   GET /api/v1/test/me        → JwtAuthGuard (401 si token inválido)
 *   GET /api/v1/test/admin     → JwtAuthGuard + @Roles(ADMINISTRADOR)
 *   GET /api/v1/test/rescuer   → JwtAuthGuard + @Roles(RESCATISTA)
 */
@Controller('test')
export class TestController {
  @Get('public')
  getPublic() {
    return { status: 'ok', message: 'Endpoint público sin autenticación' };
  }

  @Get('me')
  @UseGuards(JwtAuthGuardTest)
  getMe(@Request() req: { user: { sub: string; role: TestRole } }) {
    return { status: 'ok', user: req.user };
  }

  @Get('admin')
  @UseGuards(JwtAuthGuardTest, RolesGuardTest)
  @Roles('ADMINISTRADOR')
  getAdminOnly() {
    return { status: 'ok', message: 'Acceso exclusivo ADMINISTRADOR' };
  }

  @Get('rescuer')
  @UseGuards(JwtAuthGuardTest, RolesGuardTest)
  @Roles('RESCATISTA')
  getRescuerOnly() {
    return { status: 'ok', message: 'Acceso exclusivo RESCATISTA' };
  }
}

// ─── Módulo de prueba ──────────────────────────────────────────────────────

@Module({
  controllers: [TestController],
  providers: [JwtAuthGuardTest, RolesGuardTest, Reflector],
})
export class AppTestModule {}
