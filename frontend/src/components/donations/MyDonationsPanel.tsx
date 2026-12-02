import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Heart,
  Home,
  Loader2,
  Lock,
  MapPin,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { DonationStatus, MyDonation } from '../../types/donation';
import {
  fetchMyDonations,
  formatMxnAmount,
  parseDonationAmount,
} from '../../services/donationsService';

interface MyDonationsPanelProps {
  onBackToHome: () => void;
  onOpenNewDonation: () => void;
  onOpenAuthModal: () => void;
}

const DONATION_STATUS_META: Record<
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

export const MyDonationsPanel = ({
  onBackToHome,
  onOpenNewDonation,
  onOpenAuthModal,
}: MyDonationsPanelProps) => {
  const { hasRealSession, loading: authLoading } = useAuth();

  const [donations, setDonations] = useState<MyDonation[]>([]);
  const [statusFilter, setStatusFilter] = useState<'TODAS' | DonationStatus>('TODAS');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDonations = useCallback(async () => {
    if (!hasRealSession) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const items = await fetchMyDonations();
      setDonations(items);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo consultar tu historial de donaciones.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [hasRealSession]);

  useEffect(() => {
    if (authLoading) return;
    void loadDonations();
  }, [authLoading, loadDonations]);

  const approvedTotal = useMemo(
    () =>
      donations
        .filter((d) => d.status === 'APROBADA')
        .reduce((acc, d) => acc + parseDonationAmount(d.amount), 0),
    [donations]
  );

  const filteredDonations = useMemo(() => {
    if (statusFilter === 'TODAS') return donations;
    return donations.filter((d) => d.status === statusFilter);
  }, [donations, statusFilter]);

  return (
    <div className="min-h-screen bg-gray-50/50 py-8 sm:py-12">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Navegación y cabecera */}
        <div className="space-y-4">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-gray-600 hover:text-petlink-green-700 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver a la página principal</span>
          </button>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-petlink-green-50 text-petlink-green-700 border border-petlink-green-200 mb-2">
                <Heart className="w-3.5 h-3.5" />
                <span>Historial de Donaciones (RF-16, RF-17)</span>
              </div>
              <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">
                Mis donaciones
              </h1>
              <p className="text-sm text-gray-600 mt-1">
                Consulta el estado oficial confirmado por el servidor para cada apoyo económico enviado a refugios verificados.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {hasRealSession && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => void loadDonations()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                  <span>Actualizar estado</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenNewDonation}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>Nueva donación</span>
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div
            className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800 flex items-start justify-between gap-3"
            role="alert"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => void loadDonations()}
              className="text-xs font-bold underline text-rose-900 shrink-0"
            >
              Reintentar
            </button>
          </div>
        )}

        {authLoading ? (
          <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center text-sm text-gray-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-petlink-green-600" />
            <span>Verificando sesión...</span>
          </div>
        ) : !hasRealSession ? (
          <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h2 className="text-lg font-bold text-gray-900">
                Inicia sesión para ver tus donaciones
              </h2>
              <p className="text-sm text-gray-600">
                Tu historial de donaciones es privado y está asociado a tu cuenta autenticada de PETLINK.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="px-5 py-2.5 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold shadow-xs"
            >
              Iniciar sesión
            </button>
          </div>
        ) : isLoading ? (
          <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center text-sm text-gray-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-petlink-green-600" />
            <span>Consultando tus donaciones...</span>
          </div>
        ) : donations.length === 0 ? (
          <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-50 text-petlink-green-600 flex items-center justify-center mx-auto">
              <Heart className="w-7 h-7" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h2 className="text-lg font-bold text-gray-900">
                Aún no has realizado donaciones
              </h2>
              <p className="text-sm text-gray-600">
                Tu apoyo económico llega a refugios formalmente verificados para alimentación, vacunas y atención veterinaria.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenNewDonation}
              className="px-5 py-2.5 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold shadow-xs"
            >
              Realizar mi primera donación
            </button>
          </div>
        ) : (
          <>
            {/* Resumen real */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl border border-gray-200 p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                  Total acreditado (aprobadas)
                </p>
                <p className="text-2xl font-extrabold text-petlink-green-700 mt-1">
                  {formatMxnAmount(approvedTotal, 'MXN')}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-gray-200 p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                  Donaciones aprobadas
                </p>
                <p className="text-2xl font-extrabold text-gray-900 mt-1">
                  {donations.filter((d) => d.status === 'APROBADA').length}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-gray-200 p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                  Pendientes de confirmación
                </p>
                <p className="text-2xl font-extrabold text-amber-700 mt-1">
                  {donations.filter((d) => d.status === 'PENDIENTE').length}
                </p>
              </div>
            </div>

            {/* Filtros por estado */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  'TODAS',
                  'APROBADA',
                  'PENDIENTE',
                  'RECHAZADA',
                  'CANCELADA',
                  'REEMBOLSADA',
                ] as const
              ).map((status) => {
                const count =
                  status === 'TODAS'
                    ? donations.length
                    : donations.filter((d) => d.status === status).length;
                return (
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
                    {status === 'TODAS'
                      ? `Todas (${count})`
                      : `${DONATION_STATUS_META[status].label} (${count})`}
                  </button>
                );
              })}
            </div>

            {filteredDonations.length === 0 ? (
              <div className="bg-white rounded-3xl border border-gray-200 p-8 text-center text-sm text-gray-500">
                No tienes donaciones en el estado seleccionado.
              </div>
            ) : (
              <div className="space-y-3.5">
                {filteredDonations.map((donation) => {
                  const statusMeta = DONATION_STATUS_META[donation.status];
                  return (
                    <article
                      key={donation.id}
                      className="bg-white rounded-3xl border border-gray-200 p-5 shadow-xs space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xl font-extrabold text-gray-900">
                              {formatMxnAmount(donation.amount, donation.currency)}
                            </span>
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                              {donation.currency}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-600">
                            <span className="inline-flex items-center gap-1 font-semibold text-gray-800">
                              <Home className="w-3.5 h-3.5 text-petlink-green-600" />
                              {donation.shelter.name}
                            </span>
                            <span className="inline-flex items-center gap-1 text-gray-500">
                              <MapPin className="w-3.5 h-3.5 text-gray-400" />
                              {donation.shelter.city}, {donation.shelter.state}
                            </span>
                          </div>
                        </div>

                        <span
                          className={`text-[11px] font-extrabold px-3 py-1 rounded-full border uppercase tracking-wide ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>

                      {donation.message && (
                        <p className="text-xs text-gray-700 bg-gray-50 border border-gray-100 rounded-xl px-3.5 py-2.5">
                          «{donation.message}»
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500 pt-2 border-t border-gray-100">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-gray-400" />
                            Creada: {new Date(donation.createdAt).toLocaleString('es-MX')}
                          </span>
                          {donation.confirmedAt && (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Confirmada:{' '}
                              {new Date(donation.confirmedAt).toLocaleString('es-MX')}
                            </span>
                          )}
                          {donation.status === 'PENDIENTE' && !donation.confirmedAt && (
                            <span className="inline-flex items-center gap-1 text-amber-700">
                              <Clock className="w-3.5 h-3.5" />
                              En espera de confirmación de Mercado Pago
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-[10px] text-gray-400">
                          Ref. {donation.id}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
