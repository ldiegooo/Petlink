import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Home,
  Loader2,
  Lock,
  MapPin,
  PawPrint,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type {
  AdoptionApplicationStatus,
  MyAdoptionApplication,
} from '../../types/adoption';
import {
  ADOPTION_APPLICATION_LIMITS,
  ALLOWED_APPLICATION_TRANSITIONS,
  fetchMyAdoptionApplications,
  reviewAdoptionApplication,
} from '../../services/adoptionsService';
import { AdoptionFollowUpsModal } from './AdoptionFollowUpsModal';

interface MyAdoptionApplicationsPanelProps {
  onBackToHome: () => void;
  onExploreAdoptions: () => void;
  onOpenAuthModal: () => void;
}

const APPLICATION_STATUS_META: Record<
  AdoptionApplicationStatus,
  { label: string; className: string }
> = {
  PENDIENTE: {
    label: 'Pendiente',
    className: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  EN_REVISION: {
    label: 'En revisión',
    className: 'bg-sky-100 text-sky-800 border-sky-200',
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
};

export const MyAdoptionApplicationsPanel = ({
  onBackToHome,
  onExploreAdoptions,
  onOpenAuthModal,
}: MyAdoptionApplicationsPanelProps) => {
  const { hasRealSession, loading: authLoading, profile } = useAuth();

  const [applications, setApplications] = useState<MyAdoptionApplication[]>([]);
  const [statusFilter, setStatusFilter] = useState<'TODAS' | AdoptionApplicationStatus>('TODAS');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Confirmación controlada de cancelación (sin window.confirm)
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  // Modal de seguimiento postadopción (RF-12)
  const [followUpTarget, setFollowUpTarget] = useState<MyAdoptionApplication | null>(null);

  const loadApplications = useCallback(async () => {
    if (!hasRealSession) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const items = await fetchMyAdoptionApplications();
      setApplications(items);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron consultar tus solicitudes de adopción.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [hasRealSession]);

  useEffect(() => {
    if (authLoading) return;
    void loadApplications();
  }, [authLoading, loadApplications]);

  const filteredApplications = useMemo(() => {
    if (statusFilter === 'TODAS') return applications;
    return applications.filter((a) => a.status === statusFilter);
  }, [applications, statusFilter]);

  const handleConfirmCancel = async (application: MyAdoptionApplication) => {
    if (cancellingId) return;
    setCancellingId(application.id);
    setError(null);
    setNotice(null);
    try {
      await reviewAdoptionApplication(application.id, {
        status: 'CANCELADA',
        reviewerNotes: cancelReason.trim() || undefined,
      });
      setConfirmCancelId(null);
      setCancelReason('');
      setNotice(
        `Tu solicitud de adopción para "${application.pet.name}" fue cancelada.`
      );
      await loadApplications();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo cancelar la solicitud de adopción.'
      );
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50/50 py-8 sm:py-12">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Navegación y encabezado */}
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
                <ClipboardList className="w-3.5 h-3.5" />
                <span>Seguimiento de Adopción Responsable (RF-08, RF-09, RF-12)</span>
              </div>
              <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">
                Mis solicitudes de adopción
              </h1>
              <p className="text-sm text-gray-600 mt-1">
                Consulta el estado de tus postulaciones, revisa comentarios del refugio y da seguimiento postadopción cuando tu solicitud sea aprobada.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {hasRealSession && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => void loadApplications()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                  <span>Actualizar</span>
                </button>
              )}
              <button
                type="button"
                onClick={onExploreAdoptions}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold shadow-xs"
              >
                <PawPrint className="w-3.5 h-3.5" />
                <span>Explorar catálogo</span>
              </button>
            </div>
          </div>
        </div>

        {notice && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-800 flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{notice}</span>
            </span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-emerald-700 font-bold px-1"
              aria-label="Cerrar aviso"
            >
              ✕
            </button>
          </div>
        )}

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
              onClick={() => void loadApplications()}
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
                Inicia sesión para consultar tus solicitudes
              </h2>
              <p className="text-sm text-gray-600">
                Tus solicitudes de adopción y su seguimiento son privados y requieren una sesión autenticada en PETLINK.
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
            <span>Cargando tus solicitudes de adopción...</span>
          </div>
        ) : applications.length === 0 ? (
          <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center mx-auto">
              <PawPrint className="w-7 h-7" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h2 className="text-lg font-bold text-gray-900">
                Todavía no has enviado solicitudes de adopción
              </h2>
              <p className="text-sm text-gray-600">
                Explora el catálogo de mascotas publicadas por refugios verificados y envía tu solicitud cuando encuentres a tu nuevo compañero.
              </p>
            </div>
            <button
              type="button"
              onClick={onExploreAdoptions}
              className="px-5 py-2.5 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold shadow-xs"
            >
              Ver mascotas en adopción
            </button>
          </div>
        ) : (
          <>
            {/* Filtros por estado */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  'TODAS',
                  'PENDIENTE',
                  'EN_REVISION',
                  'APROBADA',
                  'RECHAZADA',
                  'CANCELADA',
                ] as const
              ).map((status) => {
                const count =
                  status === 'TODAS'
                    ? applications.length
                    : applications.filter((a) => a.status === status).length;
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
                      : `${APPLICATION_STATUS_META[status].label} (${count})`}
                  </button>
                );
              })}
            </div>

            {filteredApplications.length === 0 ? (
              <div className="bg-white rounded-3xl border border-gray-200 p-8 text-center text-sm text-gray-500">
                No tienes solicitudes en el estado seleccionado.
              </div>
            ) : (
              <div className="space-y-4">
                {filteredApplications.map((app) => {
                  const statusMeta = APPLICATION_STATUS_META[app.status];
                  const canCancel = ALLOWED_APPLICATION_TRANSITIONS[
                    app.status
                  ].includes('CANCELADA');
                  const isExpanded = expandedId === app.id;
                  const isConfirmingCancel = confirmCancelId === app.id;

                  return (
                    <article
                      key={app.id}
                      className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 shadow-xs space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-lg font-extrabold text-gray-900">
                              {app.pet.name}
                            </h2>
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                              {app.pet.species} · {app.pet.breed}
                            </span>
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-petlink-green-50 text-petlink-green-800 border border-petlink-green-200">
                              Mascota: {app.pet.status}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-600">
                            <span className="inline-flex items-center gap-1 font-medium">
                              <Home className="w-3.5 h-3.5 text-petlink-green-600" />
                              {app.pet.shelter.name}
                            </span>
                            <span className="inline-flex items-center gap-1 text-gray-500">
                              <MapPin className="w-3.5 h-3.5 text-gray-400" />
                              {app.pet.shelter.city}, {app.pet.shelter.state}
                            </span>
                            <span className="inline-flex items-center gap-1 text-gray-500">
                              <Calendar className="w-3.5 h-3.5 text-gray-400" />
                              Enviada el {new Date(app.createdAt).toLocaleDateString('es-MX')}
                            </span>
                            {app.reviewedAt && (
                              <span className="inline-flex items-center gap-1 text-gray-500">
                                <Clock className="w-3.5 h-3.5 text-gray-400" />
                                Actualizada el{' '}
                                {new Date(app.reviewedAt).toLocaleDateString('es-MX')}
                              </span>
                            )}
                          </div>
                        </div>

                        <span
                          className={`text-[11px] font-extrabold px-3 py-1 rounded-full border uppercase tracking-wide ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>

                      {/* Notas de revisión del refugio */}
                      {app.reviewerNotes && (
                        <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200/80 text-xs text-gray-800 space-y-1">
                          <p className="font-bold text-gray-900">
                            Observaciones de revisión:
                          </p>
                          <p className="whitespace-pre-line leading-relaxed">
                            {app.reviewerNotes}
                          </p>
                        </div>
                      )}

                      {/* Detalle desplegable del cuestionario enviado */}
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedId(isExpanded ? null : app.id)
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-petlink-green-700 hover:underline"
                        >
                          {isExpanded ? (
                            <>
                              <ChevronUp className="w-3.5 h-3.5" />
                              <span>Ocultar mi cuestionario enviado</span>
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-3.5 h-3.5" />
                              <span>Ver mi cuestionario enviado</span>
                            </>
                          )}
                        </button>

                        {isExpanded && (
                          <div className="mt-3 p-4 rounded-2xl bg-gray-50/80 border border-gray-100 space-y-2.5 text-xs text-gray-700">
                            <p>
                              <strong className="text-gray-900">Vivienda:</strong>{' '}
                              {app.housingType} ·{' '}
                              <strong className="text-gray-900">Patio:</strong>{' '}
                              {app.hasYard ? 'Sí' : 'No'}
                            </p>
                            <p className="whitespace-pre-line">
                              <strong className="text-gray-900">
                                Condiciones del hogar:
                              </strong>{' '}
                              {app.householdConditions}
                            </p>
                            <p className="whitespace-pre-line">
                              <strong className="text-gray-900">
                                Experiencia previa:
                              </strong>{' '}
                              {app.petExperience}
                            </p>
                            <p className="whitespace-pre-line">
                              <strong className="text-gray-900">
                                Compromiso de tenencia responsable:
                              </strong>{' '}
                              {app.commitmentStatement}
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Confirmación controlada de cancelación */}
                      {isConfirmingCancel && (
                        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-3">
                          <p className="text-xs font-bold text-rose-900">
                            ¿Confirmas cancelar tu solicitud para adoptar a «{app.pet.name}»?
                          </p>
                          <p className="text-[11px] text-rose-800">
                            Esta acción cambiará el estado a CANCELADA de forma definitiva. Si cambias de opinión después, deberás enviar una nueva solicitud mientras la mascota siga disponible.
                          </p>
                          <textarea
                            rows={2}
                            maxLength={ADOPTION_APPLICATION_LIMITS.reviewerNotesMax}
                            value={cancelReason}
                            onChange={(e) => setCancelReason(e.target.value)}
                            placeholder="Motivo de cancelación (opcional)..."
                            className="w-full px-3 py-2 text-xs border border-rose-200 rounded-xl bg-white focus:ring-2 focus:ring-rose-400 focus:outline-none"
                          />
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={cancellingId === app.id}
                              onClick={() => {
                                setConfirmCancelId(null);
                                setCancelReason('');
                              }}
                              className="px-3.5 py-1.5 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50"
                            >
                              Mantener solicitud
                            </button>
                            <button
                              type="button"
                              disabled={cancellingId === app.id}
                              onClick={() => void handleConfirmCancel(app)}
                              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50"
                            >
                              {cancellingId === app.id ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  <span>Cancelando...</span>
                                </>
                              ) : (
                                <>
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>Confirmar cancelación</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Acciones */}
                      <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center justify-end gap-2.5">
                        {app.status === 'APROBADA' && (
                          <button
                            type="button"
                            onClick={() => setFollowUpTarget(app)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold shadow-xs"
                          >
                            <ClipboardCheck className="w-4 h-4" />
                            <span>Ver seguimiento postadopción</span>
                          </button>
                        )}

                        {canCancel && !isConfirmingCancel && (
                          <button
                            type="button"
                            disabled={cancellingId === app.id}
                            onClick={() => {
                              setConfirmCancelId(app.id);
                              setCancelReason('');
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-xs font-semibold transition-colors"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Cancelar solicitud</span>
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal de seguimiento postadopción (RF-12) */}
      <AdoptionFollowUpsModal
        isOpen={Boolean(followUpTarget)}
        applicationId={followUpTarget?.id ?? null}
        petName={followUpTarget?.pet.name ?? ''}
        petSpecies={followUpTarget?.pet.species}
        shelterName={followUpTarget?.pet.shelter.name}
        applicationStatus={followUpTarget?.status ?? 'PENDIENTE'}
        canCreateFollowUp={profile?.rol === 'ADMINISTRADOR'}
        onClose={() => setFollowUpTarget(null)}
      />
    </div>
  );
};
