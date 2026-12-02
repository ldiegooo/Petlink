import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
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
} from '../../services/moderationService';
import {
  removeOwnObjects,
  uploadModerationEvidence,
} from '../../services/photoUploadService';
import { EvidencePicker } from './EvidencePicker';
import { ModerationLocationField } from './ModerationLocationField';
import {
  toLocalDateTimeInputValue,
  validateAbuseReportFormInput,
  type AbuseReportFormFieldErrors,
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
 * Modal ciudadano para registrar denuncias de maltrato animal.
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
  const [fieldErrors, setFieldErrors] = useState<AbuseReportFormFieldErrors>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] = useState<string[]>([]);
  const [submittedReport, setSubmittedReport] =
    useState<AbuseReportRecord | null>(null);

  const submittingRef = useRef(false);
  const scrollBodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    submittingRef.current = false;
    setTipoSituacion('');
    setDescripcion('');
    setFechaReporte(toLocalDateTimeInputValue());
    setPosition(null);
    setReferencia('');
    setFiles([]);
    setIsSubmitting(false);
    setFieldErrors({});
    setErrorMessage(null);
    setErrorDetails([]);
    setSubmittedReport(null);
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

  const scrollFormToTop = () => {
    scrollBodyRef.current?.scrollTo?.({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || isSubmitting) return;

    setErrorMessage(null);
    setErrorDetails([]);

    const validation = validateAbuseReportFormInput({
      descripcion,
      tipoSituacion,
      fechaReporte,
      position,
      referencia,
      filesCount: files.length,
    });

    if (!validation.ok) {
      setFieldErrors(validation.fieldErrors);
      setErrorMessage(validation.errorMessage);
      setErrorDetails(validation.errorDetails);
      scrollFormToTop();
      return;
    }

    setFieldErrors({});
    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const created = await submitWithUploadedEvidences({
        files,
        upload: (file) => uploadModerationEvidence(file, ownerUid),
        cleanup: removeOwnObjects,
        submit: (evidencias) =>
          createAbuseReport(
            {
              ...validation.details,
              evidencias,
            },
            ownerUid ? { ownerUid } : {}
          ),
      });
      setSubmittedReport(created);
      onCreated(created);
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
      scrollFormToTop();
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const submittedFolio = submittedReport
    ? String(submittedReport._id ?? submittedReport.id ?? '').slice(-8)
    : '';

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-6 animate-in fade-in"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] max-h-[calc(100dvh-1.25rem)] sm:max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl relative border border-gray-100"
        role="dialog"
        aria-modal="true"
        aria-labelledby="abuse-report-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onClose}
          className="absolute top-4 right-4 z-20 w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center transition-colors disabled:opacity-40"
          aria-label="Cerrar formulario de denuncia de maltrato"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="px-5 sm:px-7 pt-5 sm:pt-6 pb-4 border-b border-gray-100 bg-rose-50/50 shrink-0">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-200 mb-2">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Denuncia de Maltrato Animal</span>
          </div>
          <h2
            id="abuse-report-modal-title"
            className="text-xl sm:text-2xl font-extrabold text-gray-900 pr-10"
          >
            {submittedReport
              ? 'Denuncia registrada'
              : 'Registrar denuncia de maltrato'}
          </h2>
          <p className="text-xs sm:text-sm text-gray-600 mt-1">
            {submittedReport
              ? 'La Administración Central de PETLINK recibió tu reporte con sus evidencias.'
              : 'Tu denuncia será revisada por la Administración Central de PETLINK. Adjunta ubicación y al menos una evidencia visual.'}
          </p>
        </div>

        {submittedReport ? (
          <>
            <div className="p-6 sm:p-8 flex-1 min-h-0 overflow-y-auto text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 border-2 border-emerald-200 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-2 max-w-md mx-auto">
                <h3 className="text-lg sm:text-xl font-extrabold text-gray-900">
                  ¡Denuncia enviada correctamente!
                </h3>
                <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                  Tu denuncia de maltrato animal quedó registrada en estado{' '}
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                    Pendiente
                  </span>{' '}
                  para revisión administrativa.
                </p>
                {submittedFolio && (
                  <p className="text-xs text-gray-500 pt-1">
                    Folio de registro:{' '}
                    <code className="font-mono font-bold text-gray-800 bg-gray-100 px-2 py-0.5 rounded">
                      #{submittedFolio}
                    </code>
                  </p>
                )}
              </div>
            </div>

            <div className="px-5 sm:px-7 py-3.5 sm:py-4 border-t border-gray-200 bg-gray-50/80 shrink-0 flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white font-bold text-xs shadow-sm transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Ver mis denuncias</span>
              </button>
            </div>
          </>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="flex flex-col flex-1 min-h-0 overflow-hidden"
            noValidate
          >
            <div
              ref={scrollBodyRef}
              className="p-5 sm:p-7 space-y-5 flex-1 min-h-0 overflow-y-auto overscroll-contain"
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
                  aria-invalid={Boolean(fieldErrors.tipoSituacion)}
                  value={tipoSituacion}
                  onChange={(e) => {
                    setTipoSituacion(e.target.value);
                    if (fieldErrors.tipoSituacion) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        tipoSituacion: undefined,
                      }));
                    }
                  }}
                  placeholder="Ej. Abandono, negligencia o maltrato físico"
                  className={`w-full px-3.5 py-2.5 text-sm border rounded-xl bg-gray-50 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none ${
                    fieldErrors.tipoSituacion
                      ? 'border-rose-400 ring-1 ring-rose-200'
                      : 'border-gray-200'
                  }`}
                />
                {fieldErrors.tipoSituacion && (
                  <p className="text-[11px] text-rose-700 font-medium">
                    {fieldErrors.tipoSituacion}
                  </p>
                )}
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {SITUATION_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => {
                        setTipoSituacion(preset);
                        if (fieldErrors.tipoSituacion) {
                          setFieldErrors((prev) => ({
                            ...prev,
                            tipoSituacion: undefined,
                          }));
                        }
                      }}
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
                  aria-invalid={Boolean(fieldErrors.descripcion)}
                  value={descripcion}
                  onChange={(e) => {
                    setDescripcion(e.target.value);
                    if (fieldErrors.descripcion) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        descripcion: undefined,
                      }));
                    }
                  }}
                  placeholder="Describe detalladamente la situación observada, estado del animal, frecuencia o riesgos inmediatos..."
                  className={`w-full px-3.5 py-2.5 text-sm border rounded-xl bg-gray-50 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none resize-y ${
                    fieldErrors.descripcion
                      ? 'border-rose-400 ring-1 ring-rose-200'
                      : 'border-gray-200'
                  }`}
                />
                {fieldErrors.descripcion && (
                  <p className="text-[11px] text-rose-700 font-medium">
                    {fieldErrors.descripcion}
                  </p>
                )}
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
                  aria-invalid={Boolean(fieldErrors.fechaReporte)}
                  value={fechaReporte}
                  onChange={(e) => {
                    setFechaReporte(e.target.value);
                    if (fieldErrors.fechaReporte) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        fechaReporte: undefined,
                      }));
                    }
                  }}
                  className={`w-full px-3.5 py-2.5 text-sm border rounded-xl bg-gray-50 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none ${
                    fieldErrors.fechaReporte
                      ? 'border-rose-400 ring-1 ring-rose-200'
                      : 'border-gray-200'
                  }`}
                />
                {fieldErrors.fechaReporte && (
                  <p className="text-[11px] text-rose-700 font-medium">
                    {fieldErrors.fechaReporte}
                  </p>
                )}
              </div>

              {/* Ubicación reutilizando ModerationLocationField */}
              <div className="space-y-1.5">
                <ModerationLocationField
                  position={position}
                  onChange={(nextPos) => {
                    setPosition(nextPos);
                    if (fieldErrors.ubicacion) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        ubicacion: undefined,
                      }));
                    }
                  }}
                  referencia={referencia}
                  onReferenciaChange={setReferencia}
                  disabled={isSubmitting}
                  idPrefix="abuse"
                />
                {fieldErrors.ubicacion && (
                  <p className="text-[11px] text-rose-700 font-medium">
                    {fieldErrors.ubicacion}
                  </p>
                )}
              </div>

              {/* Evidencias reutilizando EvidencePicker */}
              <div className="space-y-1.5">
                <EvidencePicker
                  files={files}
                  onChange={(nextFiles) => {
                    setFiles(nextFiles);
                    if (
                      fieldErrors.evidencias &&
                      nextFiles.length >= MODERATION_LIMITS.minEvidences &&
                      nextFiles.length <= MODERATION_LIMITS.maxEvidences
                    ) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        evidencias: undefined,
                      }));
                    }
                  }}
                  disabled={isSubmitting}
                  inputId="abuse-evidences-input"
                />
                {fieldErrors.evidencias && (
                  <p className="text-[11px] text-rose-700 font-medium">
                    {fieldErrors.evidencias}
                  </p>
                )}
              </div>

              <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200 text-[11px] text-amber-950 flex items-start gap-2">
                <FileWarning className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  En casos de peligro inmediato para la vida del animal o de personas, contacta también a los servicios locales de emergencia o control animal de tu municipio.
                </span>
              </div>
            </div>

            {/* Pie fijo siempre accesible en escritorio y móvil */}
            <div className="px-5 sm:px-7 py-3.5 sm:py-4 border-t border-gray-200 bg-gray-50/90 shrink-0 space-y-2">
              {isSubmitting && (
                <p
                  role="status"
                  aria-live="polite"
                  className="text-[11px] font-medium text-rose-800 flex items-center justify-end gap-1.5"
                >
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  <span>
                    Subiendo evidencias seguras y registrando tu denuncia...
                  </span>
                </p>
              )}

              <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 sm:gap-3">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={onClose}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  data-testid="submit-abuse-report-btn"
                  disabled={isSubmitting}
                  aria-busy={isSubmitting}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-sm transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      <span>Enviando denuncia...</span>
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="w-4 h-4 shrink-0" />
                      <span>Enviar denuncia</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
