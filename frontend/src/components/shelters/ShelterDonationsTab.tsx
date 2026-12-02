import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Heart,
  Loader2,
  RefreshCw,
  User as UserIcon,
} from 'lucide-react';
import type { DonationStatus, ShelterDonation } from '../../types/donation';
import {
  formatMxnAmount,
  parseDonationAmount,
} from '../../services/donationsService';

interface ShelterDonationsTabProps {
  shelterName: string;
  donations: ShelterDonation[];
  isLoading: boolean;
  error: string | null;
  onReload: () => Promise<void>;
}

const STATUS_BADGE: Record<
  DonationStatus,
  { label: string; className: string }
> = {
  PENDIENTE: {
    label: 'Pendiente',
    className: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  APROBADA: {
    label: 'Aprobada',
    className: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  RECHAZADA: {
    label: 'Rechazada',
    className: 'bg-rose-100 text-rose-800 border-rose-200',
  },
  CANCELADA: {
    label: 'Cancelada',
    className: 'bg-gray-100 text-gray-700 border-gray-200',
  },
  REEMBOLSADA: {
    label: 'Reembolsada',
    className: 'bg-purple-100 text-purple-800 border-purple-200',
  },
};

const ALL_STATUSES: readonly DonationStatus[] = [
  'APROBADA',
  'PENDIENTE',
  'RECHAZADA',
  'CANCELADA',
  'REEMBOLSADA',
];

export const ShelterDonationsTab = ({
  shelterName,
  donations,
  isLoading,
  error,
  onReload,
}: ShelterDonationsTabProps) => {
  const [statusFilter, setStatusFilter] = useState<'TODAS' | DonationStatus>('TODAS');

  const summary = useMemo(() => {
    const counts: Record<DonationStatus, number> = {
      PENDIENTE: 0,
      APROBADA: 0,
      RECHAZADA: 0,
      CANCELADA: 0,
      REEMBOLSADA: 0,
    };
    let approvedAmount = 0;

    for (const d of donations) {
      counts[d.status] = (counts[d.status] ?? 0) + 1;
      if (d.status === 'APROBADA') {
        approvedAmount += parseDonationAmount(d.amount);
      }
    }

    return { counts, approvedAmount };
  }, [donations]);

  const filteredDonations = useMemo(() => {
    if (statusFilter === 'TODAS') return donations;
    return donations.filter((d) => d.status === statusFilter);
  }, [donations, statusFilter]);

  const getDonorName = (donation: ShelterDonation): string => {
    const p = donation.donor?.profile;
    if (p && (p.firstName || p.lastName)) {
      return `${p.firstName} ${p.lastName}`.trim();
    }
    return 'Donante registrado';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-gray-900">
            Donaciones Recibidas (RF-16, RF-17)
          </h3>
          <p className="text-xs text-gray-500">
            Registro oficial de aportaciones recibidas por {shelterName} y conciliadas automáticamente mediante Mercado Pago.
          </p>
        </div>

        <button
          type="button"
          disabled={isLoading}
          onClick={() => void onReload()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Actualizar</span>
        </button>
      </div>

      {error && (
        <div
          className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start justify-between gap-3"
          role="alert"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void onReload()}
            className="font-bold underline text-rose-900 shrink-0"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* Resumen calculado exclusivamente sobre los datos reales */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl border border-gray-200 p-4 col-span-2 md:col-span-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
            Total recibido (aprobadas)
          </p>
          <p className="text-xl font-extrabold text-petlink-green-700 mt-1">
            {formatMxnAmount(summary.approvedAmount, 'MXN')}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-gray-200 p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
            Aprobadas
          </p>
          <p className="text-xl font-extrabold text-emerald-700 mt-1">
            {summary.counts.APROBADA}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-gray-200 p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
            Pendientes
          </p>
          <p className="text-xl font-extrabold text-amber-700 mt-1">
            {summary.counts.PENDIENTE}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-gray-200 p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
            Rechazadas / Cancel. / Reemb.
          </p>
          <p className="text-xl font-extrabold text-gray-700 mt-1">
            {summary.counts.RECHAZADA +
              summary.counts.CANCELADA +
              summary.counts.REEMBOLSADA}
          </p>
        </div>
      </div>

      {/* Filtros por estado */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setStatusFilter('TODAS')}
          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
            statusFilter === 'TODAS'
              ? 'bg-petlink-green-600 text-white border-petlink-green-600'
              : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
          }`}
        >
          Todas ({donations.length})
        </button>
        {ALL_STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setStatusFilter(status)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
              statusFilter === status
                ? 'bg-petlink-green-600 text-white border-petlink-green-600'
                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
            }`}
          >
            {STATUS_BADGE[status].label} ({summary.counts[status]})
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center text-sm text-gray-500 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-petlink-green-600" />
          <span>Cargando donaciones recibidas...</span>
        </div>
      ) : filteredDonations.length === 0 ? (
        <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center space-y-2">
          <Heart className="w-10 h-10 text-gray-300 mx-auto" />
          <h4 className="font-bold text-gray-800 text-base">
            No hay donaciones en este estado
          </h4>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            Cuando usuarios realicen aportaciones a {shelterName} desde el directorio público o las fichas de adopción, aparecerán registradas aquí.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredDonations.map((donation) => {
            const badge = STATUS_BADGE[donation.status];
            return (
              <article
                key={donation.id}
                className="bg-white rounded-2xl border border-gray-200/90 p-5 shadow-xs space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-lg font-extrabold text-gray-900">
                        {formatMxnAmount(donation.amount, donation.currency)}
                      </span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                        {donation.currency}
                      </span>
                      {donation.mpStatus && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200">
                          MP: {donation.mpStatus}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-600">
                      <span className="inline-flex items-center gap-1 font-semibold text-gray-800">
                        <UserIcon className="w-3.5 h-3.5 text-petlink-green-600" />
                        {getDonorName(donation)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-gray-500">
                        <Calendar className="w-3.5 h-3.5 text-gray-400" />
                        {new Date(donation.createdAt).toLocaleString('es-MX')}
                      </span>
                      {donation.confirmedAt && (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Confirmada:{' '}
                          {new Date(donation.confirmedAt).toLocaleString('es-MX')}
                        </span>
                      )}
                    </div>
                  </div>

                  <span
                    className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border uppercase ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                </div>

                {donation.message && (
                  <p className="text-xs text-gray-700 bg-gray-50 border border-gray-100 rounded-xl px-3.5 py-2">
                    «{donation.message}»
                  </p>
                )}

                <div className="text-[10px] font-mono text-gray-400">
                  Ref. {donation.id}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
