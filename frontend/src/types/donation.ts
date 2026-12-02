/**
 * Tipos del módulo de Donaciones con Mercado Pago (S4-11 Parte 1: RF-16, RF-17, RNF-02, RB-01, RB-06).
 * Alineados estrictamente con `backend/prisma/schema.prisma`, `backend/src/donations/donations.service.ts`
 * y `backend/src/donations/dto/create-donation-checkout.dto.ts`.
 */

export type DonationStatus =
  | 'PENDIENTE'
  | 'APROBADA'
  | 'RECHAZADA'
  | 'CANCELADA'
  | 'REEMBOLSADA';

export type DonationReturnOutcome = 'success' | 'pending' | 'failure';

export interface CreateDonationCheckoutPayload {
  shelterId: string;
  amount: number;
  message?: string;
}

/**
 * Respuesta exacta de POST /api/v1/donations/checkout.
 */
export interface DonationCheckoutResponse {
  donationId: string;
  shelterId: string;
  shelterName: string;
  amount: number;
  currency: string;
  status: DonationStatus;
  preferenceId: string;
  checkoutUrl: string;
  initPoint: string;
  sandboxInitPoint: string;
}

/**
 * Elemento exacto devuelto por GET /api/v1/donations/my.
 * Nota: `amount` proviene de `Decimal(10, 2)` en Prisma y puede serializarse como string o number.
 */
export interface MyDonation {
  id: string;
  shelterId: string;
  amount: string | number;
  currency: string;
  message: string | null;
  status: DonationStatus;
  confirmedAt: string | null;
  createdAt: string;
  shelter: {
    id: string;
    name: string;
    city: string;
    state: string;
  };
}

/**
 * Elemento exacto devuelto por GET /api/v1/shelters/:id/donations.
 * Por privacidad, solo expone el nombre/apellido del perfil del donante (sin correo ni teléfono).
 */
export interface ShelterDonation {
  id: string;
  amount: string | number;
  currency: string;
  message: string | null;
  status: DonationStatus;
  mpStatus: string | null;
  confirmedAt: string | null;
  createdAt: string;
  donor: {
    id: string;
    profile: {
      firstName: string;
      lastName: string;
    } | null;
  };
}

/**
 * Referencia mínima de un refugio aprobado para abrir el modal de donación.
 */
export interface DonationShelterTarget {
  id: string;
  name: string;
  city?: string;
  state?: string;
}
