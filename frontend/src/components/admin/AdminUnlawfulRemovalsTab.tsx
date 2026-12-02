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
  Info,
  Loader2,
  MapPin,
  RefreshCw,
  UserX,
  X,
} from 'lucide-react';
import type {
  AdminUnlawfulRemovalRecord,
  UnlawfulRemovalReviewStatus,
} from '../../types/moderation';
import {
  MODERATION_LIMITS,
  MODERATION_SUPABASE_URL,
  UNLAWFUL_REMOVAL_STATUSES,
  fetchAdminUnlawfulRemovals,
  isPrivateModerationEvidencePath,
  isSafeEvidenceReference,
  resolveSafeEvidenceUrl,
  reviewAdminUnlawfulRemoval,
} from '../../services/moderationService';
import { getPrivateFileUrl } from '../../services/photoUploadService';

const STATUS_META: Record<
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

export const AdminUnlawfulRemovalsTab = () => {
  const [statusFilter, setStatusFilter] = useState<UnlawfulRemovalReviewStatus | ''>('PENDIENTE');
  const [records, setRecords] = useState<AdminUnlawfulRemovalRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Modal controlado de revisión preliminar (solo PENDIENTE | EN_REVISION)
  const [selectedRecord, setSelectedRecord] =
    useState<AdminUnlawfulRemovalRecord | null>(null);
  const [targetStatus, setTargetStatus] =
    useState<UnlawfulRemovalReviewStatus>('EN_REVISION');
  const [observations, setObservations] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadRecords = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchAdminUnlawfulRemovals(statusFilter || undefined);
      setRecords(res.data);
      setTotal(res.meta.total);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron consultar las denuncias por retiro indebido.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  const openReviewModal = (record: AdminUnlawfulRemovalRecord) => {
    setSelectedRecord(record);
    setTargetStatus(
      record.estadoRevision === 'PENDIENTE' ? 'EN_REVISION' : 'PENDIENTE'
    );
    setObservations(record.revision?.observaciones ?? '');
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

  const handleSubmitReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedRecord || isSubmitting) return;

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
      const id = String(selectedRecord._id ?? selectedRecord.id ?? '');
      await reviewAdminUnlawfulRemoval(id, {
        estadoRevision: targetStatus,
        observaciones: trimmed || undefined,
      });
      setSelectedRecord(null);
      setNotice(
        `Estado de revisión actualizado a ${STATUS_META[targetStatus].label}.`
      );
      await loadRecords();
    } catch (err) {
      setModalError(
        err instanceof Error
          ? err.message
          : 'No se pudo actualizar la revisión de la denuncia.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="space-y-4">
      {/* Banner permanente de gobernanza (ERS 2.2 — Decisión Pendiente 2) */}
      <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 text-xs text-indigo-950 flex items-start gap-2.5">
        <Info className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p className="font-extrabold">
            Alcance normativo y confidencialidad (RF-30, RB-26, Decisión Pendiente 2 ERS 2.2)
          </p>
          <p className="leading-relaxed">
            Esta bandeja confidencial es exclusiva de la Administración Central. Conforme a la Decisión Pendiente 2 del ERS 2.2, la plataforma registra únicamente la recepción (<strong>RECIBIDA</strong>) y revisión preliminar (<strong>PENDIENTE</strong> / <strong>EN_REVISION</strong>) sin emitir dictámenes definitivos ni sanciones automáticas.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-sm text-gray-700 font-medium">
            Estado de revisión:{' '}
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as UnlawfulRemovalReviewStatus | '')
              }
              className="ml-1 px-2.5 py-1.5 border border-gray-200 rounded-xl text-sm bg-white"
            >
              <option value="PENDIENTE">Pendientes</option>
              <option value="EN_REVISION">En revisión</option>
              <option value="">Todas</option>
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
          onClick={() => void loadRecords()}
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
            onClick={() => void loadRecords()}
            className="text-xs font-bold underline text-rose-900 shrink-0"
          >
            Reintentar
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-sm text-gray-500 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-petlink-green-600" />
          <span>Cargando denuncias confidenciales por retiro indebido...</span>
        </div>
      ) : records.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-sm text-gray-500">
          No hay denuncias por retiro indebido en este estado.
        </div>
      ) : (
        <div className="space-y-4">
          {records.map((record) => {
            const id = String(record._id ?? record.id ?? '');
            const badge = STATUS_META[record.estadoRevision] ?? STATUS_META.PENDIENTE;
            const coords = record.ubicacion?.coordinates;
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
                        <UserX className="w-4 h-4 text-indigo-600 shrink-0" />
                        <span>Denuncia confidencial por retiro indebido</span>
                      </h3>
                      <span className="font-mono text-[10px] text-gray-400">
                        #{id.slice(-8)}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 border border-gray-200">
                        {record.estadoRecepcion}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-gray-400" />
                        Evento: {new Date(record.fechaEvento).toLocaleString('es-MX')}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-gray-400" />
                        Recibida: {new Date(record.creadoEn).toLocaleString('es-MX')}
                      </span>
                      <span>Denunciante UID: {record.denuncianteId}</span>
                    </div>
                  </div>

                  <span
                    className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border uppercase ${badge.badgeClass}`}
                  >
                    {badge.label}
                  </span>
                </div>

                {/* Persona señalada (solo visible en Admin) */}
                <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200/80 text-xs text-amber-950 space-y-1">
                  <p className="font-bold">Persona señalada (confidencial):</p>
                  <p className="whitespace-pre-line leading-relaxed">
                    {record.personaSenalada?.descripcion}
                  </p>
                  {record.personaSenalada?.usuarioId && (
                    <p className="font-mono text-[11px] text-amber-800">
                      Referencia de usuario señalada: {record.personaSenalada.usuarioId}
                    </p>
                  )}
                </div>

                {/* Descripción de los hechos */}
                <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-100 text-sm text-gray-800 whitespace-pre-line leading-relaxed">
                  {record.descripcion}
                </div>

                {/* Ubicación */}
                <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600">
                  <span className="inline-flex items-center gap-1 font-medium text-gray-800">
                    <MapPin className="w-3.5 h-3.5 text-petlink-green-600" />
                    {typeof lat === 'number' && typeof lng === 'number'
                      ? `Coordenadas: ${lat.toFixed(6)}, ${lng.toFixed(6)}`
                      : 'Ubicación registrada'}
                  </span>
                  {record.ubicacion?.referencia && (
                    <span>· Referencia: {record.ubicacion.referencia}</span>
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
                    Evidencias adjuntas ({record.evidencias?.length ?? 0}):
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {(record.evidencias ?? []).map((ev, i) => {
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
                              alt={`Evidencia de retiro indebido ${i + 1}`}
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

                {/* Revisión previa */}
                {record.revision?.fechaRevision && (
                  <p className="text-xs text-gray-600 bg-gray-50 px-3 py-2 rounded-xl border border-gray-100">
                    <strong>Última revisión:</strong>{' '}
                    {new Date(record.revision.fechaRevision).toLocaleString('es-MX')}
                    {record.revision.revisadoPor
                      ? ` · Revisor: ${record.revision.revisadoPor}`
                      : ''}
                    {record.revision.observaciones
                      ? ` · Observaciones internas: «${record.revision.observaciones}»`
                      : ''}
                  </p>
                )}

                <div className="pt-2 border-t border-gray-100 flex justify-end">
                  <button
                    type="button"
                    onClick={() => openReviewModal(record)}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-colors"
                  >
                    Actualizar estado de revisión
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal controlado de revisión preliminar */}
      {selectedRecord && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex p-4 overflow-y-auto"
          onClick={() => {
            if (!isSubmitting) setSelectedRecord(null);
          }}
        >
          <div
            className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl m-auto space-y-4 relative"
            role="dialog"
            aria-modal="true"
            aria-labelledby="review-unlawful-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setSelectedRecord(null)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-700"
              aria-label="Cerrar modal de revisión"
            >
              <X className="w-4 h-4" />
            </button>

            <div>
              <h3 id="review-unlawful-title" className="text-lg font-extrabold text-gray-900">
                Revisión preliminar de retiro indebido
              </h3>
              <p className="text-xs text-gray-600 mt-0.5">
                Estado actual:{' '}
                <strong>{STATUS_META[selectedRecord.estadoRevision].label}</strong> · Solo se permiten estados preliminares (ERS 2.2).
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

            <form onSubmit={handleSubmitReview} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <label
                  htmlFor="unlawful-target-status"
                  className="block text-xs font-bold text-gray-800"
                >
                  Estado de revisión preliminar *
                </label>
                <select
                  id="unlawful-target-status"
                  value={targetStatus}
                  disabled={isSubmitting}
                  onChange={(e) =>
                    setTargetStatus(e.target.value as UnlawfulRemovalReviewStatus)
                  }
                  className="w-full px-3 py-2 text-sm rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                >
                  {UNLAWFUL_REMOVAL_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {STATUS_META[status].label} ({status})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="unlawful-observations"
                    className="text-xs font-bold text-gray-800"
                  >
                    Observaciones internas reservadas (opcional)
                  </label>
                  <span className="text-[11px] text-gray-500">
                    {observations.trim().length}/{MODERATION_LIMITS.observationsMax}
                  </span>
                </div>
                <textarea
                  id="unlawful-observations"
                  rows={3}
                  maxLength={MODERATION_LIMITS.observationsMax}
                  disabled={isSubmitting}
                  value={observations}
                  onChange={(e) => setObservations(e.target.value)}
                  placeholder="Notas internas de revisión (no se exponen al denunciante por RB-26)..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none resize-y"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setSelectedRecord(null)}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <span>Guardar revisión</span>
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
