import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  Calendar,
  Info,
  Loader2,
  Lock,
  UserX,
  X,
} from 'lucide-react';
import type { UnlawfulRemovalReporterStatus } from '../../types/moderation';
import {
  MODERATION_LIMITS,
  ModerationApiError,
  createUnlawfulRemovalReport,
  submitWithUploadedEvidences,
  validateUnlawfulRemovalDetails,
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

interface UnlawfulRemovalModalProps {
  isOpen: boolean;
  ownerUid?: string;
  onClose: () => void;
  onCreated: (created: UnlawfulRemovalReporterStatus) => void;
}

/**
 * Modal ciudadano para denuncias confidenciales por retiro o traslado indebido
 * (RF-30, RB-26, Decisión Pendiente 2 ERS 2.2).
 * Reutiliza `EvidencePicker`, `ModerationLocationField` y `moderationFormUtils`.
 */
export const UnlawfulRemovalModal = ({
  isOpen,
  ownerUid,
  onClose,
  onCreated,
}: UnlawfulRemovalModalProps) => {
  const [accusedDescription, setAccusedDescription] = useState('');
  const [accusedUserId, setAccusedUserId] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [fechaEvento, setFechaEvento] = useState(() =>
    toLocalDateTimeInputValue()
  );
  const [position, setPosition] = useState<[number, number] | null>(null);
  const [referencia, setReferencia] = useState('');
  const [files, setFiles] = useState<File[]>([]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] = useState<string[]>([]);
  const scrollBodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setAccusedDescription('');
    setAccusedUserId('');
    setDescripcion('');
    setFechaEvento(toLocalDateTimeInputValue());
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
  const accusedDescLen = accusedDescription.trim().length;
  const accusedIdLen = accusedUserId.trim().length;
  const descriptionLen = descripcion.trim().length;

  const scrollFormToTop = () => {
    scrollBodyRef.current?.scrollTo?.({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorMessage(null);
    setErrorDetails([]);

    const trimmedAccusedId = accusedUserId.trim();
    if (trimmedAccusedId && /\s/.test(trimmedAccusedId)) {
      setErrorMessage(
        'La referencia opcional de usuario señalado no debe contener espacios.'
      );
      scrollFormToTop();
      return;
    }

    if (!fechaEvento.trim()) {
      setErrorMessage('La fecha y hora del evento son obligatorias.');
      scrollFormToTop();
      return;
    }

    if (!position) {
      setErrorMessage(
        'Debes seleccionar en el mapa la ubicación donde ocurrió el retiro o traslado indebido.'
      );
      scrollFormToTop();
      return;
    }

    if (
      files.length < MODERATION_LIMITS.minEvidences ||
      files.length > MODERATION_LIMITS.maxEvidences
    ) {
      setErrorMessage(
        `Debes adjuntar entre ${MODERATION_LIMITS.minEvidences} y ${MODERATION_LIMITS.maxEvidences} evidencias para registrar la denuncia.`
      );
      scrollFormToTop();
      return;
    }

    let validatedDetails: ReturnType<typeof validateUnlawfulRemovalDetails>;
    try {
      validatedDetails = validateUnlawfulRemovalDetails({
        personaSenalada: {
          descripcion: accusedDescription,
          usuarioId: trimmedAccusedId || undefined,
        },
        descripcion,
        fechaEvento: localDateTimeInputToIso(fechaEvento),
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
            : 'Revisa los campos de la denuncia antes de enviar.'
        );
      }
      scrollFormToTop();
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await submitWithUploadedEvidences({
        files,
        upload: (file) => uploadModerationEvidence(file, ownerUid),
        cleanup: removeOwnObjects,
        submit: (evidencias) =>
          createUnlawfulRemovalReport(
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
            : 'No se pudo registrar la denuncia por retiro indebido.'
        );
      }
      scrollFormToTop();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-6 animate-in fade-in"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        className="bg-white rounded-3xl max-w-2xl w-full max-h-[calc(100dvh-1.25rem)] sm:max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl relative border border-gray-100"
        role="dialog"
        aria-modal="true"
        aria-labelledby="unlawful-removal-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onClose}
          className="absolute top-4 right-4 z-20 w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center transition-colors disabled:opacity-40"
          aria-label="Cerrar formulario de denuncia por retiro indebido"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="px-5 sm:px-7 pt-5 sm:pt-6 pb-4 border-b border-gray-100 bg-indigo-50/50 shrink-0">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200 mb-2">
            <Lock className="w-3.5 h-3.5" />
            <span>Canal Confidencial · Retiro Indebido</span>
          </div>
          <h2
            id="unlawful-removal-modal-title"
            className="text-xl sm:text-2xl font-extrabold text-gray-900 pr-10"
          >
            Registrar denuncia por retiro indebido
          </h2>
          <p className="text-xs sm:text-sm text-gray-600 mt-1">
            Esta información es estrictamente confidencial para uso de la Administración Central de PETLINK.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex flex-col flex-1 min-h-0 overflow-hidden"
          noValidate
        >
          <div
            ref={scrollBodyRef}
            className="p-5 sm:p-7 space-y-5 flex-1 min-h-0 overflow-y-auto overscroll-contain"
          >
          <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 text-xs text-indigo-950 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Tras enviar la denuncia solo podrás consultar su estado general (<strong>RECIBIDA</strong>, <strong>PENDIENTE</strong> o <strong>EN_REVISION</strong>) y fechas, sin exponer datos de terceros ni emitir dictámenes legales definitivos.
            </p>
          </div>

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

          {/* Persona señalada: descripción obligatoria */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="unlawful-accused-description"
                className="text-xs font-bold text-gray-800"
              >
                Descripción o referencia de la persona señalada *
              </label>
              <span className="text-[11px] text-gray-500">
                {accusedDescLen}/{MODERATION_LIMITS.accusedDescriptionMax}
              </span>
            </div>
            <textarea
              id="unlawful-accused-description"
              rows={3}
              required
              maxLength={MODERATION_LIMITS.accusedDescriptionMax}
              disabled={isSubmitting}
              value={accusedDescription}
              onChange={(e) => setAccusedDescription(e.target.value)}
              placeholder="Describe a la persona, vehículo, perfil o contexto de quien realizó el retiro o traslado sin autorización..."
              className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-gray-50 focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none resize-y"
            />
          </div>

          {/* Persona señalada: usuarioId opcional */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="unlawful-accused-user-id"
                className="text-xs font-bold text-gray-800"
              >
                Identificador de usuario en PETLINK (opcional)
              </label>
              <span className="text-[11px] text-gray-500">
                {accusedIdLen}/{MODERATION_LIMITS.accusedUserIdMax}
              </span>
            </div>
            <input
              id="unlawful-accused-user-id"
              type="text"
              maxLength={MODERATION_LIMITS.accusedUserIdMax}
              disabled={isSubmitting}
              value={accusedUserId}
              onChange={(e) => setAccusedUserId(e.target.value)}
              placeholder="Solo si conoces el ID o referencia de cuenta (opcional)"
              className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-gray-50 focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          {/* Descripción de los hechos */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="unlawful-description"
                className="text-xs font-bold text-gray-800"
              >
                Descripción del hecho *
              </label>
              <span className="text-[11px] text-gray-500">
                {descriptionLen}/{MODERATION_LIMITS.unlawfulDescriptionMax}
              </span>
            </div>
            <textarea
              id="unlawful-description"
              rows={4}
              required
              maxLength={MODERATION_LIMITS.unlawfulDescriptionMax}
              disabled={isSubmitting}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Explica qué mascota fue retirada, en qué circunstancias ocurrió el traslado indebido y qué elementos respaldan la denuncia..."
              className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-gray-50 focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none resize-y"
            />
          </div>

          {/* Fecha obligatoria del evento */}
          <div className="space-y-1.5">
            <label
              htmlFor="unlawful-event-date"
              className="text-xs font-bold text-gray-800 flex items-center gap-1.5"
            >
              <Calendar className="w-3.5 h-3.5 text-indigo-600" />
              <span>Fecha y hora del evento *</span>
            </label>
            <input
              id="unlawful-event-date"
              type="datetime-local"
              required
              max={maxDateTime}
              disabled={isSubmitting}
              value={fechaEvento}
              onChange={(e) => setFechaEvento(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-gray-50 focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          {/* Ubicación reutilizando ModerationLocationField */}
          <ModerationLocationField
            position={position}
            onChange={setPosition}
            referencia={referencia}
            onReferenciaChange={setReferencia}
            disabled={isSubmitting}
            idPrefix="unlawful"
          />

          {/* Evidencias reutilizando EvidencePicker */}
          <EvidencePicker
            files={files}
            onChange={setFiles}
            disabled={isSubmitting}
            inputId="unlawful-evidences-input"
          />
          </div>

          <div className="px-5 sm:px-7 py-3.5 sm:py-4 border-t border-gray-200 bg-gray-50/90 shrink-0 flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 sm:gap-3">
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
              disabled={isSubmitting}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm transition-colors disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Subiendo evidencias y enviando...</span>
                </>
              ) : (
                <>
                  <UserX className="w-4 h-4" />
                  <span>Enviar denuncia confidencial</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
