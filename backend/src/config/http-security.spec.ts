import { BadRequestException } from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  createHttpSecurityMiddleware,
  resolveMercadoPagoUrls,
} from './http-security.util';
import {
  GLOBAL_VALIDATION_PIPE_OPTIONS,
  createGlobalValidationPipe,
} from './validation-pipe.config';
import { CreateReportDto } from '../reports/dto/create-report.dto';
import { QueryReportsDto } from '../reports/dto/query-reports.dto';
import { SyncUserDto } from '../auth/dto/sync-user.dto';
import { CreateSightingDto } from '../sightings/dto/create-sighting.dto';
import { CreateDonationCheckoutDto } from '../donations/dto/create-donation-checkout.dto';

function createMockRes() {
  const headers: Record<string, string> = {};
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    setHeader: jest.fn((name: string, val: string) => {
      headers[name.toLowerCase()] = val;
    }),
    status: jest.fn(function (this: any, code: number) {
      this.statusCode = code;
      return this;
    }),
    json: jest.fn(function (this: any, payload: unknown) {
      this.body = payload;
      return this;
    }),
  };
  return { res: res as unknown as Response & { statusCode: number; body: any }, headers };
}

describe('P0 Seguridad HTTP/HTTPS (X-Forwarded-Proto) y ValidationPipe Global', () => {
  describe('createHttpSecurityMiddleware (Render proxy TLS + /api/v1/health)', () => {
    it('en producción permite peticiones con X-Forwarded-Proto: https y aplica HSTS', () => {
      const middleware = createHttpSecurityMiddleware({
        isProd: true,
        apiPrefix: 'api/v1',
      });
      const req = {
        method: 'GET',
        originalUrl: '/api/v1/reports',
        headers: { 'x-forwarded-proto': 'https' },
        secure: false,
      } as unknown as Request;
      const { res, headers } = createMockRes();
      const next = jest.fn();

      middleware(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(headers['x-content-type-options']).toBe('nosniff');
      expect(headers['x-frame-options']).toBe('DENY');
      expect(headers['strict-transport-security']).toContain('max-age=31536000');
    });

    it('en producción rechaza tráfico HTTP plano (X-Forwarded-Proto: http o ausente) en rutas API con 403', () => {
      const middleware = createHttpSecurityMiddleware({
        isProd: true,
        apiPrefix: 'api/v1',
      });

      for (const badHeaders of [{ 'x-forwarded-proto': 'http' }, {}]) {
        const req = {
          method: 'POST',
          originalUrl: '/api/v1/donations/checkout',
          headers: badHeaders,
          secure: false,
        } as unknown as Request;
        const { res, headers } = createMockRes();
        const next = jest.fn();

        middleware(req, res, next);

        expect(next).not.toHaveBeenCalled();
        expect(res.statusCode).toBe(403);
        expect(res.body).toMatchObject({ statusCode: 403, error: 'Forbidden' });
        expect(headers['strict-transport-security']).toBeUndefined();
      }
    });

    it('en producción permite el healthcheck interno de Render (GET/HEAD /api/v1/health) sin X-Forwarded-Proto', () => {
      const middleware = createHttpSecurityMiddleware({
        isProd: true,
        apiPrefix: 'api/v1',
      });

      for (const method of ['GET', 'HEAD']) {
        const req = {
          method,
          originalUrl: '/api/v1/health',
          headers: {},
          secure: false,
        } as unknown as Request;
        const { res } = createMockRes();
        const next = jest.fn();

        middleware(req, res, next);
        expect(next).toHaveBeenCalledTimes(1);
      }

      // POST a /api/v1/health por HTTP plano sí se bloquea
      const postReq = {
        method: 'POST',
        originalUrl: '/api/v1/health',
        headers: {},
        secure: false,
      } as unknown as Request;
      const { res } = createMockRes();
      const next = jest.fn();
      middleware(postReq, res, next);
      expect(next).not.toHaveBeenCalled();
      expect(res.statusCode).toBe(403);
    });

    it('en desarrollo y pruebas (isProd: false) no bloquea peticiones locales HTTP', () => {
      const middleware = createHttpSecurityMiddleware({
        isProd: false,
        apiPrefix: 'api/v1',
      });
      const req = {
        method: 'GET',
        originalUrl: '/api/v1/reports',
        headers: {},
        secure: false,
      } as unknown as Request;
      const { res } = createMockRes();
      const next = jest.fn();

      middleware(req, res, next);
      expect(next).toHaveBeenCalledTimes(1);
    });
  });

  describe('resolveMercadoPagoUrls', () => {
    it('extrae el primer origen HTTPS válido cuando FRONTEND_URL tiene múltiples orígenes separados por coma', () => {
      const resolved = resolveMercadoPagoUrls({
        rawFrontendUrl:
          'https://petlink.vercel.app, https://preview-petlink.vercel.app',
        rawBackendUrl: 'https://petlink-backend.onrender.com/',
        apiPrefix: '/api/v1/',
        isProd: true,
      });

      expect(resolved).toEqual({
        frontendOrigin: 'https://petlink.vercel.app',
        notificationUrl:
          'https://petlink-backend.onrender.com/api/v1/donations/webhook',
      });
    });
  });

  describe('createGlobalValidationPipe (whitelist + forbidNonWhitelisted + transform)', () => {
    const pipe = createGlobalValidationPipe();

    it('mantiene opciones globales estrictas habilitadas', () => {
      expect(GLOBAL_VALIDATION_PIPE_OPTIONS).toEqual({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      });
    });

    it('rechaza propiedades no permitidas en DTOs de entrada con BadRequestException (HTTP 400)', async () => {
      // 1. Inyección de estado o timestamps en CreateReportDto (RB-07)
      await expect(
        pipe.transform(
          {
            tipoReporte: 'PERDIDA',
            mascota: { especie: 'Canino' },
            fechaEvento: '2026-12-01T10:00:00.000Z',
            ubicacion: { type: 'Point', coordinates: [-101.19, 19.7] },
            estadoPublicacion: 'CERRADO_POR_USUARIO',
          },
          { type: 'body', metatype: CreateReportDto },
        ),
      ).rejects.toThrow(BadRequestException);

      // 2. Inyección de rol/sessionId en SyncUserDto
      await expect(
        pipe.transform(
          {
            firstName: 'Ana',
            role: 'ADMINISTRADOR',
            sessionId: 'forged-session',
          },
          { type: 'body', metatype: SyncUserDto },
        ),
      ).rejects.toThrow(BadRequestException);

      // 3. Inyección de informanteId en CreateSightingDto (RB-10)
      await expect(
        pipe.transform(
          {
            reporteId: '65f1a2b3c4d5e6f708192a3b',
            ubicacion: { type: 'Point', coordinates: [-101.19, 19.7] },
            descripcion: 'Visto cerca del parque',
            informanteId: 'fake-user',
          },
          { type: 'body', metatype: CreateSightingDto },
        ),
      ).rejects.toThrow(BadRequestException);

      // 4. Propiedad extra en CreateDonationCheckoutDto
      await expect(
        pipe.transform(
          {
            shelterId: '33333333-3333-4333-8333-333333333301',
            amount: 100,
            status: 'APROBADA',
          },
          { type: 'body', metatype: CreateDonationCheckoutDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('acepta y transforma solicitudes legítimas del frontend y no bloquea webhooks tipados como interfaz (Object)', async () => {
      const transformedQuery = await pipe.transform(
        {
          tipo: 'lost',
          especie: 'Canino',
          page: '2',
          limit: '12',
          incluirReunidos24h: 'true',
        },
        { type: 'query', metatype: QueryReportsDto },
      );
      expect(transformedQuery.page).toBe(2);
      expect(transformedQuery.limit).toBe(12);

      // En webhooks externos (MercadoPagoWebhookBody: interface -> Object en tiempo de ejecución),
      // Mercado Pago envía campos adicionales como live_mode, api_version y user_id.
      const mpPayload = {
        id: 123456,
        live_mode: true,
        type: 'payment',
        date_created: '2026-12-01T12:00:00Z',
        user_id: 998877,
        api_version: 'v1',
        action: 'payment.updated',
        data: { id: '88776655' },
      };
      const webhookResult = await pipe.transform(mpPayload, {
        type: 'body',
        metatype: Object,
      });
      expect(webhookResult).toEqual(mpPayload);
    });
  });
});
