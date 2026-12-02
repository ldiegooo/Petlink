import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  X,
  Upload,
  ShieldCheck,
  CheckCircle2,
  Heart,
  PawPrint,
  Eye,
  MapPin,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { PetReport, ReportKind } from '../../types/report';
import { createReport } from '../../services/reportsService';
import { AuthRequiredError, describeApiError } from '../../services/api';
import {
  deleteReportPhoto,
  uploadReportPhoto,
  validatePhoto,
} from '../../services/photoUploadService';
import {
  createDebouncedReverseGeocoder,
  type DebouncedReverseGeocoder,
} from '../../services/reverseGeocodingService';
import { LocationPickerMap } from '../map/LocationPickerMap';
import { DEFAULT_MAP_CENTER } from '../../utils/geoUtils';

interface ReportModalProps {
  mode: ReportKind | null;
  onClose: () => void;
  onReportCreated?: (report: PetReport) => void;
  onAddReportLocally?: (report: {
    name: string;
    kind: ReportKind;
    species: 'Perro' | 'Gato' | 'Otro';
    traits: string[];
    location: string;
    description: string;
    coordinates: { lat: number; lng: number };
  }) => void;
}

export const ReportModal = ({
  mode,
  onClose,
  onReportCreated,
  onAddReportLocally,
}: ReportModalProps) => {
  const [activeKind, setActiveKind] = useState<ReportKind>('lost');
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [species, setSpecies] = useState<'Perro' | 'Gato' | 'Otro'>('Perro');
  const [dateTime, setDateTime] = useState('');
  const [location, setLocation] = useState('');
  const [traits, setTraits] = useState('');
  const [selectedCoords, setSelectedCoords] = useState<[number, number] | null>(null);
  const [isLocationConfirmed, setIsLocationConfirmed] = useState<boolean>(false);
  const [isGeocoding, setIsGeocoding] = useState<boolean>(false);
  const [geocodeError, setGeocodeError] = useState<string | null>(null);

  const geocoderRef = useRef<DebouncedReverseGeocoder | null>(null);

  useEffect(() => {
    const geocoder = createDebouncedReverseGeocoder({
      onLoadingChange: (loading) => setIsGeocoding(loading),
      onSuccess: (resolvedAddress) => {
        setGeocodeError(null);
        setLocation(resolvedAddress);
      },
      onError: (message) => {
        setGeocodeError(message);
      },
    });
    geocoderRef.current = geocoder;
    return () => {
      geocoder.cancel();
    };
  }, []);

  useEffect(() => {
    if (mode) {
      setActiveKind(mode);
      setSubmitError(null);
      setGeocodeError(null);
    } else {
      geocoderRef.current?.cancel();
    }
  }, [mode]);

  if (!mode) return null;

  const config = {
    lost: {
      title: 'Publicar denuncia de mascota perdida',
      subtitle: 'Comparte los datos esenciales para que tu comunidad pueda identificarla.',
      badgeLabel: 'Mascota perdida',
      button: 'Publicar reporte de mascota perdida',
      successTitle: '¡Reporte de mascota perdida publicado!',
      successMessage:
        'Tu publicación ya se encuentra activa y visible en el mapa comunitario y en la plataforma PETLINK para que vecinos, rescatistas y refugios puedan apoyar en su localización.',
      icon: <Heart className="w-4 h-4 text-emerald-600" />,
    },
    found: {
      title: 'Publicar denuncia de mascota encontrada',
      subtitle: 'Cuéntanos dónde fue vista y su condición actual para facilitar el reencuentro.',
      badgeLabel: 'Mascota encontrada',
      button: 'Publicar reporte de mascota encontrada',
      successTitle: '¡Reporte de mascota encontrada publicado!',
      successMessage:
        'El hallazgo ya es visible en el mapa comunitario y en el buscador de PETLINK para ayudar a que su familia la identifique y se reúna con ella.',
      icon: <PawPrint className="w-4 h-4 text-emerald-600" />,
    },
    sighting: {
      title: 'Reportar avistamiento',
      subtitle: '¿Viste a un animalito desorientado? Una sola pista puede cambiar la búsqueda.',
      badgeLabel: 'Avistamiento',
      button: 'Registrar avistamiento',
      successTitle: '¡Avistamiento registrado!',
      successMessage:
        'Tu observación fue registrada en PETLINK para aportar información clave a su familia y a la red comunitaria de búsqueda.',
      icon: <Eye className="w-4 h-4 text-emerald-600" />,
    },
  }[activeKind];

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

  const handleCoordsChange = (coords: [number, number]) => {
    setSelectedCoords(coords);
    setIsLocationConfirmed(true);
    setSubmitError(null);
    setGeocodeError(null);
    geocoderRef.current?.request(coords[0], coords[1]);
  };

  const handleConfirmLocation = () => {
    if (!selectedCoords) {
      setSubmitError('Selecciona primero un punto en el mapa o usa tu ubicación GPS como punto inicial.');
      return;
    }
    setIsLocationConfirmed(true);
    setSubmitError(null);
    if (!location.trim()) {
      setGeocodeError(null);
      geocoderRef.current?.request(selectedCoords[0], selectedCoords[1]);
    }
  };

  const handleManualLocationChange = (value: string) => {
    // Si el usuario edita manualmente la dirección, cancelamos cualquier autocompletado pendiente
    // para no sobrescribir lo que está escribiendo, conservando intactas las coordenadas del mapa.
    geocoderRef.current?.cancel();
    setGeocodeError(null);
    setLocation(value);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!selectedCoords) {
      setSubmitError('Selecciona en el mapa el lugar donde viste por última vez a la mascota o dónde la encontraste.');
      return;
    }

    if (!isLocationConfirmed) {
      setSubmitError('Por favor pulsa «Confirmar ubicación» para validar el punto seleccionado en el mapa antes de publicar.');
      return;
    }

    setIsSubmitting(true);

    try {
      if (activeKind === 'lost' || activeKind === 'found') {
        // 1) Subir la foto (si hay) a Supabase Storage con la sesión real del usuario
        const uploaded = photoFile ? await uploadReportPhoto(photoFile) : null;

        // 2) Publicar el reporte con las coordenadas confirmadas [longitud, latitud] (GeoJSON MongoDB)
        const created = await createReport({
          tipoReporte: activeKind === 'lost' ? 'PERDIDA' : 'ENCONTRADA',
          mascota: {
            nombre: name.trim() || undefined,
            especie: species,
            caracteristicasDistintivas: traits.trim() || undefined,
            fotos: uploaded ? [uploaded.url] : [],
          },
          fechaEvento: dateTime ? new Date(dateTime).toISOString() : new Date().toISOString(),
          ubicacion: {
            type: 'Point',
            coordinates: [selectedCoords[1], selectedCoords[0]],
          },
          descripcion: `${traits.trim()}${location.trim() ? ` · Zona: ${location.trim()}` : ''}`,
          contactoReferencia: location.trim() || undefined,
        }).catch(async (err: unknown) => {
          // Si el reporte no se guardó, no dejar la foto huérfana en Storage.
          if (uploaded) await deleteReportPhoto(uploaded.path);
          throw err;
        });

        if (onReportCreated) {
          onReportCreated(created);
        }
      } else if (onAddReportLocally) {
        onAddReportLocally({
          name,
          kind: activeKind,
          species,
          traits: traits.split(',').map((t) => t.trim()).filter(Boolean),
          location,
          description: traits,
          coordinates: {
            lat: selectedCoords[0],
            lng: selectedCoords[1],
          },
        });
      }
      setSubmitted(true);
    } catch (err: unknown) {
      if (err instanceof AuthRequiredError) {
        setSubmitError(err.message);
        return;
      }
      if (err instanceof Error && !(err as { isAxiosError?: boolean }).isAxiosError) {
        // Errores de subida de foto (formato, tamaño, bucket o permisos)
        setSubmitError(err.message);
        return;
      }
      const errorObj = err as { response?: { status?: number; data?: { message?: string | string[] } } };
      if (errorObj.response?.status === 401) {
        setSubmitError('Debes iniciar sesión para publicar un reporte.');
      } else if (errorObj.response?.status === 403) {
        setSubmitError(
          `Tu cuenta no está habilitada para publicar reportes: ${
            (errorObj.response?.data?.message as string) || 'acceso denegado'
          }. Cierra sesión y vuelve a entrar para completar el registro.`
        );
      } else {
        setSubmitError(describeApiError(err, 'No se pudo publicar el reporte en el servidor.'));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetAndClose = () => {
    geocoderRef.current?.cancel();
    setSubmitted(false);
    setSubmitError(null);
    setGeocodeError(null);
    setIsGeocoding(false);
    setName('');
    setDateTime('');
    setLocation('');
    setTraits('');
    setSelectedCoords(null);
    setIsLocationConfirmed(false);
    clearPhoto();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto overscroll-contain">
      <div
        className="bg-white rounded-3xl max-w-2xl w-full max-h-[calc(100dvh-1.5rem)] sm:max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl relative my-auto border border-gray-200"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={handleResetAndClose}
          className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-600 transition-colors"
          aria-label="Cerrar ventana"
        >
          <X className="w-4 h-4" />
        </button>

        {submitted ? (
          <div className="text-center p-6 sm:p-8 space-y-4 overflow-y-auto">
            <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 border-2 border-emerald-200 mx-auto flex items-center justify-center shadow-xs">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="text-2xl font-bold text-gray-900">
              {config.successTitle}
            </h3>
            <p className="text-sm text-gray-600 leading-relaxed max-w-md mx-auto">
              {name.trim() ? (
                <>
                  El registro de <strong className="text-gray-900">{name.trim()}</strong> se completó exitosamente.{' '}
                </>
              ) : null}
              {config.successMessage}
            </p>
            <div className="pt-4">
              <button
                type="button"
                onClick={handleResetAndClose}
                className="w-full bg-petlink-green-600 hover:bg-petlink-green-700 text-white font-semibold py-3 rounded-xl transition-colors text-sm shadow-sm"
              >
                Volver a la plataforma
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="flex flex-col max-h-[calc(100dvh-1.5rem)] sm:max-h-[90dvh] overflow-hidden"
          >
            {/* Modal Header fijo */}
            <div className="px-6 pt-5 pb-3.5 sm:px-7 sm:pt-6 pr-14 border-b border-gray-100 shrink-0">
              <div className="flex items-center gap-2 text-xs font-bold text-petlink-green-700 tracking-wider uppercase mb-1">
                {config.icon}
                <span>PETLINK · {config.badgeLabel}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-gray-900 tracking-tight">
                {config.title}
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                {config.subtitle}
              </p>

              {/* Selector de tipo de denuncia (Mascota perdida / Mascota encontrada) */}
              {(activeKind === 'lost' || activeKind === 'found') && (
                <div
                  role="tablist"
                  aria-label="Tipo de publicación"
                  className="mt-3.5 grid grid-cols-2 gap-2 p-1 rounded-2xl bg-gray-100 border border-gray-200/80"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeKind === 'lost'}
                    onClick={() => setActiveKind('lost')}
                    className={`inline-flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                      activeKind === 'lost'
                        ? 'bg-white text-amber-900 shadow-xs border border-amber-200'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    <Heart
                      className={`w-3.5 h-3.5 shrink-0 ${
                        activeKind === 'lost' ? 'text-amber-600' : 'text-gray-400'
                      }`}
                    />
                    <span>Mascota perdida</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeKind === 'found'}
                    onClick={() => setActiveKind('found')}
                    className={`inline-flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                      activeKind === 'found'
                        ? 'bg-white text-emerald-900 shadow-xs border border-emerald-200'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    <PawPrint
                      className={`w-3.5 h-3.5 shrink-0 ${
                        activeKind === 'found' ? 'text-petlink-green-600' : 'text-gray-400'
                      }`}
                    />
                    <span>Mascota encontrada</span>
                  </button>
                </div>
              )}
            </div>

            {/* Contenido central desplazable */}
            <div className="px-6 py-4 sm:px-7 space-y-4 flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Nombre o identificación preliminar *
                </label>
                <input
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={
                    activeKind === 'lost'
                      ? 'Ej. Luna, labrador dorado'
                      : 'Ej. Gato café con collar azul'
                  }
                  className="w-full text-sm bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:bg-white focus:outline-none focus:border-petlink-green-600 focus:ring-1 focus:ring-petlink-green-600 transition-all"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Especie *
                  </label>
                  <select
                    value={species}
                    onChange={(e) => setSpecies(e.target.value as 'Perro' | 'Gato' | 'Otro')}
                    className="w-full text-sm bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:bg-white focus:outline-none focus:border-petlink-green-600 focus:ring-1 focus:ring-petlink-green-600 transition-all"
                  >
                    <option value="Perro">Perro</option>
                    <option value="Gato">Gato</option>
                    <option value="Otro">Otro animal</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Fecha y hora estimada *
                  </label>
                  <input
                    required
                    type="datetime-local"
                    value={dateTime}
                    onChange={(e) => setDateTime(e.target.value)}
                    className="w-full text-sm bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:bg-white focus:outline-none focus:border-petlink-green-600 focus:ring-1 focus:ring-petlink-green-600 transition-all"
                  />
                </div>
              </div>

              {/* Selector interactivo de ubicación en mapa */}
              <div className="space-y-2 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-gray-700 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-petlink-green-600" />
                    <span>Ubicación en el mapa *</span>
                  </label>
                  {isLocationConfirmed && selectedCoords ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>
                        Coordenadas ({selectedCoords[0].toFixed(4)}, {selectedCoords[1].toFixed(4)})
                      </span>
                    </span>
                  ) : selectedCoords ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                      <span>Falta confirmar ubicación</span>
                    </span>
                  ) : (
                    <span className="text-[11px] text-gray-400 font-medium">
                      Sin punto seleccionado
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-gray-500">
                  Selecciona dónde viste por última vez a tu mascota o dónde la encontraste. Puedes tocar el mapa, arrastrar el marcador o usar tu GPS; la dirección se completará automáticamente.
                </p>

                <LocationPickerMap
                  position={selectedCoords ?? DEFAULT_MAP_CENTER}
                  hasMarker={selectedCoords !== null}
                  variant={
                    activeKind === 'lost'
                      ? 'lost'
                      : activeKind === 'found'
                      ? 'found'
                      : 'sighting'
                  }
                  allowFullscreen={true}
                  isConfirmed={isLocationConfirmed}
                  onConfirm={handleConfirmLocation}
                  onChange={handleCoordsChange}
                  className="h-44 sm:h-48 w-full"
                />

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-0.5">
                  <div className="text-[11px]">
                    {isLocationConfirmed && selectedCoords ? (
                      <p className="text-emerald-700 font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Ubicación seleccionada y confirmada para el reporte.</span>
                      </p>
                    ) : selectedCoords ? (
                      <p className="text-amber-700 font-medium">
                        Punto seleccionado en el mapa. Confírmalo con el botón para continuar.
                      </p>
                    ) : (
                      <p className="text-gray-400">
                        Toca cualquier punto del mapa para colocar el marcador del evento.
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleConfirmLocation}
                    disabled={!selectedCoords || isLocationConfirmed}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors shrink-0 flex items-center justify-center gap-1.5 ${
                      isLocationConfirmed && selectedCoords
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200 cursor-default'
                        : selectedCoords
                        ? 'bg-petlink-green-600 hover:bg-petlink-green-700 text-white shadow-xs cursor-pointer'
                        : 'bg-gray-100 text-gray-400 border border-gray-200 cursor-not-allowed'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isLocationConfirmed ? 'Ubicación confirmada' : 'Confirmar ubicación'}</span>
                  </button>
                </div>
              </div>

              {/* Campo de dirección autocompletado por geocodificación inversa y editable manualmente */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <label
                    htmlFor="report-location-input"
                    className="block text-xs font-semibold text-gray-700"
                  >
                    Dirección o referencia geográfica aproximada *
                  </label>
                  {isGeocoding && (
                    <span
                      role="status"
                      aria-live="polite"
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-petlink-green-700"
                    >
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      <span>Obteniendo dirección...</span>
                    </span>
                  )}
                </div>
                <input
                  id="report-location-input"
                  required
                  type="text"
                  value={location}
                  onChange={(e) => handleManualLocationChange(e.target.value)}
                  placeholder={
                    isGeocoding
                      ? 'Consultando dirección aproximada en OpenStreetMap...'
                      : 'Ej. Centro Histórico, Morelia / Las Américas'
                  }
                  className="w-full text-sm bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:bg-white focus:outline-none focus:border-petlink-green-600 focus:ring-1 focus:ring-petlink-green-600 transition-all"
                />
                {geocodeError ? (
                  <p
                    role="alert"
                    className="mt-1.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 flex items-start gap-1.5"
                  >
                    <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <span>{geocodeError}</span>
                  </p>
                ) : (
                  <span className="text-[11px] text-gray-400 mt-1 block">
                    Se autocompleta al elegir un punto en el mapa y puedes editarla libremente. Por privacidad, evita incluir números de puerta exactos.
                  </span>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Rasgos visibles y descripción *
                </label>
                <textarea
                  required
                  rows={3}
                  value={traits}
                  onChange={(e) => setTraits(e.target.value)}
                  placeholder="Color del pelaje, tamaño, color de collar, mancha distintiva, timidez..."
                  className="w-full text-sm bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:bg-white focus:outline-none focus:border-petlink-green-600 focus:ring-1 focus:ring-petlink-green-600 transition-all"
                />
              </div>

              {/* Fotografía: se sube a Supabase Storage al publicar */}
              <label className="block border-2 border-dashed border-gray-200 hover:border-petlink-green-600 rounded-xl p-3 text-center cursor-pointer transition-colors bg-gray-50/50 hover:bg-emerald-50/30">
                {photoPreview ? (
                  <img
                    src={photoPreview}
                    alt="Vista previa de la fotografía"
                    className="mx-auto mb-2 h-28 w-auto max-w-full rounded-lg object-cover"
                  />
                ) : (
                  <Upload className="w-5 h-5 text-gray-400 mx-auto mb-1" />
                )}
                <span className="text-xs font-semibold text-gray-700 block truncate">
                  {photoFile ? photoFile.name : 'Adjuntar fotografía (opcional)'}
                </span>
                <span className="text-[11px] text-gray-400 block mt-0.5">
                  {photoFile
                    ? 'Toca para cambiarla. Se subirá al publicar el reporte.'
                    : 'JPG, PNG o WebP de hasta 5 MB. Una foto nítida agiliza el reconocimiento.'}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    handlePhotoChange(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>
              {photoError && (
                <p className="text-xs text-red-600 -mt-2" role="alert">
                  {photoError}
                </p>
              )}

              {/* Security Hint */}
              <div className="bg-emerald-50/80 border border-emerald-100 rounded-xl p-3 flex items-start gap-2.5 text-xs text-emerald-900">
                <ShieldCheck className="w-4 h-4 text-petlink-green-600 shrink-0 mt-0.5" />
                <span>
                  Los datos introducidos son verificados visualmente por la comunidad y refugios aliados.
                </span>
              </div>

              {submitError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                  {submitError}
                </div>
              )}
            </div>

            {/* Acciones inferiores fijas */}
            <div className="px-6 py-3.5 sm:px-7 border-t border-gray-100 bg-white shrink-0">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-petlink-green-600 hover:bg-petlink-green-700 disabled:opacity-60 text-white font-semibold py-3 rounded-xl transition-colors shadow-sm text-sm cursor-pointer"
              >
                {isSubmitting ? 'Publicando reporte...' : config.button}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
