import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MercadoPagoConfig, Payment, Preference } from 'mercadopago';

export interface CreateMpPreferenceInput {
  donationId: string;
  shelterName: string;
  amount: number;
  donorEmail: string;
  frontendUrl: string;
  notificationUrl: string;
}

export interface MpPreferenceResult {
  preferenceId: string;
  initPoint?: string;
  sandboxInitPoint?: string;
}

export interface MpPaymentInfo {
  id: string;
  status: string;
  statusDetail?: string;
  externalReference?: string;
  transactionAmount?: number;
  currencyId?: string;
}

/**
 * Wrapper desacoplado sobre el SDK oficial `mercadopago`.
 * Facilita pruebas unitarias y evita exponer credenciales en logs.
 */
@Injectable()
export class MercadoPagoClient {
  constructor(private readonly configService: ConfigService) {}

  private buildConfig(): MercadoPagoConfig {
    const accessToken = this.configService
      .get<string>('MERCADO_PAGO_ACCESS_TOKEN')
      ?.trim();

    if (!accessToken) {
      throw new ServiceUnavailableException(
        'La pasarela de Mercado Pago no está configurada en este entorno.',
      );
    }

    return new MercadoPagoConfig({ accessToken });
  }

  async createPreference(
    input: CreateMpPreferenceInput,
  ): Promise<MpPreferenceResult> {
    const normalizedNotificationUrl = input.notificationUrl?.trim();
    if (!normalizedNotificationUrl) {
      throw new ServiceUnavailableException(
        'notification_url es obligatoria para crear una preferencia de Mercado Pago.',
      );
    }
    try {
      const parsedWebhook = new URL(normalizedNotificationUrl);
      if (
        parsedWebhook.protocol !== 'https:' &&
        parsedWebhook.protocol !== 'http:'
      ) {
        throw new Error('Esquema no permitido');
      }
    } catch {
      throw new ServiceUnavailableException(
        'notification_url tiene un formato inválido para Mercado Pago.',
      );
    }

    const client = this.buildConfig();
    const preference = new Preference(client);

    const normalizedFrontend = input.frontendUrl.replace(/\/+$/, '');
    const isHttpsFrontend = normalizedFrontend.startsWith('https://');

    const response = await preference.create({
      body: {
        external_reference: input.donationId,
        items: [
          {
            id: input.donationId,
            title: `Donación PETLINK — ${input.shelterName}`,
            quantity: 1,
            currency_id: 'MXN',
            unit_price: input.amount,
          },
        ],
        payer: {
          email: input.donorEmail,
        },
        back_urls: {
          success: `${normalizedFrontend}/adopciones?donation=success`,
          pending: `${normalizedFrontend}/adopciones?donation=pending`,
          failure: `${normalizedFrontend}/adopciones?donation=failure`,
        },
        ...(isHttpsFrontend ? { auto_return: 'approved' as const } : {}),
        notification_url: normalizedNotificationUrl,
      },
    });

    if (!response.id) {
      throw new ServiceUnavailableException(
        'Mercado Pago no devolvió un identificador de preferencia válido.',
      );
    }

    return {
      preferenceId: response.id,
      initPoint: response.init_point ?? undefined,
      sandboxInitPoint: response.sandbox_init_point ?? undefined,
    };
  }

  async getPaymentById(paymentId: string): Promise<MpPaymentInfo> {
    const client = this.buildConfig();
    const payment = new Payment(client);
    const result = await payment.get({ id: paymentId });

    return {
      id: String(result.id ?? paymentId),
      status: String(result.status ?? 'pending'),
      statusDetail: result.status_detail ?? undefined,
      externalReference: result.external_reference ?? undefined,
      transactionAmount:
        typeof result.transaction_amount === 'number'
          ? result.transaction_amount
          : undefined,
      currencyId:
        typeof result.currency_id === 'string'
          ? result.currency_id
          : undefined,
    };
  }
}
