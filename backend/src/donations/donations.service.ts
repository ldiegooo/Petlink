import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthenticatedUser } from '../auth/jwt-auth.guard';
import type { DonationStatus } from '../generated/prisma/client';
import type { CreateDonationCheckoutDto } from './dto/create-donation-checkout.dto';
import { MercadoPagoClient } from './mercado-pago.client';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface MercadoPagoWebhookHeaders {
  xSignature?: string;
  xRequestId?: string;
}

export interface MercadoPagoWebhookQuery {
  'data.id'?: string;
  id?: string;
  type?: string;
  topic?: string;
}

export interface MercadoPagoWebhookBody {
  id?: string | number;
  type?: string;
  action?: string;
  data?: {
    id?: string | number;
  };
}

export function mapMercadoPagoStatus(mpStatus: string): DonationStatus {
  switch (mpStatus.toLowerCase()) {
    case 'approved':
      return 'APROBADA';
    case 'rejected':
      return 'RECHAZADA';
    case 'cancelled':
      return 'CANCELADA';
    case 'refunded':
    case 'charged_back':
      return 'REEMBOLSADA';
    default:
      return 'PENDIENTE';
  }
}

@Injectable()
export class DonationsService {
  private readonly logger = new Logger(DonationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly mercadoPagoClient: MercadoPagoClient,
  ) {}

  /**
   * TAREA-S4-01 (RF-16, RNF-02, RB-01):
   * Crea una intención de donación y genera la preferencia en Mercado Pago
   * ÚNICAMENTE si el refugio destino tiene estado `APROBADO`.
   */
  async createCheckout(
    dto: CreateDonationCheckoutDto,
    user: AuthenticatedUser,
  ) {
    if (!UUID_REGEX.test(dto.shelterId)) {
      throw new BadRequestException('shelterId debe ser un UUID v4 válido.');
    }

    const shelter = await this.prisma.shelter.findUnique({
      where: { id: dto.shelterId },
      select: {
        id: true,
        name: true,
        status: true,
      },
    });

    if (!shelter) {
      throw new NotFoundException('Refugio no encontrado.');
    }

    if (shelter.status !== 'APROBADO') {
      throw new ConflictException(
        `Solo los refugios en estado APROBADO pueden recibir donaciones (estado actual: ${shelter.status}).`,
      );
    }

    const roundedAmount = Math.round(dto.amount * 100) / 100;

    const donation = await this.prisma.donation.create({
      data: {
        shelterId: shelter.id,
        donorId: user.userId,
        amount: roundedAmount,
        currency: 'MXN',
        message: dto.message?.trim() || null,
        status: 'PENDIENTE',
      },
    });

    const frontendUrl = this.configService.get<string>(
      'FRONTEND_URL',
      'http://localhost:5173',
    );
    const backendUrl = this.configService.get<string>('BACKEND_URL')?.trim();
    const apiPrefix = this.configService.get<string>('API_PREFIX', 'api/v1');
    const notificationUrl = backendUrl
      ? `${backendUrl.replace(/\/+$/, '')}/${apiPrefix}/donations/webhook`
      : undefined;

    const preference = await this.mercadoPagoClient.createPreference({
      donationId: donation.id,
      shelterName: shelter.name,
      amount: roundedAmount,
      donorEmail: user.email,
      frontendUrl,
      notificationUrl,
    });

    await this.prisma.donation.update({
      where: { id: donation.id },
      data: {
        mpPreferenceId: preference.preferenceId,
      },
    });

    const isProd =
      this.configService.get<string>('NODE_ENV', 'development') ===
      'production';
    const checkoutUrl = isProd
      ? preference.initPoint || preference.sandboxInitPoint
      : preference.sandboxInitPoint || preference.initPoint;

    if (!checkoutUrl) {
      throw new ServiceUnavailableException(
        'Mercado Pago no devolvió una URL de checkout válida.',
      );
    }

    return {
      donationId: donation.id,
      shelterId: shelter.id,
      shelterName: shelter.name,
      amount: roundedAmount,
      currency: donation.currency,
      status: donation.status,
      preferenceId: preference.preferenceId,
      checkoutUrl,
      initPoint: preference.initPoint ?? checkoutUrl,
      sandboxInitPoint: preference.sandboxInitPoint ?? checkoutUrl,
    };
  }

  /**
   * Valida la firma criptográfica `x-signature` enviada por Mercado Pago
   * usando HMAC-SHA256 y comparación en tiempo constante.
   */
  verifyWebhookSignature(
    xSignature: string | undefined,
    xRequestId: string | undefined,
    dataId: string,
  ): void {
    const secret = this.configService
      .get<string>('MERCADO_PAGO_WEBHOOK_SECRET')
      ?.trim();

    if (!secret) {
      throw new ServiceUnavailableException(
        'MERCADO_PAGO_WEBHOOK_SECRET no está configurado en el servidor.',
      );
    }

    if (!xSignature || !xRequestId) {
      throw new UnauthorizedException(
        'Cabeceras de firma de Mercado Pago incompletas.',
      );
    }

    const parts = xSignature.split(',').reduce<Record<string, string>>(
      (acc, segment) => {
        const [k, v] = segment.split('=').map((item) => item.trim());
        if (k && v) acc[k] = v;
        return acc;
      },
      {},
    );

    const ts = parts.ts;
    const v1 = parts.v1;
    if (!ts || !v1) {
      throw new UnauthorizedException('Formato de cabecera x-signature inválido.');
    }

    const manifest = `id:${dataId.toLowerCase()};request-id:${xRequestId};ts:${ts};`;
    const expectedHex = createHmac('sha256', secret)
      .update(manifest)
      .digest('hex');

    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const receivedBuf = Buffer.from(v1, 'hex');

    if (
      expectedBuf.length === 0 ||
      expectedBuf.length !== receivedBuf.length ||
      !timingSafeEqual(expectedBuf, receivedBuf)
    ) {
      throw new UnauthorizedException(
        'Firma criptográfica del webhook de Mercado Pago inválida.',
      );
    }
  }

  /**
   * TAREA-S4-02 (RF-17, RB-06):
   * Recibe notificaciones de Mercado Pago, valida firma criptográfica,
   * concilia consultando directamente la API de Mercado Pago y garantiza idempotencia.
   */
  async handleWebhook(
    body: MercadoPagoWebhookBody,
    query: MercadoPagoWebhookQuery,
    headers: MercadoPagoWebhookHeaders,
  ) {
    const eventType = (
      query.type ||
      query.topic ||
      body?.type ||
      ''
    ).toLowerCase();
    const rawDataId = query['data.id'] ?? query.id ?? body?.data?.id ?? body?.id;
    const dataId = rawDataId !== undefined ? String(rawDataId).trim() : '';

    if (!dataId) {
      throw new BadRequestException(
        'Notificación de webhook sin identificador de recurso (data.id).',
      );
    }

    // Validar firma criptográfica antes de procesar cualquier dato
    this.verifyWebhookSignature(headers.xSignature, headers.xRequestId, dataId);

    // Solo conciliamos eventos de pago; otros tópicos se acusan de recibido sin error
    if (eventType && eventType !== 'payment') {
      return {
        received: true,
        ignored: true,
        reason: `Tipo de evento no procesable: ${eventType}`,
      };
    }

    // Conciliación en servidor directamente contra la API de Mercado Pago (RB-06)
    const payment = await this.mercadoPagoClient.getPaymentById(dataId);
    const mappedStatus = mapMercadoPagoStatus(payment.status);

    // Buscar la donación por external_reference (donationId) o por mpPaymentId
    const donation =
      payment.externalReference && UUID_REGEX.test(payment.externalReference)
        ? await this.prisma.donation.findUnique({
            where: { id: payment.externalReference },
          })
        : await this.prisma.donation.findUnique({
            where: { mpPaymentId: payment.id },
          });

    if (!donation) {
      this.logger.warn(
        `Webhook de Mercado Pago recibido para pago ${payment.id} sin donación asociada.`,
      );
      return {
        received: true,
        matched: false,
        paymentId: payment.id,
      };
    }

    // Idempotencia ante reintentos de notificación de Mercado Pago
    if (donation.mpPaymentId === payment.id && donation.status === mappedStatus) {
      return {
        received: true,
        idempotent: true,
        donationId: donation.id,
        status: donation.status,
      };
    }

    // No degradar una donación ya APROBADA a PENDIENTE por reintentos fuera de orden
    if (donation.status === 'APROBADA' && mappedStatus === 'PENDIENTE') {
      return {
        received: true,
        idempotent: true,
        donationId: donation.id,
        status: donation.status,
      };
    }

    const updated = await this.prisma.donation.update({
      where: { id: donation.id },
      data: {
        status: mappedStatus,
        mpPaymentId: payment.id,
        mpStatus: payment.status,
        mpStatusDetail: payment.statusDetail ?? null,
        confirmedAt:
          mappedStatus === 'APROBADA'
            ? donation.confirmedAt ?? new Date()
            : donation.confirmedAt,
      },
      select: {
        id: true,
        status: true,
        mpPaymentId: true,
        confirmedAt: true,
      },
    });

    return {
      received: true,
      idempotent: false,
      donationId: updated.id,
      status: updated.status,
      confirmedAt: updated.confirmedAt,
    };
  }

  async findMyDonations(user: AuthenticatedUser) {
    return this.prisma.donation.findMany({
      where: { donorId: user.userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        shelterId: true,
        amount: true,
        currency: true,
        message: true,
        status: true,
        confirmedAt: true,
        createdAt: true,
        shelter: {
          select: {
            id: true,
            name: true,
            city: true,
            state: true,
          },
        },
      },
    });
  }

  async findByShelter(shelterId: string, user: AuthenticatedUser) {
    if (!UUID_REGEX.test(shelterId)) {
      throw new BadRequestException('shelterId debe ser un UUID v4 válido.');
    }

    const shelter = await this.prisma.shelter.findUnique({
      where: { id: shelterId },
      select: { id: true, ownerId: true },
    });

    if (!shelter) {
      throw new NotFoundException('Refugio no encontrado.');
    }

    if (shelter.ownerId !== user.userId && user.role !== 'ADMINISTRADOR') {
      throw new ForbiddenException(
        'Solo el Responsable Principal del refugio o la Administración Central pueden consultar sus donaciones.',
      );
    }

    return this.prisma.donation.findMany({
      where: { shelterId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        amount: true,
        currency: true,
        message: true,
        status: true,
        mpStatus: true,
        confirmedAt: true,
        createdAt: true,
        donor: {
          select: {
            id: true,
            profile: {
              select: {
                firstName: true,
                lastName: true,
              },
            },
          },
        },
      },
    });
  }
}
