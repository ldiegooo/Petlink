import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Heart,
  MapPin,
  PawPrint,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PetReport, ReportCaseStatus, ReportPublicationStatus } from '../../types/report';
import { fetchMyReports, updateMyReportStatus } from '../../services/reportsService';
import { isReportEligibleForAi } from '../../services/aiService';

interface MyReportsPanelProps {
  onBackToHome: () => void;
  onOpenReportModal: () => void;
  onSelectReport: (report: PetReport) => void;
  onReportStatusChanged?: (updatedReport: PetReport) => void;
  onSearchAiMatches?: (report: PetReport) => void;
}

const CASE_STATUS_LABELS: Record<
  ReportCaseStatus,
  { label: string; style: string }
> = {
  PERDIDA: {
    label: 'Mascota perdida',
    style: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  ENCONTRADA: {
    label: 'Mascota encontrada',
    style: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  BAJO_RESGUARDO: {
    label: 'Bajo resguardo',
    style: 'bg-blue-100 text-blue-800 border-blue-200',
  },
  REUNIDA_CON_SU_FAMILIA: {
    label: 'Reunida con su familia',
    style: 'bg-emerald-600 text-white border-emerald-700',
  },
};

const PUBLICATION_STATUS_LABELS: Record<
  ReportPublicationStatus,
  { label: string; style: string }
> = {
  ACTIVO: {
    label: 'Publicación activa',
    style: 'bg-petlink-green-50 text-petlink-green-700 border-petlink-green-200',
  },
  INACTIVO: {
    label: 'Inactivo',
    style: 'bg-gray-100 text-gray-600 border-gray-200',
  },
  CERRADO_POR_USUARIO: {
    label: 'Cerrado por propietario',
    style: 'bg-gray-100 text-gray-700 border-gray-300',
  },
  CERRADO_POR_ADMINISTRACION: {
    label: 'Cerrado por administración',
    style: 'bg-rose-50 text-rose-700 border-rose-200',
  },
};

export const MyReportsPanel = ({
  onBackToHome,
  onOpenReportModal,
  onSelectReport,
  onReportStatusChanged,
  onSearchAiMatches,
}: MyReportsPanelProps) => {
  const { hasRealSession, loading: authLoading } = useAuth();
  const [myReports, setMyReports] = useState<PetReport[]>([]);
  const [filterTab, setFilterTab] = useState<'all' | 'active' | 'closed'>('all');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmingReportId, setConfirmingReportId] = useState<string | null>(null);
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const loadMyReports = useCallback(async () => {
    if (!hasRealSession) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const items = await fetchMyReports();
      setMyReports(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar tus reportes.');
    } finally {
      setIsLoading(false);
    }
  }, [hasRealSession]);

  useEffect(() => {
    if (authLoading) return;
    void loadMyReports();
  }, [authLoading, loadMyReports]);

  const handleResolveReport = async (
    report: PetReport,
    payload: { estadoCaso?: ReportCaseStatus; estadoPublicacion?: 'CERRADO_POR_USUARIO' },
    successMessage: string
  ) => {
    setError(null);
    setNotice(null);
    setSubmittingId(report.id);
    try {
      const updated = await updateMyReportStatus(report.id, payload);
      setMyReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setConfirmingReportId(null);
      setNotice(successMessage);
      if (onReportStatusChanged) {
        onReportStatusChanged(updated);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el reporte.');
    } finally {
      setSubmittingId(null);
    }
  };

  const filteredReports = myReports.filter((r) => {
    const pubStatus = r.estadoPublicacion ?? 'ACTIVO';
    const isClosed =
      pubStatus !== 'ACTIVO' || r.estadoCaso === 'REUNIDA_CON_SU_FAMILIA';
    if (filterTab === 'active') return !isClosed;
    if (filterTab === 'closed') return isClosed;
    return true;
  });

  return (
    <div className="min-h-screen bg-gray-50/50 py-8 sm:py-12">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <button
          type="button"
          onClick={onBackToHome}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-gray-600 hover:text-petlink-green-700 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver a la página principal</span>
        </button>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-petlink-green-50 text-petlink-green-700 border border-petlink-green-200 mb-2">
              <FileText className="w-3.5 h-3.5" />
              <span>Gestión de Cuenta · Mis Reportes</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
              Mis reportes de mascotas
            </h1>
            <p className="text-xs sm:text-sm text-gray-600 mt-1">
              Consulta el estado de los reportes que has publicado, revisa sus avistamientos y confirma cuando una mascota se haya reunido con su familia.
            </p>
          </div>

          {hasRealSession && (
            <button
              type="button"
              onClick={onOpenReportModal}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white font-bold text-xs sm:text-sm transition-colors shadow-sm shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo reporte</span>
            </button>
          )}
        </div>

        {notice && (
          <div
            className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs sm:text-sm text-emerald-900 flex items-start justify-between gap-3 shadow-xs animate-in fade-in"
            role="status"
          >
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-emerald-950">Estado del reporte actualizado</p>
                <p className="text-emerald-800 mt-0.5 leading-relaxed">{notice}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-emerald-600 hover:text-emerald-800 p-1 rounded-lg"
              aria-label="Cerrar aviso"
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
                <p className="font-bold text-rose-950">Ocurrió un problema</p>
                <p className="text-rose-800 mt-0.5 leading-relaxed">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-rose-600 hover:text-rose-800 p-1 rounded-lg"
              aria-label="Cerrar alerta"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {!authLoading && !hasRealSession && (
          <div className="bg-white rounded-3xl border border-gray-200 p-8 text-center text-sm text-gray-700">
            Inicia sesión con tu cuenta de PETLINK para consultar y administrar tus reportes publicados.
          </div>
        )}

        {hasRealSession && (
          <>
            {/* Filtros por condición del reporte */}
            <div className="border-b border-gray-200 flex flex-wrap items-center gap-6 text-xs sm:text-sm font-semibold">
              <button
                type="button"
                onClick={() => setFilterTab('all')}
                className={`pb-3 transition-colors ${
                  filterTab === 'all'
                    ? 'text-petlink-green-700 border-b-2 border-petlink-green-600'
                    : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                Todos ({myReports.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterTab('active')}
                className={`pb-3 transition-colors ${
                  filterTab === 'active'
                    ? 'text-petlink-green-700 border-b-2 border-petlink-green-600'
                    : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                Activos (
                {
                  myReports.filter(
                    (r) =>
                      (r.estadoPublicacion ?? 'ACTIVO') === 'ACTIVO' &&
                      r.estadoCaso !== 'REUNIDA_CON_SU_FAMILIA'
                  ).length
                }
                )
              </button>
              <button
                type="button"
                onClick={() => setFilterTab('closed')}
                className={`pb-3 transition-colors ${
                  filterTab === 'closed'
                    ? 'text-petlink-green-700 border-b-2 border-petlink-green-600'
                    : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                Resueltos / Cerrados (
                {
                  myReports.filter(
                    (r) =>
                      (r.estadoPublicacion ?? 'ACTIVO') !== 'ACTIVO' ||
                      r.estadoCaso === 'REUNIDA_CON_SU_FAMILIA'
                  ).length
                }
                )
              </button>
            </div>

            {isLoading ? (
              <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center text-sm text-gray-500">
                Cargando tus reportes...
              </div>
            ) : filteredReports.length === 0 ? (
              <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center space-y-3">
                <PawPrint className="w-10 h-10 text-gray-300 mx-auto" />
                <h2 className="text-lg font-bold text-gray-800">
                  {myReports.length === 0
                    ? 'Aún no has creado ningún reporte'
                    : 'No tienes reportes en esta categoría'}
                </h2>
                <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto">
                  {myReports.length === 0
                    ? 'Si perdiste a tu mascota o encontraste a un animal extraviado, publica un reporte para activar la búsqueda comunitaria en el mapa.'
                    : 'Cambia de pestaña para consultar el resto de tus reportes registrados.'}
                </p>
                {myReports.length === 0 && (
                  <button
                    type="button"
                    onClick={onOpenReportModal}
                    className="px-5 py-2.5 bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors"
                  >
                    Publicar mi primer reporte
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {filteredReports.map((report) => {
                  const tipoOriginal =
                    report.tipoReporte ?? (report.kind === 'lost' ? 'PERDIDA' : 'ENCONTRADA');
                  const estadoCaso: ReportCaseStatus =
                    report.estadoCaso ?? (tipoOriginal === 'PERDIDA' ? 'PERDIDA' : 'ENCONTRADA');
                  const estadoPublicacion: ReportPublicationStatus =
                    report.estadoPublicacion ?? 'ACTIVO';

                  const caseBadge = CASE_STATUS_LABELS[estadoCaso] ?? CASE_STATUS_LABELS.PERDIDA;
                  const pubBadge =
                    PUBLICATION_STATUS_LABELS[estadoPublicacion] ??
                    PUBLICATION_STATUS_LABELS.ACTIVO;

                  const canManage =
                    estadoPublicacion === 'ACTIVO' &&
                    estadoCaso !== 'REUNIDA_CON_SU_FAMILIA';

                  const isConfirming = confirmingReportId === report.id;
                  const isBusy = submittingId === report.id;

                  return (
                    <article
                      key={report.id}
                      className="bg-white rounded-3xl border border-gray-200/90 p-5 shadow-xs hover:shadow-sm transition-all flex flex-col md:flex-row gap-5"
                    >
                      {/* Fotografía del reporte */}
                      <div className="relative w-full md:w-48 h-40 md:h-auto aspect-[16/10] md:aspect-auto rounded-2xl overflow-hidden bg-gray-100 shrink-0">
                        <img
                          src={report.imageUrl}
                          alt={report.name}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                        <span
                          className={`absolute top-2.5 left-2.5 text-[10px] font-extrabold px-2.5 py-0.5 rounded-md uppercase tracking-wider shadow-xs ${
                            estadoCaso === 'ENCONTRADA' ||
                            estadoCaso === 'REUNIDA_CON_SU_FAMILIA' ||
                            tipoOriginal === 'ENCONTRADA'
                              ? 'bg-[#DCFCE7] text-[#166534]'
                              : 'bg-[#FEF3C7] text-[#78350F]'
                          }`}
                        >
                          {estadoCaso === 'ENCONTRADA' ||
                          estadoCaso === 'REUNIDA_CON_SU_FAMILIA' ||
                          tipoOriginal === 'ENCONTRADA'
                            ? 'Reporte: Encontrada'
                            : 'Reporte: Perdida'}
                        </span>
                      </div>

                      {/* Datos y acciones */}
                      <div className="flex-1 min-w-0 flex flex-col justify-between space-y-4">
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-xl font-bold text-gray-900">
                                  {report.name}
                                </h3>
                                <span className="text-xs font-semibold px-2.5 py-0.5 bg-gray-100 text-gray-700 rounded-full">
                                  {report.species}
                                </span>
                              </div>
                            </div>

                            {/* Píldoras de estadoCaso y estadoPublicacion */}
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border uppercase tracking-wide ${caseBadge.style}`}
                              >
                                {caseBadge.label}
                              </span>
                              <span
                                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${pubBadge.style}`}
                              >
                                {pubBadge.label}
                              </span>
                            </div>
                          </div>

                          <p className="text-xs sm:text-sm text-gray-700 leading-relaxed">
                            {report.description}
                          </p>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-gray-500 pt-1">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-petlink-green-600 shrink-0" />
                              <span>{report.location}</span>
                            </span>
                            {report.fechaEvento && (
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                                <span>
                                  Fecha del evento:{' '}
                                  {new Date(report.fechaEvento).toLocaleDateString('es-MX')}
                                </span>
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1 text-gray-400">
                              <Clock className="w-3.5 h-3.5 shrink-0" />
                              <span>Publicado: {report.timeAgo}</span>
                            </span>
                          </div>
                        </div>

                        {/* Confirmación integrada antes de cambiar el estado */}
                        {isConfirming && canManage && (
                          <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-2.5 animate-in fade-in">
                            {tipoOriginal === 'PERDIDA' ? (
                              <>
                                <p className="text-xs text-emerald-950 font-medium leading-relaxed">
                                  <strong>¿Confirmas que {report.name} ya se reunió con su familia?</strong>{' '}
                                  El reporte cambiará a estado{' '}
                                  <span className="font-bold">REUNIDA_CON_SU_FAMILIA</span> y su publicación activa se cerrará en el mapa comunitario, conservando su historial y avistamientos.
                                </p>
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void handleResolveReport(
                                        report,
                                        {
                                          estadoCaso: 'REUNIDA_CON_SU_FAMILIA',
                                          estadoPublicacion: 'CERRADO_POR_USUARIO',
                                        },
                                        `¡Nos alegra mucho! "${report.name}" fue marcada como REUNIDA CON SU FAMILIA y el reporte ha quedado cerrado.`
                                      )
                                    }
                                    className="px-3.5 py-1.5 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold shadow-xs disabled:opacity-60 flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>
                                      {isBusy ? 'Guardando...' : 'Sí, confirmar reencuentro'}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => setConfirmingReportId(null)}
                                    className="px-3 py-1.5 rounded-xl bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-xs font-semibold cursor-pointer"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              </>
                            ) : (
                              <>
                                <p className="text-xs text-emerald-950 font-medium leading-relaxed">
                                  <strong>¿Deseas cerrar el reporte de esta mascota encontrada?</strong>{' '}
                                  Elige si la mascota fue entregada a su familia o si deseas cerrar la publicación activa. El reporte dejará de mostrarse como búsqueda activa en el mapa.
                                </p>
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void handleResolveReport(
                                        report,
                                        {
                                          estadoCaso: 'REUNIDA_CON_SU_FAMILIA',
                                          estadoPublicacion: 'CERRADO_POR_USUARIO',
                                        },
                                        `El reporte de "${report.name}" se marcó como REUNIDA CON SU FAMILIA y su publicación fue cerrada.`
                                      )
                                    }
                                    className="px-3.5 py-1.5 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold shadow-xs disabled:opacity-60 flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <Heart className="w-3.5 h-3.5" />
                                    <span>
                                      {isBusy ? 'Guardando...' : 'Entregada a su familia'}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void handleResolveReport(
                                        report,
                                        {
                                          estadoPublicacion: 'CERRADO_POR_USUARIO',
                                        },
                                        `El caso de "${report.name}" fue cerrado correctamente.`
                                      )
                                    }
                                    className="px-3.5 py-1.5 rounded-xl bg-white border border-emerald-300 text-emerald-900 hover:bg-emerald-100/60 text-xs font-bold disabled:opacity-60 flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                                    <span>Cerrar publicación</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => setConfirmingReportId(null)}
                                    className="px-3 py-1.5 rounded-xl bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-xs font-semibold cursor-pointer"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        )}

                        {/* Barra de botones del reporte */}
                        <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onSelectReport(report)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gray-50 hover:bg-gray-100 text-gray-800 border border-gray-200 text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5 text-petlink-green-600" />
                              <span>Ver detalle y avistamientos</span>
                            </button>

                            {canManage &&
                              onSearchAiMatches &&
                              isReportEligibleForAi(report) && (
                                <button
                                  type="button"
                                  onClick={() => onSearchAiMatches(report)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-bold transition-colors cursor-pointer"
                                >
                                  <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                                  <span>Sugerencias IA</span>
                                </button>
                              )}
                          </div>

                          {canManage && !isConfirming && (
                            <button
                              type="button"
                              onClick={() => setConfirmingReportId(report.id)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold transition-colors shadow-xs cursor-pointer"
                            >
                              {tipoOriginal === 'PERDIDA' ? (
                                <>
                                  <Heart className="w-3.5 h-3.5" />
                                  <span>Marcar como reunida con su familia</span>
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Cerrar caso resuelto</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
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
