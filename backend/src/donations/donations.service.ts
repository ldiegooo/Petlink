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
import {
  lockDonationRow,
  runSerializableTransaction,
} from '../prisma/prisma-concurrency.util';
import type { AuthenticatedUser } from '../auth/jwt-auth.guard';
import type { DonationStatus } from '../generated/prisma/client';
import type { CreateDonationCheckoutDto } from './dto/create-donation-checkout.dto';
import { MercadoPagoClient } from './mercado-pago.client';
import { resolveMercadoPagoUrls } from '../config/http-security.util';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HEX_SHA256_REGEX = /^[0-9a-f]{64}$/i;
const WEBHOOK_TS_REGEX = /^\d{10,13}$/;
const WEBHOOK_MAX_AGE_SECONDS = 300; // 5 minutos ventana anti-replay
const WEBHOOK_MAX_FUTURE_SKEW_SECONDS = 60;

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

export interface WebhookHandleResult {
  received: boolean;
  ignored?: boolean;
  reason?: string;
  matched?: boolean;
  paymentId?: string;
  idempotent?: boolean;
  donationId?: string;
  status?: DonationStatus;
  confirmedAt?: Date | null;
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

    const isProd =
      this.configService.get<string>('NODE_ENV', 'development') ===
      'production';
    const rawFrontendUrl = this.configService.get<string>(
      'FRONTEND_URL',
      isProd ? '' : 'http://localhost:5173',
    );
    const rawBackendUrl = this.configService.get<string>('BACKEND_URL');
    const apiPrefix = this.configService.get<string>('API_PREFIX', 'api/v1');

    // Validar FRONTEND_URL y BACKEND_URL antes de crear el registro para nunca emitir notification_url indefinida o inválida
    const { frontendOrigin, notificationUrl } = resolveMercadoPagoUrls({
      rawFrontendUrl,
      rawBackendUrl,
      apiPrefix,
      isProd,
    });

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

    try {
      const preference = await this.mercadoPagoClient.createPreference({
        donationId: donation.id,
        shelterName: shelter.name,
        amount: roundedAmount,
        donorEmail: user.email,
        frontendUrl: frontendOrigin,
        notificationUrl,
      });

      const checkoutUrl = isProd
        ? preference.initPoint || preference.sandboxInitPoint
        : preference.sandboxInitPoint || preference.initPoint;

      if (!checkoutUrl) {
        throw new ServiceUnavailableException(
          'Mercado Pago no devolvió una URL de checkout válida.',
        );
      }

      await this.prisma.donation.update({
        where: { id: donation.id },
        data: {
          mpPreferenceId: preference.preferenceId,
        },
      });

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
    } catch (err) {
      // Evitar registros PENDIENTE huérfanos si falla la creación de la preferencia en Mercado Pago
      await this.prisma.donation
        .update({
          where: { id: donation.id },
          data: {
            status: 'CANCELADA',
            mpStatus: 'checkout_creation_failed',
          },
        })
        .catch(() => undefined);

      if (err instanceof ServiceUnavailableException) {
        throw err;
      }
      this.logger.error(
        `Error al generar preferencia de Mercado Pago para donación ${donation.id}`,
      );
      throw new ServiceUnavailableException(
        'No fue posible iniciar el proceso de donación con Mercado Pago en este momento.',
      );
    }
  }

  /**
   * Valida la firma criptográfica `x-signature` enviada por Mercado Pago
   * usando HMAC-SHA256, comparación en tiempo constante y ventana temporal anti-replay.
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
    if (!ts || !v1 || !WEBHOOK_TS_REGEX.test(ts) || !HEX_SHA256_REGEX.test(v1)) {
      throw new UnauthorizedException('Formato de cabecera x-signature inválido.');
    }

    // Ventana anti-replay sobre el timestamp firmado `ts` (soporta segundos o milisegundos)
    const numericTs = Number(ts);
    const tsSeconds = ts.length >= 13 ? Math.floor(numericTs / 1000) : numericTs;
    const nowSeconds = Math.floor(Date.now() / 1000);
    if (
      !Number.isFinite(tsSeconds) ||
      nowSeconds - tsSeconds > WEBHOOK_MAX_AGE_SECONDS ||
      tsSeconds - nowSeconds > WEBHOOK_MAX_FUTURE_SKEW_SECONDS
    ) {
      throw new UnauthorizedException(
        'La notificación de Mercado Pago expiró o presenta marca temporal inválida.',
      );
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
   * Recibe notificaciones de Mercado Pago, valida firma criptográfica y ventana anti-replay,
   * concilia consultando directamente la API de Mercado Pago, valida importe/moneda/asociación
   * dentro de una transacción Serializable con bloqueo de fila y garantiza idempotencia.
   */
  async handleWebhook(
    body: MercadoPagoWebhookBody,
    query: MercadoPagoWebhookQuery,
    headers: MercadoPagoWebhookHeaders,
  ): Promise<WebhookHandleResult> {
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

    // Validar firma criptográfica y ventana anti-replay antes de procesar cualquier dato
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
    let payment;
    try {
      payment = await this.mercadoPagoClient.getPaymentById(dataId);
    } catch (err) {
      if (err instanceof ServiceUnavailableException) throw err;
      this.logger.error(
        `Error al consultar el pago ${dataId} en la API de Mercado Pago`,
      );
      throw new ServiceUnavailableException(
        'No fue posible verificar la transacción con Mercado Pago en este momento.',
      );
    }

    const mappedStatus = mapMercadoPagoStatus(payment.status);

    return runSerializableTransaction(
      this.prisma,
      async (tx) => {
        const lookup =
          payment.externalReference && UUID_REGEX.test(payment.externalReference)
            ? await tx.donation.findUnique({
                where: { id: payment.externalReference },
                select: { id: true },
              })
            : await tx.donation.findUnique({
                where: { mpPaymentId: payment.id },
                select: { id: true },
              });

        if (!lookup) {
          this.logger.warn(
            `Webhook de Mercado Pago recibido para pago ${payment.id} sin donación asociada.`,
          );
          return {
            received: true,
            matched: false,
            paymentId: payment.id,
          };
        }

        // Bloqueo exclusivo de fila para serializar reintentos concurrentes
        await lockDonationRow(tx, lookup.id);

        const donation = await tx.donation.findUnique({
          where: { id: lookup.id },
        });

        if (!donation) {
          return {
            received: true,
            matched: false,
            paymentId: payment.id,
          };
        }

        // Validar asociación estricta entre pago y donación
        if (
          payment.externalReference &&
          UUID_REGEX.test(payment.externalReference) &&
          payment.externalReference !== donation.id
        ) {
          throw new ConflictException(
            'El external_reference del pago no coincide con la donación asociada.',
          );
        }

        if (
          donation.mpPaymentId &&
          donation.mpPaymentId !== payment.id &&
          (donation.status === 'APROBADA' || donation.status === 'REEMBOLSADA')
        ) {
          throw new ConflictException(
            'La donación ya está conciliada con otro identificador de pago de Mercado Pago.',
          );
        }

        // Validar importe y moneda cuando se aprueba o cuando la API informa dichos campos
        const expectedCents = Math.round(Number(donation.amount) * 100);
        if (mappedStatus === 'APROBADA') {
          if (
            typeof payment.transactionAmount !== 'number' ||
            !Number.isFinite(payment.transactionAmount)
          ) {
            throw new ConflictException(
              'Mercado Pago no informó un monto válido para confirmar la donación.',
            );
          }
        }

        if (
          typeof payment.transactionAmount === 'number' &&
          Number.isFinite(payment.transactionAmount)
        ) {
          const paidCents = Math.round(payment.transactionAmount * 100);
          if (paidCents !== expectedCents) {
            this.logger.warn(
              `Discrepancia de monto en donación ${donation.id}: esperado=${expectedCents}c, recibido=${paidCents}c`,
            );
            throw new ConflictException(
              'El monto reportado por Mercado Pago no coincide con la donación registrada.',
            );
          }
        }

        if (
          payment.currencyId &&
          payment.currencyId.trim().toUpperCase() !==
            donation.currency.trim().toUpperCase()
        ) {
          this.logger.warn(
            `Discrepancia de moneda en donación ${donation.id}: esperado=${donation.currency}, recibido=${payment.currencyId}`,
          );
          throw new ConflictException(
            'La moneda reportada por Mercado Pago no coincide con la donación registrada.',
          );
        }

        // Idempotencia ante reintentos duplicados de Mercado Pago
        if (
          donation.mpPaymentId === payment.id &&
          donation.status === mappedStatus
        ) {
          return {
            received: true,
            idempotent: true,
            donationId: donation.id,
            status: donation.status,
          };
        }

        // Proteger estados terminales/confirmados contra regresiones fuera de orden
        if (donation.status === 'REEMBOLSADA') {
          return {
            received: true,
            idempotent: true,
            donationId: donation.id,
            status: donation.status,
          };
        }

        if (donation.status === 'APROBADA' && mappedStatus !== 'REEMBOLSADA') {
          return {
            received: true,
            idempotent: true,
            donationId: donation.id,
            status: donation.status,
          };
        }

        const updated = await tx.donation.update({
          where: { id: donation.id },
          data: {
            status: mappedStatus,
            mpPaymentId: payment.id,
            mpStatus: payment.status,
            mpStatusDetail: payment.statusDetail ?? null,
            confirmedAt:
              mappedStatus === 'APROBADA'
                ? (donation.confirmedAt ?? new Date())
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
      },
      {
        logger: this.logger,
        operationErrorMessage:
          'No fue posible conciliar la notificación de Mercado Pago en este momento.',
      },
    );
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
