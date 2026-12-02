import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Lock,
  MapPin,
  Plus,
  RefreshCw,
  ShieldAlert,
  UserX,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type {
  AbuseReportRecord,
  AbuseReportReviewStatus,
  UnlawfulRemovalReporterStatus,
  UnlawfulRemovalReviewStatus,
} from '../../types/moderation';
import {
  fetchMyAbuseReports,
  fetchMyUnlawfulRemovalReports,
  fetchUnlawfulRemovalStatus,
} from '../../services/moderationService';
import { AbuseReportModal } from './AbuseReportModal';
import { UnlawfulRemovalModal } from './UnlawfulRemovalModal';
import { formatModerationDate } from './moderationFormUtils';

interface CitizenModerationPanelProps {
  onBackToHome: () => void;
  onOpenAuthModal: () => void;
}

type CitizenModerationTab = 'abuse' | 'unlawful';

const ABUSE_STATUS_META: Record<
  AbuseReportReviewStatus,
  { label: string; badgeClass: string }
> = {
  PENDIENTE: {
    label: 'Pendiente',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  EN_REVISION: {
    label: 'En revisión',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
  },
  ATENDIDO: {
    label: 'Atendido',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  DESCARTADO: {
    label: 'Descartado',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
  },
};

const UNLAWFUL_STATUS_META: Record<
  UnlawfulRemovalReviewStatus,
  { label: string; badgeClass: string }
> = {
  PENDIENTE: {
    label: 'Pendiente',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  EN_REVISION: {
    label: 'En revisión',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
  },
};

export const CitizenModerationPanel = ({
  onBackToHome,
  onOpenAuthModal,
}: CitizenModerationPanelProps) => {
  const { hasRealSession, loading: authLoading, profile } = useAuth();

  const [activeTab, setActiveTab] = useState<CitizenModerationTab>('abuse');

  // Estado de denuncias de maltrato (RF-22)
  const [abuseReports, setAbuseReports] = useState<AbuseReportRecord[]>([]);
  const [isLoadingAbuse, setIsLoadingAbuse] = useState(true);
  const [abuseError, setAbuseError] = useState<string | null>(null);
  const [abuseNotice, setAbuseNotice] = useState<string | null>(null);
  const [isAbuseModalOpen, setIsAbuseModalOpen] = useState(false);

  // Estado de denuncias por retiro indebido (RF-30, RB-26)
  const [unlawfulReports, setUnlawfulReports] = useState<
    UnlawfulRemovalReporterStatus[]
  >([]);
  const [isLoadingUnlawful, setIsLoadingUnlawful] = useState(true);
  const [unlawfulError, setUnlawfulError] = useState<string | null>(null);
  const [unlawfulNotice, setUnlawfulNotice] = useState<string | null>(null);
  const [checkingStatusId, setCheckingStatusId] = useState<string | null>(null);
  const [lastRefreshedMap, setLastRefreshedMap] = useState<
    Record<string, UnlawfulRemovalReporterStatus>
  >({});
  const [isUnlawfulModalOpen, setIsUnlawfulModalOpen] = useState(false);

  const loadAbuseReports = useCallback(async () => {
    if (!hasRealSession) {
      setIsLoadingAbuse(false);
      return;
    }
    setIsLoadingAbuse(true);
    setAbuseError(null);
    try {
      const res = await fetchMyAbuseReports();
      setAbuseReports(res.data);
    } catch (err) {
      setAbuseError(
        err instanceof Error
          ? err.message
          : 'No se pudieron consultar tus denuncias de maltrato.'
      );
    } finally {
      setIsLoadingAbuse(false);
    }
  }, [hasRealSession]);

  const loadUnlawfulReports = useCallback(async () => {
    if (!hasRealSession) {
      setIsLoadingUnlawful(false);
      return;
    }
    setIsLoadingUnlawful(true);
    setUnlawfulError(null);
    try {
      const res = await fetchMyUnlawfulRemovalReports();
      setUnlawfulReports(res.data);
    } catch (err) {
      setUnlawfulError(
        err instanceof Error
          ? err.message
          : 'No se pudieron consultar tus denuncias por retiro indebido.'
      );
    } finally {
      setIsLoadingUnlawful(false);
    }
  }, [hasRealSession]);

  useEffect(() => {
    if (authLoading) return;
    if (!hasRealSession) {
      setIsLoadingAbuse(false);
      setIsLoadingUnlawful(false);
      return;
    }
    void loadAbuseReports();
    void loadUnlawfulReports();
  }, [authLoading, hasRealSession, loadAbuseReports, loadUnlawfulReports]);

  const handleRefreshSingleStatus = async (reportId: string) => {
    if (checkingStatusId) return;
    setCheckingStatusId(reportId);
    setUnlawfulError(null);
    setUnlawfulNotice(null);

    try {
      const fresh = await fetchUnlawfulRemovalStatus(reportId);
      const normalizedId = String(fresh.id || fresh._id || reportId);
      setUnlawfulReports((prev) =>
        prev.map((item) => {
          const itemId = String(item.id || item._id);
          return itemId === normalizedId ? fresh : item;
        })
      );
      setLastRefreshedMap((prev) => ({
        ...prev,
        [normalizedId]: fresh,
      }));
      setUnlawfulNotice(
        `Estado actualizado para folio #${normalizedId.slice(-8)}: ${fresh.estadoRecepcion} · ${
          UNLAWFUL_STATUS_META[fresh.estadoRevision]?.label ?? fresh.estadoRevision
        }.`
      );
    } catch (err) {
      setUnlawfulError(
        err instanceof Error
          ? err.message
          : 'No se pudo consultar el estado actualizado de la denuncia.'
      );
    } finally {
      setCheckingStatusId(null);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50/50 py-8 sm:py-12">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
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
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-800 border border-rose-200 mb-2">
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Protección y Denuncias Ciudadanas</span>
              </div>
              <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">
                Mis denuncias y reportes confidenciales
              </h1>
              <p className="text-sm text-gray-600 mt-1">
                Registra denuncias de maltrato animal o traslados indebidos y consulta su estado real de revisión en la Administración Central.
              </p>
            </div>
          </div>
        </div>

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
            <div className="space-y-1.5 max-w-md mx-auto">
              <h2 className="text-lg font-bold text-gray-900">
                Inicia sesión para registrar o consultar denuncias
              </h2>
              <p className="text-sm text-gray-600">
                Para proteger la integridad de las evidencias y ofrecer seguimiento seguro y confidencial, el canal de denuncias requiere una cuenta autenticada en PETLINK.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="px-5 py-2.5 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold shadow-xs"
            >
              Iniciar sesión o registrarme
            </button>
          </div>
        ) : (
          <>
            {/* Navegación por pestañas */}
            <div className="border-b border-gray-200 flex flex-wrap items-center gap-6 text-xs sm:text-sm font-semibold">
              <button
                type="button"
                onClick={() => setActiveTab('abuse')}
                className={`pb-3 inline-flex items-center gap-2 transition-colors ${
                  activeTab === 'abuse'
                    ? 'text-rose-700 border-b-2 border-rose-600'
                    : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>Denuncias de maltrato ({abuseReports.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('unlawful')}
                className={`pb-3 inline-flex items-center gap-2 transition-colors ${
                  activeTab === 'unlawful'
                    ? 'text-indigo-700 border-b-2 border-indigo-600'
                    : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                <UserX className="w-4 h-4 shrink-0" />
                <span>Retiros indebidos · Confidencial ({unlawfulReports.length})</span>
              </button>
            </div>

            {/* Pestaña A: Denuncias de maltrato (RF-22) */}
            {activeTab === 'abuse' && (
              <section className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-gray-900">
                      Mis denuncias de maltrato animal
                    </h2>
                    <p className="text-xs text-gray-500">
                      Reporta situaciones de riesgo o maltrato con ubicación y evidencia visual para atención administrativa.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isLoadingAbuse}
                      onClick={() => void loadAbuseReports()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${isLoadingAbuse ? 'animate-spin' : ''}`}
                      />
                      <span>Actualizar</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsAbuseModalOpen(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Registrar denuncia de maltrato</span>
                    </button>
                  </div>
                </div>

                {abuseNotice && (
                  <div
                    role="status"
                    className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-800 flex items-center justify-between gap-2"
                  >
                    <span className="flex items-center gap-2 font-medium">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{abuseNotice}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setAbuseNotice(null)}
                      className="text-emerald-700 font-bold px-1"
                      aria-label="Cerrar aviso"
                    >
                      ✕
                    </button>
                  </div>
                )}

                {abuseError && (
                  <div
                    className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800 flex items-start justify-between gap-3"
                    role="alert"
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <span>{abuseError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void loadAbuseReports()}
                      className="text-xs font-bold underline text-rose-900 shrink-0"
                    >
                      Reintentar
                    </button>
                  </div>
                )}

                {isLoadingAbuse ? (
                  <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center text-sm text-gray-500 flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-rose-600" />
                    <span>Cargando tus denuncias de maltrato...</span>
                  </div>
                ) : abuseReports.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center space-y-4">
                    <div className="w-14 h-14 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                      <ShieldAlert className="w-7 h-7" />
                    </div>
                    <div className="space-y-1 max-w-md mx-auto">
                      <h3 className="text-lg font-bold text-gray-900">
                        No has registrado denuncias de maltrato
                      </h3>
                      <p className="text-sm text-gray-600">
                        Si presencias una situación de abandono o maltrato animal, puedes documentarla aquí con ubicación y fotografías.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsAbuseModalOpen(true)}
                      className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs"
                    >
                      Registrar primera denuncia
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {abuseReports.map((report) => {
                      const reportId = String(report._id ?? report.id ?? '');
                      const badge =
                        ABUSE_STATUS_META[report.estadoRevision] ??
                        ABUSE_STATUS_META.PENDIENTE;
                      const coords = report.ubicacion?.coordinates;
                      const lng = Array.isArray(coords) ? coords[0] : undefined;
                      const lat = Array.isArray(coords) ? coords[1] : undefined;

                      return (
                        <article
                          key={reportId}
                          className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 shadow-xs space-y-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-base sm:text-lg font-extrabold text-gray-900">
                                  {report.tipoSituacion || 'Denuncia de maltrato animal'}
                                </h3>
                                <span className="font-mono text-[10px] text-gray-400">
                                  #{reportId.slice(-8)}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                                <span className="inline-flex items-center gap-1">
                                  <Calendar className="w-3.5 h-3.5 text-gray-400" />
                                  Fecha del hecho: {formatModerationDate(report.fechaReporte)}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="w-3.5 h-3.5 text-gray-400" />
                                  Enviada: {formatModerationDate(report.creadoEn)}
                                </span>
                              </div>
                            </div>

                            <span
                              className={`text-[11px] font-extrabold px-3 py-1 rounded-full border uppercase tracking-wide ${badge.badgeClass}`}
                            >
                              {badge.label}
                            </span>
                          </div>

                          <p className="text-xs sm:text-sm text-gray-700 bg-gray-50 border border-gray-100 rounded-2xl p-3.5 whitespace-pre-line leading-relaxed">
                            {report.descripcion}
                          </p>

                          <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600">
                            {typeof lat === 'number' && typeof lng === 'number' && (
                              <span className="inline-flex items-center gap-1 font-medium text-gray-800">
                                <MapPin className="w-3.5 h-3.5 text-petlink-green-600" />
                                {lat.toFixed(4)}, {lng.toFixed(4)}
                              </span>
                            )}
                            {report.ubicacion?.referencia && (
                              <span>· Ref.: {report.ubicacion.referencia}</span>
                            )}
                            <span>
                              · Evidencias adjuntas: {report.evidencias?.length ?? 0}
                            </span>
                          </div>

                          {report.moderacion?.fechaRevision && (
                            <div className="p-3 rounded-2xl bg-sky-50/70 border border-sky-100 text-xs text-sky-950 space-y-0.5">
                              <p className="font-bold">
                                Revisión administrativa ({formatModerationDate(report.moderacion.fechaRevision)})
                              </p>
                              {report.moderacion.observaciones && (
                                <p className="whitespace-pre-line">
                                  {report.moderacion.observaciones}
                                </p>
                              )}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* Pestaña B: Denuncias por retiro indebido — Confidencial (RF-30 / RB-26 / ERS 2.2) */}
            {activeTab === 'unlawful' && (
              <section className="space-y-5">
                {/* Banner permanente de confidencialidad y alcance normativo */}
                <div className="p-4 rounded-2xl bg-indigo-50/80 border border-indigo-200 text-xs text-indigo-950 flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
                  <div className="space-y-1 leading-relaxed">
                    <p className="font-extrabold">
                      Confidencialidad y alcance preliminar
                    </p>
                    <p>
                      1. <strong>Confidencialidad:</strong> el seguimiento ciudadano muestra únicamente el estado de recepción, el estado de revisión y las fechas para proteger la integridad del caso y los datos de terceros.
                    </p>
                    <p>
                      2. <strong>Alcance preliminar:</strong> PETLINK registra únicamente la recepción y la revisión preliminar (<strong>PENDIENTE</strong> / <strong>EN_REVISION</strong>), sin emitir dictámenes legales definitivos.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-gray-900">
                      Mis denuncias por retiro indebido
                    </h2>
                    <p className="text-xs text-gray-500">
                      Seguimiento confidencial de tus denuncias registradas ante la Administración Central.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isLoadingUnlawful}
                      onClick={() => void loadUnlawfulReports()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${isLoadingUnlawful ? 'animate-spin' : ''}`}
                      />
                      <span>Actualizar</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsUnlawfulModalOpen(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Registrar denuncia por retiro indebido</span>
                    </button>
                  </div>
                </div>

                {unlawfulNotice && (
                  <div
                    role="status"
                    className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-800 flex items-center justify-between gap-2"
                  >
                    <span className="flex items-center gap-2 font-medium">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{unlawfulNotice}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setUnlawfulNotice(null)}
                      className="text-emerald-700 font-bold px-1"
                      aria-label="Cerrar aviso"
                    >
                      ✕
                    </button>
                  </div>
                )}

                {unlawfulError && (
                  <div
                    className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800 flex items-start justify-between gap-3"
                    role="alert"
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <span>{unlawfulError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void loadUnlawfulReports()}
                      className="text-xs font-bold underline text-rose-900 shrink-0"
                    >
                      Reintentar
                    </button>
                  </div>
                )}

                {isLoadingUnlawful ? (
                  <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center text-sm text-gray-500 flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                    <span>Cargando tus denuncias por retiro indebido...</span>
                  </div>
                ) : unlawfulReports.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center space-y-4">
                    <div className="w-14 h-14 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
                      <UserX className="w-7 h-7" />
                    </div>
                    <div className="space-y-1 max-w-md mx-auto">
                      <h3 className="text-lg font-bold text-gray-900">
                        No has registrado denuncias por retiro indebido
                      </h3>
                      <p className="text-sm text-gray-600">
                        Si detectaste un traslado o apropiación irregular de una mascota, puedes reportarlo de manera confidencial aquí.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsUnlawfulModalOpen(true)}
                      className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs"
                    >
                      Registrar denuncia confidencial
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {unlawfulReports.map((record) => {
                      const recordId = String(record.id || record._id || '');
                      const badge =
                        UNLAWFUL_STATUS_META[record.estadoRevision] ??
                        UNLAWFUL_STATUS_META.PENDIENTE;
                      const isChecking = checkingStatusId === recordId;
                      const refreshedSnapshot = lastRefreshedMap[recordId];

                      return (
                        <article
                          key={recordId}
                          className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 shadow-xs space-y-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-base font-extrabold text-gray-900 flex items-center gap-1.5">
                                  <Lock className="w-4 h-4 text-indigo-600 shrink-0" />
                                  <span>Denuncia confidencial #{recordId.slice(-8)}</span>
                                </h3>
                                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-700 border border-gray-200 uppercase">
                                  Recepción: {record.estadoRecepcion}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500 pt-1">
                                <span className="inline-flex items-center gap-1">
                                  <Calendar className="w-3.5 h-3.5 text-gray-400" />
                                  Fecha del evento: {formatModerationDate(record.fechaEvento)}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="w-3.5 h-3.5 text-gray-400" />
                                  Registrada: {formatModerationDate(record.creadoEn)}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="w-3.5 h-3.5 text-gray-400" />
                                  Última actualización: {formatModerationDate(record.actualizadoEn)}
                                </span>
                              </div>
                            </div>

                            <span
                              className={`text-[11px] font-extrabold px-3 py-1 rounded-full border uppercase tracking-wide ${badge.badgeClass}`}
                            >
                              {badge.label}
                            </span>
                          </div>

                          {refreshedSnapshot && (
                            <div className="p-3 rounded-2xl bg-indigo-50/60 border border-indigo-100 text-xs text-indigo-950 flex flex-wrap items-center justify-between gap-2">
                              <span>
                                Consulta individual verificada: recepción{' '}
                                <strong>{refreshedSnapshot.estadoRecepcion}</strong> · revisión{' '}
                                <strong>{refreshedSnapshot.estadoRevision}</strong>
                              </span>
                              <span className="text-[11px] text-indigo-800">
                                Actualizado: {formatModerationDate(refreshedSnapshot.actualizadoEn)}
                              </span>
                            </div>
                          )}

                          <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] text-gray-500 font-mono">
                              Folio: {recordId}
                            </span>

                            <button
                              type="button"
                              disabled={isChecking || !recordId}
                              onClick={() => void handleRefreshSingleStatus(recordId)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold transition-colors disabled:opacity-50"
                            >
                              {isChecking ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  <span>Consultando estado...</span>
                                </>
                              ) : (
                                <>
                                  <RefreshCw className="w-3.5 h-3.5" />
                                  <span>Consultar estado actualizado</span>
                                </>
                              )}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>

      <AbuseReportModal
        isOpen={isAbuseModalOpen}
        ownerUid={profile?.id}
        onClose={() => setIsAbuseModalOpen(false)}
        onCreated={(created) => {
          const folio = String(created._id ?? created.id ?? '').slice(-8);
          const statusLabel =
            ABUSE_STATUS_META[created.estadoRevision]?.label ??
            created.estadoRevision;
          setAbuseNotice(
            `Tu denuncia de maltrato${folio ? ` (#${folio})` : ''} fue registrada correctamente (${statusLabel}) y enviada a la Administración Central.`
          );
          void loadAbuseReports();
        }}
      />

      <UnlawfulRemovalModal
        isOpen={isUnlawfulModalOpen}
        ownerUid={profile?.id}
        onClose={() => setIsUnlawfulModalOpen(false)}
        onCreated={(created) => {
          const folio = String(created.id || created._id || '').slice(-8);
          setUnlawfulNotice(
            `Tu denuncia confidencial${folio ? ` (#${folio})` : ''} fue recibida en estado ${created.estadoRecepcion} (${created.estadoRevision}).`
          );
          void loadUnlawfulReports();
        }}
      />
    </div>
  );
};
