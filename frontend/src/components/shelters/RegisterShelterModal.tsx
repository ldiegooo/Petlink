import { useState } from 'react';
import type { FormEvent } from 'react';
import { X, Home, ShieldCheck, CheckCircle2, AlertCircle, Building, MapPin, Phone, Mail, Globe, FileText } from 'lucide-react';
import { Shelter } from '../../types/shelter';
import { registerShelter } from '../../services/sheltersService';
import {
  SHELTER_EVIDENCES_BUCKET,
  removeOwnObjects,
  uploadToOwnFolder,
  validateDocument,
} from '../../services/photoUploadService';
import { useAuth } from '../../context/AuthContext';

const MAX_EVIDENCES = 5;

interface RegisterShelterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onShelterRegistered?: (shelter: Shelter) => void;
}

export const RegisterShelterModal = ({
  isOpen,
  onClose,
  onShelterRegistered,
}: RegisterShelterModalProps) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Morelia');
  const [state, setState] = useState('Michoacán');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [evidenceFiles, setEvidenceFiles] = useState<File[]>([]);
  const { profile, hasRealSession } = useAuth();

  const handleEvidenceChange = (files: FileList | null) => {
    if (!files) return;
    setErrorMsg(null);
    const next = [...evidenceFiles];
    for (const file of Array.from(files)) {
      const invalid = validateDocument(file);
      if (invalid) {
        setErrorMsg(invalid);
        continue;
      }
      if (next.length >= MAX_EVIDENCES) {
        setErrorMsg(`Máximo ${MAX_EVIDENCES} documentos de evidencia.`);
        break;
      }
      next.push(file);
    }
    setEvidenceFiles(next);
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim() || !description.trim() || !address.trim() || !contactEmail.trim() || !contactPhone.trim()) {
      setErrorMsg('Por favor completa los campos obligatorios del refugio.');
      return;
    }

    if (!hasRealSession) {
      setErrorMsg('Inicia sesión con tu cuenta para registrar un refugio.');
      return;
    }
    if (evidenceFiles.length === 0) {
      setErrorMsg('Adjunta al menos un documento de evidencia (acta, comprobante de domicilio, fotos de instalaciones…).');
      return;
    }

    setIsSubmitting(true);
    const uploadedPaths: string[] = [];
    try {
      // 1) Evidencias al bucket privado evidencias-refugios/<uid>/ (solo el dueño y ADMINISTRADOR pueden leerlas)
      for (const file of evidenceFiles) {
        uploadedPaths.push(await uploadToOwnFolder(SHELTER_EVIDENCES_BUCKET, file));
      }

      // 2) Solicitud en PostgreSQL (estado PENDIENTE hasta revisión administrativa)
      const created = await registerShelter({
        name: name.trim(),
        description: description.trim(),
        address: address.trim(),
        city: city.trim(),
        state: state.trim(),
        contactEmail: contactEmail.trim(),
        contactPhone: contactPhone.trim(),
        websiteUrl: websiteUrl.trim() || undefined,
        evidencePaths: uploadedPaths,
      });

      if (onShelterRegistered) {
        onShelterRegistered(created);
      }
      setIsSuccess(true);
    } catch (err: unknown) {
      if (uploadedPaths.length > 0) await removeOwnObjects(uploadedPaths);
      const msg = err instanceof Error ? err.message : 'Error al registrar la solicitud de refugio.';
      setErrorMsg(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto overscroll-contain animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-xl w-full max-h-[calc(100vh-1.5rem)] sm:max-h-[calc(100vh-3rem)] flex flex-col overflow-hidden shadow-2xl relative my-auto"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center transition-colors"
          aria-label="Cerrar modal"
        >
          <X className="w-4 h-4" />
        </button>

        {isSuccess ? (
          <div className="p-8 text-center space-y-5 overflow-y-auto">
            <div className="w-16 h-16 rounded-full bg-petlink-green-50 text-petlink-green-600 flex items-center justify-center mx-auto border-2 border-petlink-green-200">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <h3 className="text-2xl font-bold text-gray-900">
                ¡Solicitud de Registro Enviada!
              </h3>
              <p className="text-sm text-gray-600 max-w-md mx-auto leading-relaxed">
                El refugio <strong className="text-gray-900">{name}</strong> ha quedado registrado
                en estado <span className="font-bold text-amber-700">PENDIENTE</span> de verificación administrativa (RF-02, RF-03).
              </p>
            </div>

            <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 text-xs text-emerald-800 text-left space-y-1.5 max-w-md mx-auto">
              <div className="flex items-center gap-1.5 font-bold">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Verificación Administrativa (RB-01, RB-02)</span>
              </div>
              <p className="text-emerald-700 leading-relaxed">
                Una vez aprobado por el Administrador, podrás publicar mascotas en adopción con control veterinario y gestionar tu red de rescatistas afiliados.
              </p>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto px-8 py-3 bg-petlink-green-600 hover:bg-petlink-green-700 text-white font-semibold rounded-xl transition-colors shadow-sm"
              >
                Aceptar y continuar
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="flex flex-col max-h-[calc(100vh-1.5rem)] sm:max-h-[calc(100vh-3rem)] overflow-hidden"
          >
            <div className="px-6 pt-6 pb-4 sm:px-7 sm:pt-7 pr-14 border-b border-gray-100 shrink-0">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-petlink-green-50 text-petlink-green-700 border border-petlink-green-200 mb-2">
                <Home className="w-3.5 h-3.5" />
                <span>Registro Oficial de Refugio (RF-02)</span>
              </div>
              <h2 className="text-2xl font-bold text-gray-900">
                Solicitar Registro de Refugio
              </h2>
              <p className="text-xs text-gray-500 mt-1">
                Disponible para organizaciones y rescatistas independientes. Asume el cargo de Responsable Principal (RB-02).
              </p>
            </div>

            <div className="px-6 py-5 sm:px-7 space-y-5 flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
              {errorMsg && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

            {/* Nombre y Sitio Web */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-900 flex items-center gap-1">
                  <Building className="w-3.5 h-3.5 text-petlink-green-600" />
                  <span>Nombre del refugio *</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Huellas Amigas Morelia"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full text-xs px-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-900 flex items-center gap-1">
                  <Globe className="w-3.5 h-3.5 text-petlink-green-600" />
                  <span>Sitio web o red social</span>
                </label>
                <input
                  type="url"
                  placeholder="https://facebook.com/mirefugio"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  className="w-full text-xs px-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Descripción */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-900 flex items-center gap-1">
                <FileText className="w-3.5 h-3.5 text-petlink-green-600" />
                <span>Misión y descripción de instalaciones *</span>
              </label>
              <textarea
                rows={3}
                required
                placeholder="Describe la labor que realiza tu refugio, capacidad aproximada y trayectoria comunitaria..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full text-xs p-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none resize-none"
              />
            </div>

            {/* Ubicación */}
            <div className="space-y-2">
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-900 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-petlink-green-600" />
                  <span>Dirección física de las instalaciones *</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Calle, número exterior y colonia en Morelia o alrededores"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full text-xs px-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <input
                  type="text"
                  placeholder="Ciudad (ej. Morelia)"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full text-xs px-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Estado (ej. Michoacán)"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="w-full text-xs px-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Contacto Oficial */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-900 flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5 text-petlink-green-600" />
                  <span>Correo electrónico de contacto *</span>
                </label>
                <input
                  type="email"
                  required
                  placeholder="contacto@mirefugio.org"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  className="w-full text-xs px-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-900 flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-petlink-green-600" />
                  <span>Teléfono oficial *</span>
                </label>
                <input
                  type="tel"
                  required
                  placeholder="443-123-4567"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="w-full text-xs px-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Responsable de la solicitud: la cuenta autenticada (dueño del refugio) */}
            <div className="rounded-xl border border-gray-100 bg-gray-50 px-3 py-2.5 text-xs text-gray-700">
              <span className="font-bold text-gray-900">Responsable: </span>
              {profile ? `${profile.nombre} · ${profile.email}` : 'Inicia sesión para continuar'}
              <p className="text-[11px] text-gray-500 mt-0.5">
                La solicitud queda a tu nombre y la revisa la Administración Central de PETLINK.
              </p>
            </div>

            {/* Evidencias (Supabase Storage privado) */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-900 flex items-center gap-1">
                <FileText className="w-3.5 h-3.5 text-petlink-green-600" />
                <span>Evidencias del refugio * (PDF o imagen, máx. {MAX_EVIDENCES}, 10 MB c/u)</span>
              </label>
              <label className="block border-2 border-dashed border-gray-200 hover:border-petlink-green-600 rounded-xl p-3 text-center cursor-pointer text-xs text-gray-600">
                Seleccionar archivos
                <input
                  type="file"
                  multiple
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    handleEvidenceChange(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
              {evidenceFiles.length > 0 && (
                <ul className="space-y-1">
                  {evidenceFiles.map((file, i) => (
                    <li key={`${file.name}-${i}`} className="flex items-center justify-between text-[11px] bg-white border border-gray-100 rounded-lg px-2.5 py-1.5">
                      <span className="truncate">{file.name}</span>
                      <button
                        type="button"
                        className="text-red-600 font-semibold ml-2"
                        onClick={() => setEvidenceFiles((prev) => prev.filter((_, j) => j !== i))}
                      >
                        Quitar
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-[11px] text-gray-500">
                Solo tú y la Administración Central pueden ver estos documentos.
              </p>
            </div>
            </div>

            {/* Botones de acción */}
            <div className="px-6 py-4 sm:px-7 border-t border-gray-100 bg-white shrink-0 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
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
                    <span>Enviando solicitud...</span>
                  </>
                ) : (
                  <span>Enviar solicitud de registro</span>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
