import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  Calendar,
  FileWarning,
  Loader2,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { AbuseReportRecord } from '../../types/moderation';
import {
  MODERATION_LIMITS,
  ModerationApiError,
  createAbuseReport,
  submitWithUploadedEvidences,
  validateAbuseReportDetails,
} from '../../services/moderationService';
import {
  removeOwnObjects,
  uploadModerationEvidence,
} from '../../services/photoUploadService';
import { EvidencePicker } from './EvidencePicker';
import { ModerationLocationField } from './ModerationLocationField';
import {
  localDateTimeInputToIso,
  toLocalDateTimeInputValue,
} from './moderationFormUtils';

interface AbuseReportModalProps {
  isOpen: boolean;
  ownerUid?: string;
  onClose: () => void;
  onCreated: (created: AbuseReportRecord) => void;
}

const SITUATION_PRESETS = [
  'Abandono en vía pública',
  'Maltrato físico o negligencia grave',
  'Falta de alimento, agua o resguardo',
  'Animal lesionado en riesgo',
];

/**
 * Modal ciudadano para registrar denuncias de maltrato animal (RF-22).
 * Reutiliza `EvidencePicker`, `ModerationLocationField` y `moderationFormUtils`.
 */
export const AbuseReportModal = ({
  isOpen,
  ownerUid,
  onClose,
  onCreated,
}: AbuseReportModalProps) => {
  const [tipoSituacion, setTipoSituacion] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [fechaReporte, setFechaReporte] = useState(() =>
    toLocalDateTimeInputValue()
  );
  const [position, setPosition] = useState<[number, number] | null>(null);
  const [referencia, setReferencia] = useState('');
  const [files, setFiles] = useState<File[]>([]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] = useState<string[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    setTipoSituacion('');
    setDescripcion('');
    setFechaReporte(toLocalDateTimeInputValue());
    setPosition(null);
    setReferencia('');
    setFiles([]);
    setIsSubmitting(false);
    setErrorMessage(null);
    setErrorDetails([]);
  }, [isOpen]);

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

  const maxDateTime = toLocalDateTimeInputValue();
  const descriptionLen = descripcion.trim().length;
  const situationLen = tipoSituacion.trim().length;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorMessage(null);
    setErrorDetails([]);

    if (!position) {
      setErrorMessage(
        'Debes seleccionar en el mapa el punto aproximado donde ocurrieron los hechos.'
      );
      return;
    }

    if (
      files.length < MODERATION_LIMITS.minEvidences ||
      files.length > MODERATION_LIMITS.maxEvidences
    ) {
      setErrorMessage(
        `Debes adjuntar entre ${MODERATION_LIMITS.minEvidences} y ${MODERATION_LIMITS.maxEvidences} evidencias fotográficas.`
      );
      return;
    }

    let validatedDetails: ReturnType<typeof validateAbuseReportDetails>;
    try {
      validatedDetails = validateAbuseReportDetails({
        descripcion,
        tipoSituacion: tipoSituacion.trim() || undefined,
        fechaReporte: fechaReporte
          ? localDateTimeInputToIso(fechaReporte)
          : undefined,
        ubicacion: {
          type: 'Point',
          // Conversión obligatoria Leaflet [lat, lng] -> GeoJSON [lng, lat]
          coordinates: [position[1], position[0]],
          referencia: referencia.trim() || undefined,
        },
      });
    } catch (err) {
      if (err instanceof ModerationApiError) {
        setErrorMessage(err.message);
        setErrorDetails(err.details);
      } else {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Revisa los datos de la denuncia antes de enviar.'
        );
      }
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await submitWithUploadedEvidences({
        files,
        upload: (file) => uploadModerationEvidence(file, ownerUid),
        cleanup: removeOwnObjects,
        submit: (evidencias) =>
          createAbuseReport(
            {
              ...validatedDetails,
              evidencias,
            },
            ownerUid ? { ownerUid } : {}
          ),
      });
      onCreated(created);
      onClose();
    } catch (err) {
      if (err instanceof ModerationApiError) {
        setErrorMessage(err.message);
        setErrorDetails(err.details);
      } else {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'No se pudo registrar la denuncia de maltrato.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-xs flex p-3 sm:p-6 overflow-y-auto overscroll-contain animate-in fade-in"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        className="bg-white rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl relative m-auto my-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby="abuse-report-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onClose}
          className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center transition-colors disabled:opacity-40"
          aria-label="Cerrar formulario de denuncia de maltrato"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="px-6 sm:px-7 pt-6 pb-4 border-b border-gray-100 bg-rose-50/50">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-200 mb-2">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Denuncia de Maltrato Animal (RF-22)</span>
          </div>
          <h2
            id="abuse-report-modal-title"
            className="text-xl sm:text-2xl font-extrabold text-gray-900 pr-10"
          >
            Registrar denuncia de maltrato
          </h2>
          <p className="text-xs sm:text-sm text-gray-600 mt-1">
            Tu denuncia será revisada por la Administración Central de PETLINK. Adjunta ubicación y al menos una evidencia visual.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-6 sm:p-7 space-y-5 max-h-[75vh] overflow-y-auto"
          noValidate
        >
          {errorMessage && (
            <div
              className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-1.5"
              role="alert"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span className="font-semibold">{errorMessage}</span>
              </div>
              {errorDetails.length > 1 && (
                <ul className="list-disc pl-6 space-y-0.5 text-[11px]">
                  {errorDetails.map((detail, i) => (
                    <li key={`${detail}-${i}`}>{detail}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Tipo de situación (opcional según CreateAbuseReportDto) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="abuse-situation-type"
                className="text-xs font-bold text-gray-800"
              >
                Tipo de situación (opcional)
              </label>
              <span className="text-[11px] text-gray-500">
                {situationLen}/{MODERATION_LIMITS.abuseSituationMax}
              </span>
            </div>
            <input
              id="abuse-situation-type"
              type="text"
              maxLength={MODERATION_LIMITS.abuseSituationMax}
              disabled={isSubmitting}
              value={tipoSituacion}
              onChange={(e) => setTipoSituacion(e.target.value)}
              placeholder="Ej. Abandono, negligencia o maltrato físico"
              className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-gray-50 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
            />
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {SITUATION_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setTipoSituacion(preset)}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-gray-100 hover:bg-rose-50 hover:text-rose-800 text-gray-600 font-medium transition-colors disabled:opacity-50"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Descripción obligatoria */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="abuse-description"
                className="text-xs font-bold text-gray-800"
              >
                Descripción de los hechos *
              </label>
              <span className="text-[11px] text-gray-500">
                {descriptionLen}/{MODERATION_LIMITS.abuseDescriptionMax}
              </span>
            </div>
            <textarea
              id="abuse-description"
              rows={4}
              required
              maxLength={MODERATION_LIMITS.abuseDescriptionMax}
              disabled={isSubmitting}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Describe detalladamente la situación observada, estado del animal, frecuencia o riesgos inmediatos..."
              className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-gray-50 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none resize-y"
            />
          </div>

          {/* Fecha del reporte (opcional, sin fechas futuras) */}
          <div className="space-y-1.5">
            <label
              htmlFor="abuse-date"
              className="text-xs font-bold text-gray-800 flex items-center gap-1.5"
            >
              <Calendar className="w-3.5 h-3.5 text-petlink-green-600" />
              <span>Fecha y hora aproximada del hecho (opcional)</span>
            </label>
            <input
              id="abuse-date"
              type="datetime-local"
              max={maxDateTime}
              disabled={isSubmitting}
              value={fechaReporte}
              onChange={(e) => setFechaReporte(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-gray-50 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
            />
          </div>

          {/* Ubicación reutilizando ModerationLocationField */}
          <ModerationLocationField
            position={position}
            onChange={setPosition}
            referencia={referencia}
            onReferenciaChange={setReferencia}
            disabled={isSubmitting}
            idPrefix="abuse"
          />

          {/* Evidencias reutilizando EvidencePicker */}
          <EvidencePicker
            files={files}
            onChange={setFiles}
            disabled={isSubmitting}
            inputId="abuse-evidences-input"
          />

          <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200 text-[11px] text-amber-950 flex items-start gap-2">
            <FileWarning className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>
              En casos de peligro inmediato para la vida del animal o de personas, contacta también a los servicios locales de emergencia o control animal de tu municipio.
            </span>
          </div>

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
              disabled={isSubmitting}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-sm transition-colors disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Subiendo evidencias y enviando...</span>
                </>
              ) : (
                <>
                  <ShieldAlert className="w-4 h-4" />
                  <span>Enviar denuncia de maltrato</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
