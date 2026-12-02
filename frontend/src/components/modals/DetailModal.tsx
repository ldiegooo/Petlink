import { useEffect, useState } from 'react';
import { X, MapPin, Clock, Info, Eye, CheckCircle2, XCircle, Sparkles } from 'lucide-react';
import { PetReport } from '../../types/report';
import { Sighting, SightingStatus } from '../../types/sighting';
import { fetchSightingsByReport } from '../../services/sightingsService';
import { isReportEligibleForAi } from '../../services/aiService';
import { SightingModal } from './SightingModal';

const SIGHTING_STATUS_BADGE: Record<
  SightingStatus,
  { label: string; className: string }
> = {
  PENDIENTE: {
    label: 'Pendiente de validación',
    className: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  VALIDADO: {
    label: 'Validado',
    className: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  DESCARTADO: {
    label: 'Descartado',
    className: 'bg-rose-100 text-rose-800 border-rose-200',
  },
};

interface DetailModalProps {
  report: PetReport | null;
  onClose: () => void;
  onHaveInfo?: (report: PetReport) => void;
  onSightingCreated?: (sighting: Sighting) => void;
  onSearchAiMatches?: (report: PetReport) => void;
}

export const DetailModal = ({
  report,
  onClose,
  onHaveInfo,
  onSightingCreated,
  onSearchAiMatches,
}: DetailModalProps) => {
  const [isSightingModalOpen, setIsSightingModalOpen] = useState(false);
  const [lastSightingMessage, setLastSightingMessage] = useState<string | null>(null);
  const [reportSightings, setReportSightings] = useState<Sighting[]>([]);
  const [loadingSightings, setLoadingSightings] = useState(false);

  useEffect(() => {
    if (!report) {
      setReportSightings([]);
      return;
    }
    const isMongoId = /^[a-f\d]{24}$/i.test(report.id);
    if (!isMongoId) {
      setReportSightings([]);
      return;
    }
    let active = true;
    setLoadingSightings(true);
    fetchSightingsByReport(report.id)
      .then((items) => {
        if (active) setReportSightings(items);
      })
      .finally(() => {
        if (active) setLoadingSightings(false);
      });
    return () => {
      active = false;
    };
  }, [report]);

  if (!report) return null;

  const handleSightingSuccess = (sighting: Sighting) => {
    setLastSightingMessage(
      `¡Avistamiento de ${report.name} publicado con éxito! Quedó registrado en estado PENDIENTE de validación.`
    );
    setReportSightings((prev) => [sighting, ...prev]);
    if (onSightingCreated) {
      onSightingCreated(sighting);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
        onClick={onClose}
      >
        <div
          className="bg-white rounded-3xl max-w-lg w-full max-h-[88vh] overflow-y-auto shadow-2xl relative my-auto"
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Close Button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-white/90 hover:bg-white shadow-md flex items-center justify-center text-gray-700 transition-colors"
            aria-label="Cerrar ventana"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Modal Image */}
          <div className="relative aspect-[16/10] w-full bg-gray-100">
            <img
              src={report.imageUrl}
              alt={report.name}
              className="w-full h-full object-cover"
            />
            <div className="absolute bottom-3 left-4">
              <span
                className={`inline-block text-xs font-extrabold px-3 py-1 rounded-md tracking-wider uppercase shadow-md ${
                  report.badge === 'SE BUSCA'
                    ? 'bg-[#FEF3C7] text-[#78350F]'
                    : report.badge === 'AVISTAMIENTO'
                    ? 'bg-blue-100 text-blue-900'
                    : 'bg-[#DCFCE7] text-[#166534]'
                }`}
              >
                {report.badge}
              </span>
            </div>
          </div>

          {/* Modal Content */}
          <div className="p-6 sm:p-7 space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-gray-900">
                  {report.name}
                </h2>
                <span className="text-xs font-semibold px-2.5 py-1 bg-gray-100 text-gray-700 rounded-full">
                  {report.species}
                </span>
              </div>
              <p className="text-sm text-gray-600 mt-2 leading-relaxed">
                {report.description}
              </p>
            </div>

            {/* Metadata badges */}
            <div className="flex flex-wrap gap-2 pt-1">
              {report.traits.map((trait) => (
                <span
                  key={trait}
                  className="text-xs font-medium bg-emerald-50 text-emerald-800 px-2.5 py-1 rounded-lg border border-emerald-100"
                >
                  {trait}
                </span>
              ))}
            </div>

            {/* Location & Time */}
            <div className="pt-2 border-t border-gray-100 flex flex-col gap-2 text-xs text-gray-600">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-petlink-green-600 shrink-0" />
                <span>{report.location}</span>
              </div>
              <div className="flex items-center gap-2 text-gray-400">
                <Clock className="w-4 h-4 shrink-0" />
                <span>{report.timeAgo}</span>
              </div>
            </div>

            {/* Notice box */}
            <div className="bg-gray-50 border border-gray-200/80 rounded-xl p-3 flex items-start gap-2.5 text-xs text-gray-600">
              <Info className="w-4 h-4 text-gray-500 shrink-0 mt-0.5" />
              <span>
                Ubicación aproximada. Si viste a este animal, registra un avistamiento para aportar coordenadas y fotografía sin exponer datos personales.
              </span>
            </div>

            {/* Avistamientos comunitarios públicos anonimizados (RF-26, RF-27, RB-10) */}
            {(loadingSightings || reportSightings.length > 0) && (
              <div className="pt-2 border-t border-gray-100 space-y-2.5">
                <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-petlink-green-600" />
                  <span>Avistamientos reportados ({reportSightings.length})</span>
                </h3>
                {loadingSightings ? (
                  <p className="text-xs text-gray-500">Consultando avistamientos...</p>
                ) : (
                  <ul className="space-y-2 max-h-44 overflow-y-auto pr-1">
                    {reportSightings.map((s) => {
                      const badge = SIGHTING_STATUS_BADGE[s.estadoRevision] ?? SIGHTING_STATUS_BADGE.PENDIENTE;
                      const approxCoords = s.ubicacionAproximada?.coordinates ?? s.ubicacion?.coordinates;
                      return (
                        <li
                          key={s.id}
                          className="p-2.5 rounded-xl bg-gray-50 border border-gray-200/80 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] text-gray-500">
                              {new Date(s.eventDate).toLocaleDateString('es-MX')}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full border uppercase ${badge.className}`}
                            >
                              {s.estadoRevision === 'VALIDADO' && <CheckCircle2 className="w-3 h-3" />}
                              {s.estadoRevision === 'DESCARTADO' && <XCircle className="w-3 h-3" />}
                              <span>{badge.label}</span>
                            </span>
                          </div>
                          <p className="text-gray-800 font-medium">{s.observacion}</p>
                          {s.caracteristicasObservadas && (
                            <p className="text-[11px] text-gray-600">
                              Rasgos: {s.caracteristicasObservadas}
                            </p>
                          )}
                          {Array.isArray(approxCoords) && approxCoords.length === 2 && (
                            <p className="text-[11px] text-gray-500">
                              Zona aprox.: {approxCoords[1].toFixed(2)}, {approxCoords[0].toFixed(2)}
                            </p>
                          )}
                          {s.observacionesRevision && (
                            <p className="text-[11px] text-emerald-800 bg-emerald-50/70 border border-emerald-100 rounded-lg px-2 py-1">
                              Revisión administrativa: {s.observacionesRevision}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}

            {lastSightingMessage && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-800 font-semibold">
                {lastSightingMessage}
              </div>
            )}

            {/* Action buttons (RF-26: Reportar avistamiento vinculado a este reporte si sigue ACTIVO) */}
            <div className="pt-2 space-y-2">
              {report.estadoCaso === 'REUNIDA_CON_SU_FAMILIA' ||
              (report.estadoPublicacion && report.estadoPublicacion !== 'ACTIVO') ? (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    {report.estadoCaso === 'REUNIDA_CON_SU_FAMILIA'
                      ? 'Esta mascota ya se reunió con su familia. El reporte está cerrado y no admite nuevos avistamientos ni sugerencias de IA.'
                      : 'Este reporte se encuentra cerrado y no recibe nuevos avistamientos ni sugerencias de IA.'}
                  </span>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setIsSightingModalOpen(true)}
                    className="w-full bg-petlink-green-600 hover:bg-petlink-green-700 text-white font-semibold py-3 rounded-xl transition-colors shadow-sm flex items-center justify-center gap-2 text-sm"
                  >
                    <Eye className="w-4 h-4" />
                    <span>Reportar avistamiento de {report.name}</span>
                  </button>

                  {onSearchAiMatches && isReportEligibleForAi(report) && (
                    <button
                      type="button"
                      onClick={() => onSearchAiMatches(report)}
                      className="w-full bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold py-2.5 rounded-xl transition-colors flex items-center justify-center gap-2 text-xs"
                    >
                      <Sparkles className="w-4 h-4 text-indigo-600" />
                      <span>Buscar coincidencias con IA (orientativo)</span>
                    </button>
                  )}

                  {onHaveInfo && (
                    <button
                      type="button"
                      onClick={() => onHaveInfo(report)}
                      className="w-full bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium py-2.5 rounded-xl transition-colors text-xs text-center"
                    >
                      Canal de contacto directo
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modal de Registro de Avistamiento vinculado (RF-26) */}
      <SightingModal
        report={report}
        isOpen={isSightingModalOpen}
        onClose={() => setIsSightingModalOpen(false)}
        onSightingCreated={handleSightingSuccess}
      />
    </>
  );
};
