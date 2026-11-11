import { useState } from 'react';
import type { FormEvent } from 'react';
import { X, Upload, ShieldCheck, CheckCircle2, Heart, PawPrint, Eye } from 'lucide-react';
import { ReportKind } from '../../types/report';

interface ReportModalProps {
  mode: ReportKind | null;
  onClose: () => void;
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
  onAddReportLocally,
}: ReportModalProps) => {
  const [submitted, setSubmitted] = useState(false);
  const [photoName, setPhotoName] = useState('');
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
      button: 'Validar y registrar en demo',
      icon: <Heart className="w-4 h-4 text-emerald-600" />,
    },
    found: {
      title: 'Reportar mascota encontrada',
      subtitle: 'Cuéntanos dónde fue vista y su condición actual para facilitar el reencuentro.',
      badgeLabel: 'Mascota encontrada',
      button: 'Validar y publicar hallazgo en demo',
      icon: <PawPrint className="w-4 h-4 text-emerald-600" />,
    },
    sighting: {
      title: 'Reportar avistamiento',
      subtitle: '¿Viste a un animalito desorientado? Una sola pista puede cambiar la búsqueda.',
      badgeLabel: 'Avistamiento',
      button: 'Validar avistamiento en demo',
      icon: <Eye className="w-4 h-4 text-emerald-600" />,
    },
  }[mode];

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (onAddReportLocally) {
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
  };

  const handleResetAndClose = () => {
    setSubmitted(false);
    setName('');
    setLocation('');
    setTraits('');
    setPhotoName('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={handleResetAndClose}
    >
      <div
        className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl relative my-8"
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
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-petlink-green-700 mx-auto flex items-center justify-center shadow-xs">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="text-2xl font-bold text-gray-900">
              Formulario validado con éxito
            </h3>
            <p className="text-sm text-gray-600 leading-relaxed max-w-md mx-auto">
              <strong>Aviso de Sprint 1:</strong> La validación en frontend se ha completado correctamente.
              El reporte se refleja temporalmente en tu vista de demostración.
              La persistencia definitiva en bases de datos (PostgreSQL/MongoDB) y la notificación comunitaria se integrarán en la fase de backend.
            </p>
            <div className="pt-4">
              <button
                onClick={handleResetAndClose}
                className="w-full bg-petlink-green-600 hover:bg-petlink-green-700 text-white font-medium py-3 rounded-xl transition-colors text-sm"
              >
                Entendido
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
                  placeholder="Ej. Parque México, Condesa / Chamberí, Madrid"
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

              {/* Photo Upload Simulation */}
              <label className="block border-2 border-dashed border-gray-200 hover:border-petlink-green-600 rounded-xl p-3 text-center cursor-pointer transition-colors bg-gray-50/50 hover:bg-emerald-50/30">
                <Upload className="w-5 h-5 text-gray-400 mx-auto mb-1" />
                <span className="text-xs font-semibold text-gray-700 block">
                  {photoName || 'Adjuntar fotografía (opcional para la demo)'}
                </span>
                <span className="text-[11px] text-gray-400 block mt-0.5">
                  Una foto nítida agilizará el reconocimiento comunitario.
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setPhotoName(e.target.files?.[0]?.name || '')}
                  className="hidden"
                />
              </label>

              {/* Security Hint */}
              <div className="bg-emerald-50/80 border border-emerald-100 rounded-xl p-3 flex items-start gap-2.5 text-xs text-emerald-900">
                <ShieldCheck className="w-4 h-4 text-petlink-green-600 shrink-0 mt-0.5" />
                <span>
                  Los datos introducidos son verificados visualmente por la comunidad y refugios aliados.
                </span>
              </div>

              <button
                type="submit"
                className="w-full bg-petlink-green-600 hover:bg-petlink-green-700 text-white font-medium py-3 rounded-xl transition-colors shadow-sm text-sm"
              >
                {config.button}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
