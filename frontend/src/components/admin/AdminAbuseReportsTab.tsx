import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  MapPin,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react';
import type {
  AbuseReportRecord,
  AbuseReportReviewStatus,
} from '../../types/moderation';
import {
  ABUSE_REPORT_STATUSES,
  MODERATION_LIMITS,
  MODERATION_SUPABASE_URL,
  fetchAdminAbuseReports,
  isPrivateModerationEvidencePath,
  isSafeEvidenceReference,
  resolveSafeEvidenceUrl,
  reviewAdminAbuseReport,
} from '../../services/moderationService';
import { getPrivateFileUrl } from '../../services/photoUploadService';

const STATUS_META: Record<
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

export const AdminAbuseReportsTab = () => {
  const [statusFilter, setStatusFilter] = useState<AbuseReportReviewStatus | ''>('PENDIENTE');
  const [reports, setReports] = useState<AbuseReportRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Modal controlado de moderación
  const [selectedReport, setSelectedReport] = useState<AbuseReportRecord | null>(null);
  const [targetStatus, setTargetStatus] = useState<AbuseReportReviewStatus>('EN_REVISION');
  const [observations, setObservations] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadReports = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchAdminAbuseReports(statusFilter || undefined);
      setReports(res.data);
      setTotal(res.meta.total);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron consultar las denuncias de maltrato.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const openModerateModal = (report: AbuseReportRecord) => {
    setSelectedReport(report);
    const defaultNext: AbuseReportReviewStatus =
      report.estadoRevision === 'PENDIENTE'
        ? 'EN_REVISION'
        : report.estadoRevision === 'EN_REVISION'
        ? 'ATENDIDO'
        : report.estadoRevision;
    setTargetStatus(defaultNext);
    setObservations(report.moderacion?.observaciones ?? '');
    setModalError(null);
  };

  const handleOpenEvidence = async (rawEvidence: string) => {
    setError(null);
    if (!isSafeEvidenceReference(rawEvidence, MODERATION_SUPABASE_URL)) {
      setError(
        'Evidencia bloqueada por política de seguridad: la referencia no pertenece a un almacenamiento autorizado de PETLINK.'
      );
      return;
    }

    try {
      if (isPrivateModerationEvidencePath(rawEvidence)) {
        const signed = await getPrivateFileUrl(rawEvidence.trim());
        window.open(signed, '_blank', 'noopener,noreferrer');
        return;
      }
      const safeUrl = resolveSafeEvidenceUrl(rawEvidence, MODERATION_SUPABASE_URL);
      if (!safeUrl) {
        setError('No se pudo resolver una URL segura para esta evidencia.');
        return;
      }
      window.open(safeUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo abrir el archivo de evidencia.'
      );
    }
  };

  const handleSubmitModeration = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedReport || isSubmitting) return;

    setModalError(null);
    const trimmed = observations.trim();
    if (trimmed.length > MODERATION_LIMITS.observationsMax) {
      setModalError(
        `Las observaciones no pueden exceder ${MODERATION_LIMITS.observationsMax} caracteres.`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const reportId = String(selectedReport._id ?? selectedReport.id ?? '');
      await reviewAdminAbuseReport(reportId, {
        estadoRevision: targetStatus,
        observaciones: trimmed || undefined,
      });
      setSelectedReport(null);
      setNotice(
        `Denuncia de maltrato actualizada a estado ${STATUS_META[targetStatus].label}.`
      );
      await loadReports();
    } catch (err) {
      setModalError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar la moderación de la denuncia.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-sm text-gray-700 font-medium">
            Estado de moderación:{' '}
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as AbuseReportReviewStatus | '')
              }
              className="ml-1 px-2.5 py-1.5 border border-gray-200 rounded-xl text-sm bg-white"
            >
              <option value="PENDIENTE">Pendientes</option>
              <option value="EN_REVISION">En revisión</option>
              <option value="ATENDIDO">Atendidos</option>
              <option value="DESCARTADO">Descartados</option>
              <option value="">Todos</option>
            </select>
          </label>
          {!isLoading && (
            <span className="text-xs font-semibold text-gray-500">
              {total} {total === 1 ? 'denuncia' : 'denuncias'}
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={isLoading}
          onClick={() => void loadReports()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Actualizar</span>
        </button>
      </div>

      {notice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs sm:text-sm text-emerald-800 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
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
          className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs sm:text-sm text-rose-800 flex items-start justify-between gap-3"
          role="alert"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadReports()}
            className="text-xs font-bold underline text-rose-900 shrink-0"
          >
            Reintentar
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-sm text-gray-500 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-petlink-green-600" />
          <span>Cargando denuncias de maltrato...</span>
        </div>
      ) : reports.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-sm text-gray-500">
          No hay denuncias de maltrato registradas en este estado.
        </div>
      ) : (
        <div className="space-y-4">
          {reports.map((report) => {
            const id = String(report._id ?? report.id ?? '');
            const badge = STATUS_META[report.estadoRevision] ?? STATUS_META.PENDIENTE;
            const coords = report.ubicacion?.coordinates;
            const lng = Array.isArray(coords) ? coords[0] : undefined;
            const lat = Array.isArray(coords) ? coords[1] : undefined;

            return (
              <article
                key={id}
                className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-gray-900 text-base flex items-center gap-1.5">
                        <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                        <span>{report.tipoSituacion || 'Denuncia de maltrato animal'}</span>
                      </h3>
                      <span className="font-mono text-[10px] text-gray-400">
                        #{id.slice(-8)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-gray-400" />
                        Fecha reporte: {new Date(report.fechaReporte).toLocaleString('es-MX')}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-gray-400" />
                        Creada: {new Date(report.creadoEn).toLocaleString('es-MX')}
                      </span>
                      <span>Denunciante UID: {report.usuarioId}</span>
                    </div>
                  </div>

                  <span
                    className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border uppercase ${badge.badgeClass}`}
                  >
                    {badge.label}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-100 text-sm text-gray-800 whitespace-pre-line leading-relaxed">
                  {report.descripcion}
                </div>

                {/* Ubicación */}
                <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600">
                  <span className="inline-flex items-center gap-1 font-medium text-gray-800">
                    <MapPin className="w-3.5 h-3.5 text-petlink-green-600" />
                    {typeof lat === 'number' && typeof lng === 'number'
                      ? `Coordenadas: ${lat.toFixed(6)}, ${lng.toFixed(6)}`
                      : 'Ubicación registrada'}
                  </span>
                  {report.ubicacion?.referencia && (
                    <span>· Referencia: {report.ubicacion.referencia}</span>
                  )}
                  {typeof lat === 'number' && typeof lng === 'number' && (
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-petlink-green-700 font-semibold hover:underline inline-flex items-center gap-1"
                    >
                      <span>Ver en OpenStreetMap</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                {/* Evidencias validadas */}
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-gray-700">
                    Evidencias adjuntas ({report.evidencias?.length ?? 0}):
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {(report.evidencias ?? []).map((ev, i) => {
                      const safe = isSafeEvidenceReference(ev, MODERATION_SUPABASE_URL);
                      const isPrivate = isPrivateModerationEvidencePath(ev);
                      const safePublicUrl =
                        safe && !isPrivate
                          ? resolveSafeEvidenceUrl(ev, MODERATION_SUPABASE_URL)
                          : null;

                      if (!safe) {
                        return (
                          <span
                            key={`blocked-${i}`}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>Evidencia {i + 1} bloqueada (origen no autorizado)</span>
                          </span>
                        );
                      }

                      return (
                        <div key={`${ev}-${i}`} className="flex items-center gap-2">
                          {safePublicUrl && !/\.pdf$/i.test(ev) && (
                            <img
                              src={safePublicUrl}
                              alt={`Evidencia de maltrato ${i + 1}`}
                              className="w-16 h-12 object-cover rounded-lg border border-gray-200 bg-gray-100"
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => void handleOpenEvidence(ev)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-petlink-green-700 border border-petlink-green-200 rounded-lg px-2.5 py-1.5 hover:bg-petlink-green-50"
                          >
                            <ImageIcon className="w-3.5 h-3.5" />
                            <span>Abrir evidencia {i + 1}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Moderación previa */}
                {report.moderacion?.fechaRevision && (
                  <p className="text-xs text-gray-600 bg-gray-50 px-3 py-2 rounded-xl border border-gray-100">
                    <strong>Última moderación:</strong>{' '}
                    {new Date(report.moderacion.fechaRevision).toLocaleString('es-MX')}
                    {report.moderacion.revisadoPor
                      ? ` · Revisor: ${report.moderacion.revisadoPor}`
                      : ''}
                    {report.moderacion.observaciones
                      ? ` · Observaciones: «${report.moderacion.observaciones}»`
                      : ''}
                  </p>
                )}

                <div className="pt-2 border-t border-gray-100 flex justify-end">
                  <button
                    type="button"
                    onClick={() => openModerateModal(report)}
                    className="px-4 py-2 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold shadow-xs transition-colors"
                  >
                    Moderar denuncia
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal controlado de moderación */}
      {selectedReport && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex p-4 overflow-y-auto"
          onClick={() => {
            if (!isSubmitting) setSelectedReport(null);
          }}
        >
          <div
            className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl m-auto space-y-4 relative"
            role="dialog"
            aria-modal="true"
            aria-labelledby="moderate-abuse-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setSelectedReport(null)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-700"
              aria-label="Cerrar modal de moderación"
            >
              <X className="w-4 h-4" />
            </button>

            <div>
              <h3 id="moderate-abuse-title" className="text-lg font-extrabold text-gray-900">
                Moderar denuncia de maltrato
              </h3>
              <p className="text-xs text-gray-600 mt-0.5">
                Estado actual: <strong>{STATUS_META[selectedReport.estadoRevision].label}</strong>
              </p>
            </div>

            {modalError && (
              <div
                className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2"
                role="alert"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleSubmitModeration} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <label
                  htmlFor="abuse-target-status"
                  className="block text-xs font-bold text-gray-800"
                >
                  Nuevo estado de revisión *
                </label>
                <select
                  id="abuse-target-status"
                  value={targetStatus}
                  disabled={isSubmitting}
                  onChange={(e) =>
                    setTargetStatus(e.target.value as AbuseReportReviewStatus)
                  }
                  className="w-full px-3 py-2 text-sm rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
                >
                  {ABUSE_REPORT_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {STATUS_META[status].label} ({status})
                    </option>
                  ))}
                </select>
              </div>

              {(targetStatus === 'ATENDIDO' || targetStatus === 'DESCARTADO') && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>
                    Estás por marcar esta denuncia como <strong>{targetStatus}</strong>. Documenta observaciones claras para conservar la trazabilidad administrativa (RF-23).
                  </span>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="abuse-observations"
                    className="text-xs font-bold text-gray-800"
                  >
                    Observaciones administrativas (opcional)
                  </label>
                  <span className="text-[11px] text-gray-500">
                    {observations.trim().length}/{MODERATION_LIMITS.observationsMax}
                  </span>
                </div>
                <textarea
                  id="abuse-observations"
                  rows={3}
                  maxLength={MODERATION_LIMITS.observationsMax}
                  disabled={isSubmitting}
                  value={observations}
                  onChange={(e) => setObservations(e.target.value)}
                  placeholder="Registra hallazgos de revisión, canalización o motivo del dictamen..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none resize-y"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setSelectedReport(null)}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold shadow-xs disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <span>Guardar moderación</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
