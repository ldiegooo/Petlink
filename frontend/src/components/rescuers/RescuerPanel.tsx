import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Building,
  CheckCircle2,
  Clock,
  FileText,
  HeartHandshake,
  MapPin,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { BrandLoader, BrandLogo } from '../common/BrandLogo';
import type { RescuerRequest, Shelter, ShelterAffiliation } from '../../types/shelter';
import { createRescuerRequest, fetchMyRescuerRequests } from '../../services/rescuersService';
import {
  fetchMyAffiliations,
  fetchPublicShelters,
  requestAffiliation,
  withdrawMyAffiliation,
} from '../../services/sheltersService';
import {
  RESCUERS_INE_BUCKET,
  removeOwnObjects,
  uploadToOwnFolder,
  validateDocument,
} from '../../services/photoUploadService';

interface RescuerPanelProps {
  onBackToHome: () => void;
}

const REQUEST_STATUS_STYLE: Record<string, string> = {
  PENDIENTE: 'bg-amber-100 text-amber-800 border-amber-200',
  APROBADA: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  RECHAZADA: 'bg-rose-100 text-rose-800 border-rose-200',
  SUSPENDIDA: 'bg-orange-100 text-orange-800 border-orange-200',
  REVOCADA: 'bg-gray-200 text-gray-800 border-gray-300',
  RETIRADA: 'bg-gray-100 text-gray-700 border-gray-200',
};

const StatusPill = ({ status }: { status: string }) => (
  <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border uppercase ${REQUEST_STATUS_STYLE[status] ?? ''}`}>
    {status}
  </span>
);

/**
 * Sección de rescatista (RF-25, RF-28).
 * - USUARIO: solicita el rol RESCATISTA (con INE privado) y consulta su estado.
 * - RESCATISTA: consulta y solicita afiliaciones a refugios aprobados.
 * El rol se toma del backend; el servidor valida cada operación.
 */
export const RescuerPanel = ({ onBackToHome }: RescuerPanelProps) => {
  const { profile, hasRealSession, loading: authLoading } = useAuth();
  const isRescuer = profile?.rol === 'RESCATISTA';

  const [requests, setRequests] = useState<RescuerRequest[]>([]);
  const [affiliations, setAffiliations] = useState<ShelterAffiliation[]>([]);
  const [shelters, setShelters] = useState<Shelter[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Formulario de solicitud de rol RESCATISTA
  const [phone, setPhone] = useState('');
  const [motivation, setMotivation] = useState('');
  const [experience, setExperience] = useState('');
  const [ineFile, setIneFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Modal de solicitud de afiliación a refugio (reemplaza window.prompt nativo)
  const [selectedShelter, setSelectedShelter] = useState<Shelter | null>(null);
  const [affiliationMessage, setAffiliationMessage] = useState('');
  const [affiliationError, setAffiliationError] = useState<string | null>(null);
  const [isSendingAffiliation, setIsSendingAffiliation] = useState(false);

  // Confirmación integrada para retirar afiliación (reemplaza window.confirm nativo)
  const [confirmWithdrawShelterId, setConfirmWithdrawShelterId] = useState<string | null>(null);
  const [isWithdrawingId, setIsWithdrawingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!hasRealSession) return;
    setError(null);
    try {
      setRequests(await fetchMyRescuerRequests());
      if (isRescuer) {
        const [mine, publicShelters] = await Promise.all([fetchMyAffiliations(), fetchPublicShelters()]);
        setAffiliations(mine);
        setShelters(publicShelters);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar tu información.');
    }
  }, [hasRealSession, isRescuer]);

  useEffect(() => {
    void load();
  }, [load]);

  const latest = requests[0];
  const canRequest =
    !isRescuer &&
    (!latest || latest.status === 'RECHAZADA') &&
    !requests.some((r) => r.status === 'REVOCADA' || r.status === 'SUSPENDIDA');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!ineFile) {
      setError('Adjunta tu INE (PDF o imagen).');
      return;
    }
    if (motivation.trim().length < 20) {
      setError('Cuéntanos tu motivo con al menos 20 caracteres.');
      return;
    }
    setSubmitting(true);
    let inePath: string | null = null;
    try {
      // INE al bucket PRIVADO rescuers-ine/<uid>/ (solo tú y ADMINISTRADOR pueden verlo)
      inePath = await uploadToOwnFolder(RESCUERS_INE_BUCKET, ineFile);
      await createRescuerRequest({
        phone: phone.trim(),
        inePath,
        motivation: motivation.trim(),
        experience: experience.trim() || undefined,
      });
      setNotice('Solicitud enviada. La Administración Central la revisará.');
      setPhone('');
      setMotivation('');
      setExperience('');
      setIneFile(null);
      await load();
    } catch (err) {
      if (inePath) await removeOwnObjects([inePath]);
      setError(err instanceof Error ? err.message : 'No se pudo enviar la solicitud.');
    } finally {
      setSubmitting(false);
    }
  };

  const openAffiliateModal = (shelter: Shelter) => {
    setError(null);
    setNotice(null);
    setAffiliationError(null);
    setAffiliationMessage('');
    setSelectedShelter(shelter);
  };

  const closeAffiliateModal = () => {
    if (isSendingAffiliation) return;
    setSelectedShelter(null);
    setAffiliationMessage('');
    setAffiliationError(null);
  };

  const handleAffiliateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedShelter) return;
    setError(null);
    setNotice(null);
    setAffiliationError(null);
    setIsSendingAffiliation(true);
    try {
      await requestAffiliation(selectedShelter.id, affiliationMessage.trim() || undefined);
      const shelterName = selectedShelter.name;
      setSelectedShelter(null);
      setAffiliationMessage('');
      setNotice(
        `Tu solicitud de afiliación fue enviada correctamente a "${shelterName}". El responsable del refugio la revisará.`
      );
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo enviar la solicitud de afiliación.';
      setAffiliationError(msg);
      setError(msg);
    } finally {
      setIsSendingAffiliation(false);
    }
  };

  const handleWithdraw = async (shelterId: string) => {
    setError(null);
    setNotice(null);
    setIsWithdrawingId(shelterId);
    try {
      await withdrawMyAffiliation(shelterId);
      setConfirmWithdrawShelterId(null);
      setNotice('Tu afiliación al refugio ha sido retirada correctamente.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo retirar la afiliación.');
    } finally {
      setIsWithdrawingId(null);
    }
  };

  const openAffiliationShelterIds = new Set(
    affiliations.filter((a) => a.status === 'PENDIENTE' || a.status === 'APROBADA').map((a) => a.shelterId)
  );

  return (
    <div className="min-h-screen bg-gray-50/50 py-8 sm:py-12">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <button
          type="button"
          onClick={onBackToHome}
          className="inline-flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-petlink-green-700"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver a la página principal</span>
        </button>

        <div className="bg-white border border-gray-200/80 rounded-2xl px-5 py-4 shadow-xs flex flex-wrap items-center gap-4">
          <BrandLogo variant="default" alt="PETLINK" className="h-12 sm:h-14 w-auto" />
          <div className="border-l border-gray-200 pl-4 min-w-0 flex-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-petlink-green-700 mb-0.5">
              <HeartHandshake className="w-3.5 h-3.5 text-petlink-green-600 shrink-0" />
              <span>Red Comunitaria de Rescate</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
              {isRescuer ? 'Panel de rescatista' : 'Quiero ser rescatista'}
            </h1>
            <p className="text-sm text-gray-600 mt-0.5">
              {isRescuer
                ? 'Consulta tus afiliaciones a refugios y el estado de tus solicitudes.'
                : 'Los rescatistas verificados pueden afiliarse a refugios y registrar intervenciones de rescate.'}
            </p>
          </div>
        </div>

        {notice && (
          <div
            className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs sm:text-sm text-emerald-900 flex items-start justify-between gap-3 shadow-xs animate-in fade-in"
            role="status"
          >
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-emerald-950">Operación completada</p>
                <p className="text-emerald-800 mt-0.5 leading-relaxed">{notice}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-emerald-600 hover:text-emerald-800 p-1 rounded-lg transition-colors shrink-0"
              aria-label="Cerrar notificación"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {error && (
          <div
            className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs sm:text-sm text-rose-900 flex items-start justify-between gap-3 shadow-xs animate-in fade-in"
            role="alert"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-rose-950">No se pudo completar la solicitud</p>
                <p className="text-rose-800 mt-0.5 leading-relaxed">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-rose-600 hover:text-rose-800 p-1 rounded-lg transition-colors shrink-0"
              aria-label="Cerrar alerta"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {authLoading && (
          <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center">
            <BrandLoader size="sm" label="Verificando sesión..." />
          </div>
        )}

        {!authLoading && !hasRealSession && (
          <div className="bg-white rounded-2xl border border-gray-200 p-6 text-sm text-gray-700">
            Inicia sesión para solicitar el rol de rescatista o consultar tus afiliaciones.
          </div>
        )}

        {hasRealSession && (
          <>
            {/* Estado de solicitudes */}
            <section className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3">
              <h2 className="font-bold text-gray-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-gray-500" /> Mis solicitudes de rescatista
              </h2>
              {requests.length === 0 ? (
                <p className="text-sm text-gray-500">Aún no has enviado ninguna solicitud.</p>
              ) : (
                <ul className="divide-y divide-gray-100">
                  {requests.map((r) => (
                    <li key={r.id} className="py-2.5 text-sm flex flex-col gap-1">
                      <div className="flex items-center gap-2">
                        <StatusPill status={r.status} />
                        <span className="text-gray-500 text-xs">
                          Enviada el {new Date(r.createdAt).toLocaleDateString('es-MX')}
                        </span>
                      </div>
                      {r.reviews?.[0]?.reason && (
                        <p className="text-xs text-gray-600">Motivo de la revisión: {r.reviews[0].reason}</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {requests.some((r) => r.status === 'SUSPENDIDA') && (
                <p className="text-xs text-orange-700 flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5" /> Tu rol de rescatista está suspendido temporalmente.
                </p>
              )}
            </section>

            {/* Formulario de solicitud (solo USUARIO sin solicitud vigente) */}
            {canRequest && (
              <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
                <h2 className="font-bold text-gray-900 flex items-center gap-2">
                  <BadgeCheck className="w-4 h-4 text-petlink-green-600" /> Solicitar el rol de rescatista
                </h2>
                <label className="block text-sm">
                  <span className="font-semibold text-gray-800">Teléfono de contacto *</span>
                  <input
                    required
                    maxLength={20}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="443-123-4567"
                    className="mt-1 w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-semibold text-gray-800">¿Por qué quieres ser rescatista? * (mín. 20 caracteres)</span>
                  <textarea
                    required
                    minLength={20}
                    maxLength={2000}
                    rows={3}
                    value={motivation}
                    onChange={(e) => setMotivation(e.target.value)}
                    className="mt-1 w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-semibold text-gray-800">Experiencia previa (opcional)</span>
                  <textarea
                    maxLength={2000}
                    rows={2}
                    value={experience}
                    onChange={(e) => setExperience(e.target.value)}
                    className="mt-1 w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-semibold text-gray-800 flex items-center gap-1">
                    <FileText className="w-4 h-4" /> INE (PDF o imagen, máx. 10 MB) *
                  </span>
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      const invalid = file ? validateDocument(file) : null;
                      setError(invalid);
                      setIneFile(invalid ? null : file);
                    }}
                    className="mt-1 block text-sm"
                  />
                  <span className="text-xs text-gray-500">
                    Se guarda en un almacenamiento privado: solo tú y la Administración Central pueden verlo.
                  </span>
                </label>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-sm font-bold rounded-xl disabled:opacity-60"
                >
                  {submitting ? 'Enviando…' : 'Enviar solicitud'}
                </button>
              </form>
            )}

            {/* Sección exclusiva de RESCATISTA */}
            {isRescuer && (
              <>
                <section className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3">
                  <h2 className="font-bold text-gray-900 flex items-center gap-2">
                    <Building className="w-4 h-4 text-petlink-green-600" /> Mis afiliaciones
                  </h2>
                  {affiliations.length === 0 ? (
                    <p className="text-sm text-gray-500">No tienes afiliaciones todavía.</p>
                  ) : (
                    <ul className="divide-y divide-gray-100">
                      {affiliations.map((a) => (
                        <li key={a.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                          <div>
                            <p className="font-semibold text-gray-900">{a.shelter?.name ?? 'Refugio'}</p>
                            <p className="text-xs text-gray-500">
                              {a.shelter ? `${a.shelter.city}, ${a.shelter.state}` : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <StatusPill status={a.status} />
                            {(a.status === 'PENDIENTE' || a.status === 'APROBADA') && (
                              confirmWithdrawShelterId === a.shelterId ? (
                                <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-xl">
                                  <span className="text-[11px] font-semibold text-rose-800">¿Retirar?</span>
                                  <button
                                    type="button"
                                    disabled={isWithdrawingId === a.shelterId}
                                    onClick={() => void handleWithdraw(a.shelterId)}
                                    className="text-[11px] font-bold text-white bg-rose-600 hover:bg-rose-700 px-2 py-0.5 rounded-lg disabled:opacity-60"
                                  >
                                    {isWithdrawingId === a.shelterId ? 'Retirando…' : 'Confirmar'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isWithdrawingId === a.shelterId}
                                    onClick={() => setConfirmWithdrawShelterId(null)}
                                    className="text-[11px] font-semibold text-gray-600 hover:text-gray-900 px-1.5 py-0.5"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmWithdrawShelterId(a.shelterId)}
                                  className="text-xs font-semibold text-rose-700 hover:underline"
                                >
                                  Retirar
                                </button>
                              )
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3">
                  <h2 className="font-bold text-gray-900">Refugios verificados</h2>
                  {shelters.length === 0 ? (
                    <p className="text-sm text-gray-500">Todavía no hay refugios aprobados.</p>
                  ) : (
                    <ul className="divide-y divide-gray-100">
                      {shelters.map((s) => (
                        <li key={s.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                          <div>
                            <p className="font-semibold text-gray-900">{s.name}</p>
                            <p className="text-xs text-gray-500">
                              {s.city}, {s.state}
                            </p>
                          </div>
                          {openAffiliationShelterIds.has(s.id) ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Solicitud enviada</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openAffiliateModal(s)}
                              className="px-3.5 py-1.5 text-xs font-bold rounded-xl bg-petlink-green-600 text-white hover:bg-petlink-green-700 transition-colors shadow-xs"
                            >
                              Solicitar afiliación
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </>
            )}
          </>
        )}
      </div>

      {/* Modal integrado PETLINK para Solicitud de Afiliación a Refugio (RF-28) */}
      {selectedShelter && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto overscroll-contain animate-in fade-in"
          onClick={closeAffiliateModal}
        >
          <div
            className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl relative my-auto border border-gray-100"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeAffiliateModal}
              disabled={isSendingAffiliation}
              className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center transition-colors"
              aria-label="Cerrar modal"
            >
              <X className="w-4 h-4" />
            </button>

            <form onSubmit={handleAffiliateSubmit} className="p-6 sm:p-7 space-y-5">
              <div className="pr-10 flex items-start gap-3.5">
                <BrandLogo variant="icon" decorative className="h-10 w-auto mt-0.5" />
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-petlink-green-50 text-petlink-green-700 border border-petlink-green-200 mb-2">
                    <HeartHandshake className="w-3.5 h-3.5" />
                    <span>Afiliación a Refugio Verificado</span>
                  </div>
                  <h3 className="text-2xl font-bold text-gray-900">
                    Solicitar afiliación
                  </h3>
                  <p className="text-xs text-gray-500 mt-1">
                    Enviarás tu solicitud como rescatista verificado para colaborar con este refugio.
                  </p>
                </div>
              </div>

              <div className="p-3.5 bg-emerald-50/60 border border-emerald-100 rounded-2xl flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-white text-petlink-green-700 flex items-center justify-center border border-emerald-200 shrink-0 shadow-xs">
                  <Building className="w-5 h-5" />
                </div>
                <div className="text-xs space-y-0.5">
                  <p className="font-bold text-gray-900 text-sm">{selectedShelter.name}</p>
                  <p className="text-gray-600 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-petlink-green-600 shrink-0" />
                    <span>{selectedShelter.city}, {selectedShelter.state}</span>
                  </p>
                </div>
              </div>

              {affiliationError && (
                <div
                  className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-800 flex items-start gap-2.5"
                  role="alert"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-rose-900">Error al enviar la solicitud</p>
                    <p className="mt-0.5 leading-relaxed">{affiliationError}</p>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-gray-900">
                  Mensaje para el refugio (opcional)
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={affiliationMessage}
                  onChange={(e) => setAffiliationMessage(e.target.value)}
                  placeholder="Cuéntale al responsable del refugio tu disponibilidad, zona de apoyo o cómo deseas colaborar..."
                  className="w-full text-xs p-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none resize-none"
                />
                <p className="text-[11px] text-gray-400">
                  El responsable principal del refugio recibirá tu solicitud y podrá aprobarla desde su bandeja.
                </p>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={closeAffiliateModal}
                  disabled={isSendingAffiliation}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSendingAffiliation}
                  className="px-5 py-2.5 bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold rounded-xl transition-colors shadow-sm disabled:opacity-60 flex items-center gap-2"
                >
                  {isSendingAffiliation ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Enviando solicitud...</span>
                    </>
                  ) : (
                    <span>Enviar solicitud de afiliación</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
