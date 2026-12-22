import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Heart,
  Home,
  Loader2,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { DonationShelterTarget } from '../../types/donation';
import type { Shelter } from '../../types/shelter';
import { fetchPublicShelters } from '../../services/sheltersService';
import {
  DONATION_LIMITS,
  DONATION_SUGGESTED_AMOUNTS,
  DonationApiError,
  createDonationCheckout,
  formatMxnAmount,
  isValidUuidV4,
  resolveSafeCheckoutUrl,
  validateDonationCheckoutPayload,
} from '../../services/donationsService';

interface DonationModalProps {
  isOpen: boolean;
  initialShelter?: DonationShelterTarget | null;
  onClose: () => void;
  onRequireAuth: () => void;
}

export const DonationModal = ({
  isOpen,
  initialShelter,
  onClose,
  onRequireAuth,
}: DonationModalProps) => {
  const { hasRealSession, loading: authLoading } = useAuth();

  const [publicShelters, setPublicShelters] = useState<Shelter[]>([]);
  const [isLoadingShelters, setIsLoadingShelters] = useState(false);
  const [sheltersError, setSheltersError] = useState<string | null>(null);

  const [selectedShelterId, setSelectedShelterId] = useState('');
  const [amountInput, setAmountInput] = useState<string>('100');
  const [message, setMessage] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadShelters = useCallback(async () => {
    setIsLoadingShelters(true);
    setSheltersError(null);
    try {
      const items = await fetchPublicShelters();
      setPublicShelters(items);
      if (items.length > 0) {
        setSelectedShelterId((prev) => prev || items[0].id);
      }
    } catch (err) {
      setSheltersError(
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar los refugios verificados.'
      );
    } finally {
      setIsLoadingShelters(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMessage(null);
    setIsSubmitting(false);
    setAmountInput('100');
    setMessage('');

    if (initialShelter && isValidUuidV4(initialShelter.id)) {
      setSelectedShelterId(initialShelter.id);
    } else {
      setSelectedShelterId('');
      void loadShelters();
    }
  }, [isOpen, initialShelter, loadShelters]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const hasFixedShelter = Boolean(initialShelter && isValidUuidV4(initialShelter.id));
  const activeShelterName = hasFixedShelter
    ? initialShelter!.name
    : publicShelters.find((s) => s.id === selectedShelterId)?.name || '';
  const parsedAmount = Number(amountInput);
  const trimmedMessageLen = message.trim().length;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorMessage(null);

    if (!hasRealSession) {
      onClose();
      onRequireAuth();
      return;
    }

    try {
      const validated = validateDonationCheckoutPayload({
        shelterId: selectedShelterId,
        amount: Number(amountInput),
        message: message.trim() || undefined,
      });

      setIsSubmitting(true);
      const checkout = await createDonationCheckout(validated);
      const safeUrl = resolveSafeCheckoutUrl(checkout);
      window.location.assign(safeUrl);
    } catch (err) {
      if (err instanceof DonationApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'No se pudo iniciar la donación con Mercado Pago.'
        );
      }
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto overscroll-contain animate-in fade-in"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl relative my-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="donation-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onClose}
          className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center transition-colors disabled:opacity-40"
          aria-label="Cerrar ventana de donación"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Encabezado */}
        <div className="px-6 sm:px-7 pt-6 pb-4 border-b border-gray-100 bg-emerald-50/50">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Donación Segura vía Mercado Pago</span>
          </div>
          <h2
            id="donation-modal-title"
            className="text-xl sm:text-2xl font-extrabold text-gray-900 pr-10"
          >
            Apoyar a un refugio verificado
          </h2>
          <p className="text-xs text-gray-600 mt-1">
            Solo los refugios formalmente <strong>APROBADOS</strong> por la Administración Central pueden recibir donaciones.
          </p>
        </div>

        <div className="p-6 sm:p-7 overflow-y-auto flex-1">
          {authLoading ? (
            <div className="py-10 text-center text-sm text-gray-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-petlink-green-600" />
              <span>Verificando sesión...</span>
            </div>
          ) : !hasRealSession ? (
            <div className="py-5 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center mx-auto">
                <Lock className="w-7 h-7" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <h3 className="text-lg font-bold text-gray-900">
                  Inicia sesión para donar
                </h3>
                <p className="text-sm text-gray-600">
                  Para registrar tu donación en el historial y recibir confirmación verificada, necesitas una cuenta autenticada en PETLINK.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequireAuth();
                  }}
                  className="px-5 py-2.5 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold shadow-sm"
                >
                  Iniciar sesión o registrarme
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              {errorMessage && (
                <div
                  className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2"
                  role="alert"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Refugio destino */}
              {hasFixedShelter && initialShelter ? (
                <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white text-petlink-green-700 border border-emerald-200 flex items-center justify-center shrink-0">
                    <Home className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                      Refugio beneficiado
                    </p>
                    <p className="text-sm font-extrabold text-gray-900 truncate">
                      {initialShelter.name}
                    </p>
                    {(initialShelter.city || initialShelter.state) && (
                      <p className="text-xs text-gray-600 truncate">
                        {[initialShelter.city, initialShelter.state]
                          .filter(Boolean)
                          .join(', ')}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label
                    htmlFor="donation-shelter-select"
                    className="block text-xs font-bold text-gray-800"
                  >
                    Selecciona un refugio verificado *
                  </label>

                  {isLoadingShelters ? (
                    <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs text-gray-500 flex items-center gap-2">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-petlink-green-600" />
                      <span>Cargando refugios aprobados...</span>
                    </div>
                  ) : sheltersError ? (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-1.5">
                      <p>{sheltersError}</p>
                      <button
                        type="button"
                        onClick={() => void loadShelters()}
                        className="font-bold underline text-rose-900"
                      >
                        Reintentar carga de refugios
                      </button>
                    </div>
                  ) : publicShelters.length === 0 ? (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                      No hay refugios verificados disponibles en este momento.
                    </div>
                  ) : (
                    <select
                      id="donation-shelter-select"
                      value={selectedShelterId}
                      disabled={isSubmitting}
                      onChange={(e) => setSelectedShelterId(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-gray-50 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
                    >
                      {publicShelters.map((shelter) => (
                        <option key={shelter.id} value={shelter.id}>
                          {shelter.name} — {shelter.city}, {shelter.state}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {/* Monto rápido y monto libre */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="donation-amount-input"
                    className="text-xs font-bold text-gray-800"
                  >
                    Monto de tu donación (MXN) *
                  </label>
                  <span className="text-[11px] text-gray-500">
                    $20 – $100,000 MXN
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {DONATION_SUGGESTED_AMOUNTS.map((preset) => {
                    const isSelected = Number(amountInput) === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => {
                          setAmountInput(String(preset));
                          setErrorMessage(null);
                        }}
                        className={`py-2 px-2 rounded-xl border text-xs font-bold transition-all ${
                          isSelected
                            ? 'bg-petlink-green-600 text-white border-petlink-green-600 shadow-sm'
                            : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                        }`}
                      >
                        ${preset}
                      </button>
                    );
                  })}
                </div>

                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-gray-500">
                    $
                  </span>
                  <input
                    id="donation-amount-input"
                    type="number"
                    inputMode="decimal"
                    min={DONATION_LIMITS.minAmountMxn}
                    max={DONATION_LIMITS.maxAmountMxn}
                    step="0.01"
                    required
                    disabled={isSubmitting}
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    placeholder="Ej. 150.00"
                    className="w-full pl-8 pr-16 py-2.5 text-sm font-semibold border border-gray-200 rounded-xl bg-gray-50 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400">
                    MXN
                  </span>
                </div>
              </div>

              {/* Mensaje opcional */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="donation-message-input"
                    className="text-xs font-bold text-gray-800"
                  >
                    Mensaje de apoyo para el refugio (opcional)
                  </label>
                  <span className="text-[11px] text-gray-500">
                    {trimmedMessageLen}/{DONATION_LIMITS.maxMessageLength}
                  </span>
                </div>
                <textarea
                  id="donation-message-input"
                  rows={2}
                  maxLength={DONATION_LIMITS.maxMessageLength}
                  disabled={isSubmitting}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Ej. ¡Gracias por su gran labor cuidando a los perritos!"
                  className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-gray-50 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none resize-none"
                />
              </div>

              {/* Aviso transparente de procesamiento externo */}
              <div className="p-3.5 rounded-2xl bg-sky-50/70 border border-sky-200 text-xs text-sky-950 space-y-1 leading-relaxed">
                <p className="font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-sky-700 shrink-0" />
                  <span>Procesamiento externo y confirmación automática</span>
                </p>
                <p>
                  Serás redirigido a la pasarela oficial de <strong>Mercado Pago</strong>. PETLINK nunca solicita ni almacena datos bancarios o de tarjeta. El estado final de tu donación se confirma automáticamente mediante verificación del servidor al completarse el pago.
                </p>
              </div>

              {/* Botones */}
              <div className="pt-2 flex flex-col-reverse sm:flex-row items-center justify-end gap-3 border-t border-gray-100">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={onClose}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={
                    isSubmitting ||
                    (!hasFixedShelter && (isLoadingShelters || publicShelters.length === 0))
                  }
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white font-bold text-xs shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Conectando con Mercado Pago...</span>
                    </>
                  ) : (
                    <>
                      <Heart className="w-4 h-4 fill-white text-white" />
                      <span className="truncate max-w-[260px] sm:max-w-[320px]">
                        {Number.isFinite(parsedAmount) && parsedAmount >= DONATION_LIMITS.minAmountMxn
                          ? activeShelterName
                            ? `Donar ${formatMxnAmount(parsedAmount)} a ${activeShelterName}`
                            : `Donar ${formatMxnAmount(parsedAmount)}`
                          : 'Continuar a Mercado Pago'}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
