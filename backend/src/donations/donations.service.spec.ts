import {
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac } from 'crypto';
import type { PrismaService } from '../prisma/prisma.service';
import type { AuthenticatedUser } from '../auth/jwt-auth.guard';
import { DonationsService, mapMercadoPagoStatus } from './donations.service';
import type { MercadoPagoClient } from './mercado-pago.client';

const DONOR_USER: AuthenticatedUser = {
  sub: '11111111-1111-4111-8111-111111111101',
  userId: '00000000-0000-4000-8000-000000000101',
  email: 'donante@petlink.test',
  role: 'USUARIO',
};

const SHELTER_ID = '33333333-3333-4333-8333-333333333301';
const DONATION_ID = '77777777-7777-4777-8777-777777777701';
const WEBHOOK_SECRET = 'test_webhook_secret_petlink_2026';

function signWebhook(dataId: string, requestId: string, ts: string): string {
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${ts};`;
  const v1 = createHmac('sha256', WEBHOOK_SECRET)
    .update(manifest)
    .digest('hex');
  return `ts=${ts},v1=${v1}`;
}

describe('DonationsService (TAREA-S4-01 & TAREA-S4-02)', () => {
  let service: DonationsService;
  let prismaMock: any;
  let configMock: Partial<ConfigService>;
  let mpClientMock: jest.Mocked<Pick<MercadoPagoClient, 'createPreference' | 'getPaymentById'>>;

  beforeEach(() => {
    prismaMock = {
      shelter: {
        findUnique: jest.fn(),
      },
      donation: {
        create: jest.fn(),
        update: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
      },
      $queryRaw: jest.fn().mockResolvedValue([{ id: DONATION_ID }]),
      $transaction: jest.fn((fn: (tx: any) => Promise<any>) => fn(prismaMock)),
    };

    const envMap: Record<string, string> = {
      NODE_ENV: 'test',
      FRONTEND_URL: 'https://petlink.vercel.app',
      BACKEND_URL: 'https://api.petlink.example.com',
      API_PREFIX: 'api/v1',
      MERCADO_PAGO_WEBHOOK_SECRET: WEBHOOK_SECRET,
    };

    configMock = {
      get: jest.fn((key: string, defaultVal?: unknown) => {
        return key in envMap ? envMap[key] : defaultVal;
      }) as any,
    };

    mpClientMock = {
      createPreference: jest.fn(),
      getPaymentById: jest.fn(),
    };

    service = new DonationsService(
      prismaMock as unknown as PrismaService,
      configMock as ConfigService,
      mpClientMock as unknown as MercadoPagoClient,
    );
  });

  describe('createCheckout (RF-16, RNF-02, RB-01)', () => {
    it.each(['PENDIENTE', 'RECHAZADO', 'SUSPENDIDO'] as const)(
      'rechaza donación con ConflictException si el refugio está %s',
      async (status) => {
        prismaMock.shelter.findUnique.mockResolvedValue({
          id: SHELTER_ID,
          name: 'Refugio Prueba',
          status,
        });

        await expect(
          service.createCheckout(
            { shelterId: SHELTER_ID, amount: 150 },
            DONOR_USER,
          ),
        ).rejects.toThrow(ConflictException);

        expect(prismaMock.donation.create).not.toHaveBeenCalled();
        expect(mpClientMock.createPreference).not.toHaveBeenCalled();
      },
    );

    it('rechaza con NotFoundException si el refugio no existe', async () => {
      prismaMock.shelter.findUnique.mockResolvedValue(null);

      await expect(
        service.createCheckout(
          { shelterId: SHELTER_ID, amount: 100 },
          DONOR_USER,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('genera preferencia de Mercado Pago para un refugio APROBADO sin almacenar datos bancarios', async () => {
      prismaMock.shelter.findUnique.mockResolvedValue({
        id: SHELTER_ID,
        name: 'Refugio Morelia Aprobado',
        status: 'APROBADO',
      });
      prismaMock.donation.create.mockResolvedValue({
        id: DONATION_ID,
        shelterId: SHELTER_ID,
        donorId: DONOR_USER.userId,
        amount: 250,
        currency: 'MXN',
        status: 'PENDIENTE',
      });
      mpClientMock.createPreference.mockResolvedValue({
        preferenceId: 'pref_12345',
        initPoint: 'https://www.mercadopago.com.mx/checkout/v1/redirect?pref_id=pref_12345',
        sandboxInitPoint:
          'https://sandbox.mercadopago.com.mx/checkout/v1/redirect?pref_id=pref_12345',
      });
      prismaMock.donation.update.mockResolvedValue({
        id: DONATION_ID,
        mpPreferenceId: 'pref_12345',
      });

      const result = await service.createCheckout(
        { shelterId: SHELTER_ID, amount: 250, message: 'Para croquetas' },
        DONOR_USER,
      );

      expect(result.donationId).toBe(DONATION_ID);
      expect(result.preferenceId).toBe('pref_12345');
      expect(result.status).toBe('PENDIENTE');
      expect(result.checkoutUrl).toContain('mercadopago.com.mx');
      expect(mpClientMock.createPreference).toHaveBeenCalledWith(
        expect.objectContaining({
          donationId: DONATION_ID,
          amount: 250,
          notificationUrl:
            'https://api.petlink.example.com/api/v1/donations/webhook',
        }),
      );
    });

    it('marca la donación como CANCELADA si falla Mercado Pago al crear la preferencia (evita PENDIENTE huérfana)', async () => {
      prismaMock.shelter.findUnique.mockResolvedValue({
        id: SHELTER_ID,
        name: 'Refugio Morelia Aprobado',
        status: 'APROBADO',
      });
      prismaMock.donation.create.mockResolvedValue({
        id: DONATION_ID,
        shelterId: SHELTER_ID,
        donorId: DONOR_USER.userId,
        amount: 250,
        currency: 'MXN',
        status: 'PENDIENTE',
      });
      mpClientMock.createPreference.mockRejectedValue(
        new Error('Mercado Pago timeout'),
      );
      prismaMock.donation.update.mockResolvedValue({
        id: DONATION_ID,
        status: 'CANCELADA',
      });

      await expect(
        service.createCheckout(
          { shelterId: SHELTER_ID, amount: 250 },
          DONOR_USER,
        ),
      ).rejects.toThrow(ServiceUnavailableException);

      expect(prismaMock.donation.update).toHaveBeenCalledWith({
        where: { id: DONATION_ID },
        data: {
          status: 'CANCELADA',
          mpStatus: 'checkout_creation_failed',
        },
      });
    });

    it.each([
      [
        'BACKEND_URL ausente en producción (evita notification_url undefined)',
        {
          NODE_ENV: 'production',
          FRONTEND_URL: 'https://petlink.vercel.app',
          BACKEND_URL: '',
        },
      ],
      [
        'BACKEND_URL sin HTTPS en producción',
        {
          NODE_ENV: 'production',
          FRONTEND_URL: 'https://petlink.vercel.app',
          BACKEND_URL: 'http://api.petlink.example.com',
        },
      ],
      [
        'BACKEND_URL apuntando a localhost en producción',
        {
          NODE_ENV: 'production',
          FRONTEND_URL: 'https://petlink.vercel.app',
          BACKEND_URL: 'https://localhost:3000',
        },
      ],
      [
        'BACKEND_URL malformada en desarrollo',
        {
          NODE_ENV: 'development',
          FRONTEND_URL: 'http://localhost:5173',
          BACKEND_URL: 'no-es-una-url-valida',
        },
      ],
      [
        'BACKEND_URL ausente en desarrollo al intentar generar preferencia',
        {
          NODE_ENV: 'development',
          FRONTEND_URL: 'http://localhost:5173',
          BACKEND_URL: '',
        },
      ],
    ])(
      'impide crear preferencia de Mercado Pago cuando %s',
      async (_label, customEnv) => {
        prismaMock.shelter.findUnique.mockResolvedValue({
          id: SHELTER_ID,
          name: 'Refugio Morelia Aprobado',
          status: 'APROBADO',
        });

        const localConfig = {
          get: jest.fn((key: string, defaultVal?: unknown) => {
            const merged: Record<string, string> = {
              API_PREFIX: 'api/v1',
              ...customEnv,
            };
            return key in merged ? merged[key] : defaultVal;
          }),
        } as unknown as ConfigService;

        const isolatedService = new DonationsService(
          prismaMock as unknown as PrismaService,
          localConfig,
          mpClientMock as unknown as MercadoPagoClient,
        );

        await expect(
          isolatedService.createCheckout(
            { shelterId: SHELTER_ID, amount: 150 },
            DONOR_USER,
          ),
        ).rejects.toThrow(ServiceUnavailableException);

        // Falla antes de persistir una donación PENDIENTE o invocar el SDK con notification_url inválida
        expect(prismaMock.donation.create).not.toHaveBeenCalled();
        expect(mpClientMock.createPreference).not.toHaveBeenCalled();
      },
    );
  });

  describe('handleWebhook (RF-17, RB-06)', () => {
    const freshTs = () => String(Math.floor(Date.now() / 1000));

    it('rechaza firma x-signature inválida con UnauthorizedException', async () => {
      await expect(
        service.handleWebhook(
          { type: 'payment', data: { id: '99887766' } },
          { 'data.id': '99887766', type: 'payment' },
          {
            xSignature: `ts=${freshTs()},v1=${'a'.repeat(64)}`,
            xRequestId: 'req-001',
          },
        ),
      ).rejects.toThrow(UnauthorizedException);

      expect(mpClientMock.getPaymentById).not.toHaveBeenCalled();
    });

    it('rechaza notificaciones expiradas (replay attack) aunque la firma HMAC coincida', async () => {
      const paymentId = '99887766';
      const requestId = 'req-replay';
      const expiredTs = String(Math.floor(Date.now() / 1000) - 600);
      const sig = signWebhook(paymentId, requestId, expiredTs);

      await expect(
        service.handleWebhook(
          { type: 'payment', data: { id: paymentId } },
          { 'data.id': paymentId, type: 'payment' },
          { xSignature: sig, xRequestId: requestId },
        ),
      ).rejects.toThrow(UnauthorizedException);

      expect(mpClientMock.getPaymentById).not.toHaveBeenCalled();
    });

    it('concilia pago aprobado consultando directamente a Mercado Pago, valida monto/moneda y bloquea fila', async () => {
      const paymentId = '99887766';
      const requestId = 'req-002';
      const ts = freshTs();
      const sig = signWebhook(paymentId, requestId, ts);

      mpClientMock.getPaymentById.mockResolvedValue({
        id: paymentId,
        status: 'approved',
        statusDetail: 'accredited',
        externalReference: DONATION_ID,
        transactionAmount: 250,
        currencyId: 'MXN',
      });

      prismaMock.donation.findUnique.mockResolvedValue({
        id: DONATION_ID,
        amount: 250,
        currency: 'MXN',
        status: 'PENDIENTE',
        mpPaymentId: null,
        confirmedAt: null,
      });

      prismaMock.donation.update.mockResolvedValue({
        id: DONATION_ID,
        status: 'APROBADA',
        mpPaymentId: paymentId,
        confirmedAt: new Date('2026-11-29T20:00:00.000Z'),
      });

      const res = await service.handleWebhook(
        { type: 'payment', data: { id: paymentId } },
        { 'data.id': paymentId, type: 'payment' },
        { xSignature: sig, xRequestId: requestId },
      );

      expect(res.received).toBe(true);
      expect(res.idempotent).toBe(false);
      expect(res.status).toBe('APROBADA');
      expect(mpClientMock.getPaymentById).toHaveBeenCalledWith(paymentId);
      expect(prismaMock.$queryRaw).toHaveBeenCalledTimes(1);
      expect(prismaMock.donation.update).toHaveBeenCalledTimes(1);
    });

    it('rechaza con ConflictException si el monto o la moneda de Mercado Pago no coinciden con la donación', async () => {
      const paymentId = '99887767';
      const requestId = 'req-mismatch';
      const ts = freshTs();
      const sig = signWebhook(paymentId, requestId, ts);

      mpClientMock.getPaymentById.mockResolvedValueOnce({
        id: paymentId,
        status: 'approved',
        externalReference: DONATION_ID,
        transactionAmount: 20, // discrepancia frente a 250
        currencyId: 'MXN',
      });

      prismaMock.donation.findUnique.mockResolvedValue({
        id: DONATION_ID,
        amount: 250,
        currency: 'MXN',
        status: 'PENDIENTE',
        mpPaymentId: null,
        confirmedAt: null,
      });

      await expect(
        service.handleWebhook(
          { type: 'payment', data: { id: paymentId } },
          { 'data.id': paymentId, type: 'payment' },
          { xSignature: sig, xRequestId: requestId },
        ),
      ).rejects.toThrow(ConflictException);
      expect(prismaMock.donation.update).not.toHaveBeenCalled();

      mpClientMock.getPaymentById.mockResolvedValueOnce({
        id: paymentId,
        status: 'approved',
        externalReference: DONATION_ID,
        transactionAmount: 250,
        currencyId: 'USD', // moneda distinta
      });

      await expect(
        service.handleWebhook(
          { type: 'payment', data: { id: paymentId } },
          { 'data.id': paymentId, type: 'payment' },
          { xSignature: sig, xRequestId: requestId },
        ),
      ).rejects.toThrow(ConflictException);
      expect(prismaMock.donation.update).not.toHaveBeenCalled();
    });

    it('garantiza idempotencia ante reintentos duplicados del webhook y evita degradar APROBADA', async () => {
      const paymentId = '99887766';
      const requestId = 'req-003';
      const ts = freshTs();
      const sig = signWebhook(paymentId, requestId, ts);

      mpClientMock.getPaymentById.mockResolvedValue({
        id: paymentId,
        status: 'approved',
        statusDetail: 'accredited',
        externalReference: DONATION_ID,
        transactionAmount: 250,
        currencyId: 'MXN',
      });

      prismaMock.donation.findUnique.mockResolvedValue({
        id: DONATION_ID,
        amount: 250,
        currency: 'MXN',
        status: 'APROBADA',
        mpPaymentId: paymentId,
        confirmedAt: new Date('2026-11-29T20:00:00.000Z'),
      });

      const res = await service.handleWebhook(
        { type: 'payment', data: { id: paymentId } },
        { 'data.id': paymentId, type: 'payment' },
        { xSignature: sig, xRequestId: requestId },
      );

      expect(res.received).toBe(true);
      expect(res.idempotent).toBe(true);
      expect(res.status).toBe('APROBADA');
      expect(prismaMock.donation.update).not.toHaveBeenCalled();
    });
  });

  describe('mapMercadoPagoStatus()', () => {
    it('mapea correctamente los estados de Mercado Pago a DonationStatus', () => {
      expect(mapMercadoPagoStatus('approved')).toBe('APROBADA');
      expect(mapMercadoPagoStatus('rejected')).toBe('RECHAZADA');
      expect(mapMercadoPagoStatus('cancelled')).toBe('CANCELADA');
      expect(mapMercadoPagoStatus('refunded')).toBe('REEMBOLSADA');
      expect(mapMercadoPagoStatus('in_process')).toBe('PENDIENTE');
    });
  });
});
