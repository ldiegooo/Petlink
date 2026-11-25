import { useState } from 'react';
import type { FormEvent } from 'react';
import { X, Upload, ShieldCheck, CheckCircle2, Heart, PawPrint, Eye } from 'lucide-react';
import { PetReport, ReportKind } from '../../types/report';
import { createReport } from '../../services/reportsService';
import { AuthRequiredError, describeApiError } from '../../services/api';
import { deleteReportPhoto, uploadReportPhoto, validatePhoto } from '../../services/photoUploadService';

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
  }) => void;
}

export const ReportModal = ({
  mode,
  onClose,
  onReportCreated,
  onAddReportLocally,
}: ReportModalProps) => {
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

  if (!mode) return null;

  const config = {
    lost: {
      title: 'Reportar mascota perdida',
      subtitle: 'Comparte los datos esenciales para que tu comunidad pueda identificarla.',
      badgeLabel: 'Mascota perdida',
      button: 'Publicar reporte de mascota perdida',
      successTitle: '¡Reporte de mascota perdida publicado!',
      successMessage:
        'Tu reporte ya se encuentra activo y visible en el mapa comunitario y en la plataforma PETLINK para que vecinos, rescatistas y refugios puedan apoyar en su localización.',
      icon: <Heart className="w-4 h-4 text-emerald-600" />,
    },
    found: {
      title: 'Reportar mascota encontrada',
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
  }[mode];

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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setIsSubmitting(true);

    try {
      if (mode === 'lost' || mode === 'found') {
        // 1) Subir la foto (si hay) a Supabase Storage con la sesión real del usuario
        const uploaded = photoFile ? await uploadReportPhoto(photoFile) : null;

        // 2) Publicar el reporte con la URL pública de la foto
        const created = await createReport({
          tipoReporte: mode === 'lost' ? 'PERDIDA' : 'ENCONTRADA',
          mascota: {
            nombre: name.trim() || undefined,
            especie: species,
            caracteristicasDistintivas: traits.trim() || undefined,
            fotos: uploaded ? [uploaded.url] : [],
          },
          fechaEvento: dateTime ? new Date(dateTime).toISOString() : new Date().toISOString(),
          ubicacion: {
            type: 'Point',
            coordinates: [-101.1949825, 19.7059504],
          },
          descripcion: `${traits.trim()}${location.trim() ? ` · Zona: ${location.trim()}` : ''}`,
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
          kind: mode,
          species,
          traits: traits.split(',').map((t) => t.trim()).filter(Boolean),
          location,
          description: traits,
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
    setSubmitted(false);
    setSubmitError(null);
    setName('');
    setLocation('');
    setTraits('');
    clearPhoto();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      onClick={handleResetAndClose}
    >
      <div
        className="bg-white rounded-3xl max-w-lg w-full max-h-[88vh] overflow-y-auto p-6 sm:p-8 shadow-2xl relative my-auto"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={handleResetAndClose}
          className="absolute top-5 right-5 w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-600 transition-colors"
          aria-label="Cerrar ventana"
        >
          <X className="w-4 h-4" />
        </button>

        {submitted ? (
          <div className="text-center py-6 space-y-4">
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
                onClick={handleResetAndClose}
                className="w-full bg-petlink-green-600 hover:bg-petlink-green-700 text-white font-semibold py-3 rounded-xl transition-colors text-sm shadow-sm"
              >
                Volver a la plataforma
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Modal Header */}
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-petlink-green-700 tracking-wider uppercase mb-1">
                {config.icon}
                <span>PETLINK · {config.badgeLabel}</span>
              </div>
              <h2 className="text-2xl font-extrabold text-gray-900 tracking-tight">
                {config.title}
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 mt-1">
                {config.subtitle}
              </p>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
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
                    mode === 'lost'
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

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Zona o referencia geográfica aproximada *
                </label>
                <input
                  required
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Ej. Centro Histórico, Morelia / Las Américas"
                  className="w-full text-sm bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:bg-white focus:outline-none focus:border-petlink-green-600 focus:ring-1 focus:ring-petlink-green-600 transition-all"
                />
                <span className="text-[11px] text-gray-400 mt-1 block">
                  Por seguridad y privacidad, no indiques números de puerta específicos ni domicilios particulares.
                </span>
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

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-petlink-green-600 hover:bg-petlink-green-700 disabled:opacity-60 text-white font-medium py-3 rounded-xl transition-colors shadow-sm text-sm"
              >
                {isSubmitting ? 'Publicando reporte...' : config.button}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
