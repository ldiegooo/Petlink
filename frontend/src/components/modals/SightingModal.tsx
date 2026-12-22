import { useState, useEffect, useRef } from 'react';
import type { FormEvent } from 'react';
import {
  X,
  Upload,
  ShieldCheck,
  CheckCircle2,
  Eye,
  MapPin,
  Clock,
  AlertCircle,
  Lock,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PetReport } from '../../types/report';
import { Sighting } from '../../types/sighting';
import { createSighting } from '../../services/sightingsService';
import {
  REPORT_PHOTOS_BUCKET,
  removeOwnObjects,
  uploadReportPhoto,
  validatePhoto,
} from '../../services/photoUploadService';
import { LocationPickerMap } from '../map/LocationPickerMap';
import { DEFAULT_MAP_CENTER } from '../../utils/geoUtils';

interface SightingModalProps {
  report: PetReport | null;
  isOpen: boolean;
  onClose: () => void;
  onRequireAuth?: () => void;
  onSightingCreated?: (sighting: Sighting) => void;
}

export const SightingModal = ({
  report,
  isOpen,
  onClose,
  onRequireAuth,
  onSightingCreated,
}: SightingModalProps) => {
  const { hasRealSession, loading: authLoading } = useAuth();
  const scrollBodyRef = useRef<HTMLDivElement>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [coords, setCoords] = useState<[number, number]>(DEFAULT_MAP_CENTER);
  const [locationReference, setLocationReference] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [observation, setObservation] = useState('');
  const [caracteristicas, setCaracteristicas] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  // Inicializar coordenadas y fecha al abrir el modal con el reporte
  useEffect(() => {
    if (isOpen && report) {
      setIsSuccess(false);
      setSubmitError(null);
      setPhotoFile(null);
      setPhotoPreview(null);
      setPhotoError(null);
      setObservation('');
      setCaracteristicas('');
      setLocationReference('');

      // Fecha/hora local actual en formato YYYY-MM-DDTHH:mm
      const now = new Date();
      const localIso = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
      setEventDate(localIso);

      // Usar coordenadas del reporte si existen, o el centro de Morelia
      if (report.coordinates) {
        setCoords([report.coordinates.lat, report.coordinates.lng]);
      } else {
        setCoords(DEFAULT_MAP_CENTER);
      }
    }
  }, [isOpen, report]);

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

  if (!isOpen || !report) return null;

  const isRealReportId = /^[0-9a-f]{24}$/i.test(report.id);
  const maxDateTime = (() => {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  })();

  const clearPhoto = () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(null);
    setPhotoPreview(null);
    setPhotoError(null);
  };

  const handlePhotoChange = (file: File | undefined) => {
    clearPhoto();
    if (!file) return;
    const invalid = validatePhoto(file);
    if (invalid) {
      setPhotoError(invalid);
      return;
    }
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const scrollFormToTop = () => {
    scrollBodyRef.current?.scrollTo?.({ top: 0, behavior: 'smooth' });
  };

  const reportSubmitError = (msg: string) => {
    setSubmitError(msg);
    scrollFormToTop();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setSubmitError(null);

    if (!hasRealSession) {
      if (onRequireAuth) {
        onClose();
        onRequireAuth();
        return;
      }
      reportSubmitError(
        'Debes iniciar sesión con una cuenta real de PETLINK para publicar un avistamiento.'
      );
      return;
    }

    if (!isRealReportId) {
      reportSubmitError(
        'Este reporte corresponde a una demostración local y no admite avistamientos reales en el servidor.'
      );
      return;
    }

    if (!photoFile) {
      reportSubmitError(
        'Adjunta una fotografía del avistamiento como evidencia.'
      );
      return;
    }

    if (!observation.trim()) {
      reportSubmitError('Por favor describe lo que observaste del animal.');
      return;
    }

    const parsedDate = eventDate ? new Date(eventDate) : new Date();
    if (Number.isNaN(parsedDate.getTime())) {
      reportSubmitError('La fecha y hora del avistamiento no son válidas.');
      return;
    }
    if (parsedDate.getTime() > Date.now() + 5 * 60 * 1000) {
      reportSubmitError('La fecha del avistamiento no puede ser futura.');
      return;
    }

    setIsSubmitting(true);
    let uploadedPath: string | null = null;

    try {
      // 1) Subir la fotografía real a Supabase Storage (sin fallbacks locales ni Unsplash)
      const uploaded = await uploadReportPhoto(photoFile);
      uploadedPath = uploaded.path;

      // 2) Enviar avistamiento al backend real (`POST /api/v1/sightings`)
      const sighting = await createSighting({
        reporteId: report.id,
        observacion: observation.trim(),
        caracteristicasObservadas: caracteristicas.trim() || undefined,
        ubicacion: {
          type: 'Point',
          coordinates: [coords[1], coords[0]], // GeoJSON: [longitud, latitud]
          referencia: locationReference.trim() || undefined,
        },
        eventDate: parsedDate.toISOString(),
        evidencia: [uploaded.url],
      });

      if (onSightingCreated) {
        onSightingCreated(sighting);
      }

      setIsSuccess(true);
    } catch (err: unknown) {
      if (uploadedPath) {
        try {
          await removeOwnObjects([`${REPORT_PHOTOS_BUCKET}/${uploadedPath}`]);
        } catch (cleanupErr) {
          console.warn(
            'PETLINK: no se pudo limpiar la foto del avistamiento fallido:',
            cleanupErr
          );
        }
      }
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo registrar el avistamiento en el servidor.';
      reportSubmitError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-in fade-in"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        className="bg-white rounded-3xl max-w-xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl relative my-auto"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onClose}
          className="absolute top-4 right-4 z-20 w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center transition-colors disabled:opacity-40"
          aria-label="Cerrar modal"
        >
          <X className="w-4 h-4" />
        </button>

        {isSuccess ? (
          // Pantalla de confirmación de éxito
          <div className="p-8 overflow-y-auto text-center space-y-5">
            <div className="w-16 h-16 rounded-full bg-petlink-green-50 text-petlink-green-600 flex items-center justify-center mx-auto border-2 border-petlink-green-200">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <h3 className="text-2xl font-bold text-gray-900">
                ¡Avistamiento Registrado!
              </h3>
              <p className="text-sm text-gray-600 max-w-md mx-auto leading-relaxed">
                Tu reporte ha sido vinculado exitosamente a la búsqueda de{' '}
                <strong className="text-gray-900">{report.name}</strong>. Tu información
                brindará una pista clave a sus cuidadores y a la red de rescate.
              </p>
            </div>

            <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 text-xs text-emerald-800 text-left space-y-1.5 max-w-md mx-auto">
              <div className="flex items-center gap-1.5 font-bold">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Privacidad e Identidad Protegida</span>
              </div>
              <p className="text-emerald-700 leading-relaxed">
                Tu identidad de informante permanece anónima en vistas públicas. Las coordenadas
                se mostrarán como radio aproximado en el mapa comunitario.
              </p>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto px-8 py-3 bg-petlink-green-600 hover:bg-petlink-green-700 text-white font-semibold rounded-xl transition-colors shadow-sm"
              >
                Entendido y cerrar
              </button>
            </div>
          </div>
        ) : authLoading ? (
          <div className="p-10 text-center text-sm text-gray-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-petlink-green-600" />
            <span>Verificando sesión...</span>
          </div>
        ) : !hasRealSession ? (
          <div className="p-6 sm:p-8 overflow-y-auto text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h2 className="text-lg sm:text-xl font-bold text-gray-900">
                Inicia sesión para reportar el avistamiento
              </h2>
              <p className="text-sm text-gray-600">
                Para resguardar la evidencia fotográfica y proteger las coordenadas de rescate de{' '}
                <strong>{report.name}</strong>, necesitas una cuenta autenticada en PETLINK.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
              >
                Cancelar
              </button>
              {onRequireAuth && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequireAuth();
                  }}
                  className="px-5 py-2.5 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold shadow-sm"
                >
                  Iniciar sesión o registrarme
                </button>
              )}
            </div>
          </div>
        ) : (
          // Formulario de Registro de Avistamiento
          <form
            onSubmit={handleSubmit}
            className="flex flex-col flex-1 min-h-0 overflow-hidden"
          >
            <div
              ref={scrollBodyRef}
              className="p-6 sm:p-7 space-y-5 flex-1 min-h-0 overflow-y-auto overscroll-contain"
            >
              {/* Encabezado y resumen de la mascota vinculada */}
              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 mb-2">
                  <Eye className="w-3.5 h-3.5" />
                  <span>Avistamiento Comunitario</span>
                </div>
                <h2 className="text-2xl font-bold text-gray-900 pr-10">
                  Reportar avistamiento de {report.name}
                </h2>
                <p className="text-xs text-gray-500 mt-1">
                  Vinculado directamente a este caso activo. No se creará una mascota duplicada en el sistema.
                </p>

                {/* Ficha compacta de la mascota objetivo */}
                <div className="mt-3 p-3 bg-gray-50 rounded-2xl border border-gray-200/80 flex items-center gap-3">
                  <img
                    src={report.imageUrl}
                    alt={report.name}
                    className="w-12 h-12 rounded-xl object-cover border border-gray-200"
                  />
                  <div className="text-xs flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-gray-900 truncate">{report.name}</span>
                      <span className="text-[10px] bg-amber-100 text-amber-800 font-bold px-1.5 py-0.5 rounded">
                        {report.badge}
                      </span>
                    </div>
                    <p className="text-gray-500 truncate">{report.species} · {report.location}</p>
                  </div>
                </div>
              </div>

              {submitError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start gap-2" role="alert">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}

              {/* 1. Subida de Foto de Evidencia */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-gray-900">
                  Fotografía del avistamiento (Evidencia) *
                </label>
                <p className="text-[11px] text-gray-500">
                  Sube una imagen tomada en el lugar. Formatos válidos: JPG, PNG o WebP (máx. 5 MB).
                </p>

                {photoPreview ? (
                  <div className="relative rounded-2xl overflow-hidden border border-gray-200 aspect-[16/9] bg-gray-100 max-h-48">
                    <img
                      src={photoPreview}
                      alt="Evidencia del avistamiento"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      aria-label="Quitar fotografía seleccionada"
                      onClick={clearPhoto}
                      className="absolute top-2 right-2 bg-gray-900/80 hover:bg-gray-900 text-white p-1.5 rounded-full text-xs shadow-md"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <label className="border-2 border-dashed border-gray-300 hover:border-petlink-green-500 rounded-2xl p-4 flex flex-col items-center justify-center cursor-pointer transition-colors bg-gray-50/50 hover:bg-petlink-green-50/20">
                    <Upload className="w-6 h-6 text-gray-400 mb-1" />
                    <span className="text-xs font-semibold text-gray-700">
                      Haz clic para seleccionar o arrastra la foto
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => handlePhotoChange(e.target.files?.[0])}
                    />
                  </label>
                )}
                {photoError && <p className="text-[11px] text-red-600 font-medium">{photoError}</p>}
              </div>

              {/* 2. Ubicación interactiva en el mapa */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-petlink-green-600" />
                    <span>Ubicación donde lo viste (OpenStreetMap)</span>
                  </label>
                  <span className="text-[10px] text-gray-500 font-medium">
                    {coords[0].toFixed(4)}, {coords[1].toFixed(4)}
                  </span>
                </div>
                <p className="text-[11px] text-gray-500">
                  Haz clic o arrastra el marcador azul al punto del avistamiento.
                </p>

                <LocationPickerMap
                  position={coords}
                  onChange={(newPos) => setCoords(newPos)}
                  className="h-48 w-full"
                />

                <input
                  type="text"
                  placeholder="Referencia escrita (ej. Frente al kiosco de la plaza, cruzando Av. Camelinas)"
                  value={locationReference}
                  onChange={(e) => setLocationReference(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
                />
              </div>

              {/* 3. Fecha y hora declarada */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-gray-900 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-petlink-green-600" />
                  <span>¿Cuándo lo viste? (Fecha y hora)</span>
                </label>
                <input
                  type="datetime-local"
                  max={maxDateTime}
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  required
                  className="w-full text-xs px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
                />
              </div>

              {/* 4. Observaciones del animal */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-gray-900">
                  Observaciones y condición de la mascota
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Describe el estado del animal: ¿Estaba asustado, herido, comiendo? ¿Hacia qué dirección caminaba? ¿Tenía collar?"
                  value={observation}
                  onChange={(e) => setObservation(e.target.value)}
                  className="w-full text-xs p-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none resize-none"
                />
              </div>

              {/* Banner de protección y anonimato del informante */}
              <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 flex items-start gap-2.5 text-[11px] text-gray-600">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Privacidad garantizada:</strong> Tu identidad permanece anónima para los usuarios generales. El servidor resguarda las coordenadas exactas para intervenciones de rescate y muestra una zona aproximada.
                </span>
              </div>
            </div>

            {/* Pie fijo fuera del contenedor con scroll para evitar que asome contenido inferior */}
            <div className="px-6 sm:px-7 py-3.5 sm:py-4 border-t border-gray-200 bg-gray-50/90 shrink-0 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2.5 bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold rounded-xl transition-colors shadow-sm disabled:opacity-60 flex items-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                    <span>Guardando avistamiento...</span>
                  </>
                ) : (
                  <span>Publicar avistamiento</span>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
