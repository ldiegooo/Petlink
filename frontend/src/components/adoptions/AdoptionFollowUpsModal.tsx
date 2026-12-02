import { useCallback, useEffect, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import {
  AlertCircle,
  Calendar,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Info,
  Loader2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AdoptionApplicationStatus,
  AdoptionFollowUp,
  PetSpecies,
} from '../../types/adoption';
import {
  ADOPTION_APPLICATION_LIMITS,
  AdoptionApiError,
  createAdoptionFollowUp,
  fetchAdoptionFollowUps,
  isValidAdoptionPhotoPath,
  resolveAdoptionPhotoUrl,
} from '../../services/adoptionsService';
import {
  removeOwnObjects,
  uploadAdoptionPhoto,
  validatePhoto,
} from '../../services/photoUploadService';

interface PendingFollowUpPhoto {
  id: string;
  file: File;
  previewUrl: string;
}

interface AdoptionFollowUpsModalProps {
  isOpen: boolean;
  applicationId: string | null;
  petName: string;
  petSpecies?: PetSpecies;
  shelterName?: string;
  applicantLabel?: string;
  applicationStatus: AdoptionApplicationStatus;
  /**
   * Según `backend/src/adoptions/adoptions.service.ts` (`createFollowUp`),
   * únicamente el Responsable Principal del refugio o un ADMINISTRADOR pueden
   * registrar eventos de seguimiento postadopción sobre solicitudes `APROBADA`.
   * El adoptante puede consultar el historial completo (`GET /follow-ups`).
   */
  canCreateFollowUp: boolean;
  onClose: () => void;
  onFollowUpCreated?: (followUp: AdoptionFollowUp) => void;
}

export const AdoptionFollowUpsModal = ({
  isOpen,
  applicationId,
  petName,
  petSpecies = 'PERRO',
  shelterName,
  applicantLabel,
  applicationStatus,
  canCreateFollowUp,
  onClose,
  onFollowUpCreated,
}: AdoptionFollowUpsModalProps) => {
  const [followUps, setFollowUps] = useState<AdoptionFollowUp[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [notes, setNotes] = useState('');
  const [pendingPhotos, setPendingPhotos] = useState<PendingFollowUpPhoto[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const clearPendingPhotos = useCallback(() => {
    setPendingPhotos((prev) => {
      prev.forEach((p) => URL.revokeObjectURL(p.previewUrl));
      return [];
    });
  }, []);

  const loadFollowUps = useCallback(async () => {
    if (!applicationId) return;
    setIsLoading(true);
    setLoadError(null);
    try {
      const list = await fetchAdoptionFollowUps(applicationId);
      setFollowUps(list);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar el historial de seguimiento postadopción.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [applicationId]);

  useEffect(() => {
    if (!isOpen || !applicationId) return;
    setNotes('');
    setPhotoError(null);
    setSubmitError(null);
    setSuccessMessage(null);
    clearPendingPhotos();
    void loadFollowUps();
  }, [isOpen, applicationId, loadFollowUps, clearPendingPhotos]);

  useEffect(() => {
    return () => {
      clearPendingPhotos();
    };
  }, [clearPendingPhotos]);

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

  if (!isOpen || !applicationId) return null;

  const canRegisterNow = canCreateFollowUp && applicationStatus === 'APROBADA';
  const notesLen = notes.trim().length;

  const handleFilesSelected = (e: ChangeEvent<HTMLInputElement>) => {
    setPhotoError(null);
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    const remainingSlots =
      ADOPTION_APPLICATION_LIMITS.followUpMaxPhotos - pendingPhotos.length;
    if (remainingSlots <= 0) {
      setPhotoError(
        `Solo puedes adjuntar hasta ${ADOPTION_APPLICATION_LIMITS.followUpMaxPhotos} fotografías por seguimiento.`
      );
      return;
    }

    const accepted: PendingFollowUpPhoto[] = [];
    for (const file of files.slice(0, remainingSlots)) {
      const invalid = validatePhoto(file);
      if (invalid) {
        setPhotoError(`${file.name}: ${invalid}`);
        continue;
      }
      accepted.push({
        id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }

    if (files.length > remainingSlots) {
      setPhotoError(
        `Se agregaron solo ${remainingSlots} fotografías para respetar el máximo de ${ADOPTION_APPLICATION_LIMITS.followUpMaxPhotos}.`
      );
    }

    if (accepted.length > 0) {
      setPendingPhotos((prev) => [...prev, ...accepted]);
    }
  };

  const handleRemovePhoto = (photoId: string) => {
    setPendingPhotos((prev) => {
      const target = prev.find((p) => p.id === photoId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== photoId);
    });
  };

  const handleCreateFollowUp = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !canRegisterNow) return;

    setSubmitError(null);
    setSuccessMessage(null);

    if (
      notesLen < ADOPTION_APPLICATION_LIMITS.followUpNotesMin ||
      notesLen > ADOPTION_APPLICATION_LIMITS.followUpNotesMax
    ) {
      setSubmitError(
        `Las notas de seguimiento deben tener entre ${ADOPTION_APPLICATION_LIMITS.followUpNotesMin} y ${ADOPTION_APPLICATION_LIMITS.followUpNotesMax} caracteres.`
      );
      return;
    }

    setIsSubmitting(true);
    const uploadedPaths: string[] = [];

    try {
      for (const item of pendingPhotos) {
        const uploadedPath = await uploadAdoptionPhoto(item.file);
        if (!isValidAdoptionPhotoPath(uploadedPath)) {
          throw new Error(
            'La ruta devuelta por el almacenamiento no cumple la política esperada (adopciones-mascotas/<uid>/<uuid>.ext).'
          );
        }
        uploadedPaths.push(uploadedPath);
      }

      const created = await createAdoptionFollowUp(applicationId, {
        notes: notes.trim(),
        photoPaths: uploadedPaths.length > 0 ? uploadedPaths : undefined,
      });

      setFollowUps((prev) => [created, ...prev]);
      setNotes('');
      clearPendingPhotos();
      setSuccessMessage('Seguimiento postadopción registrado correctamente.');
      onFollowUpCreated?.(created);
    } catch (err) {
      if (uploadedPaths.length > 0) {
        await removeOwnObjects(uploadedPaths);
      }
      if (err instanceof AdoptionApiError) {
        setSubmitError(err.message);
      } else {
        setSubmitError(
          err instanceof Error
            ? err.message
            : 'No se pudo registrar el seguimiento postadopción.'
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
        aria-labelledby="followups-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onClose}
          className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center transition-colors disabled:opacity-40"
          aria-label="Cerrar seguimiento postadopción"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="px-6 sm:px-7 pt-6 pb-4 border-b border-gray-100 bg-emerald-50/50">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 mb-2">
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>Seguimiento Postadopción (RF-12)</span>
          </div>
          <h2
            id="followups-modal-title"
            className="text-xl font-extrabold text-gray-900 pr-10"
          >
            Seguimiento de {petName}
          </h2>
          <p className="text-xs text-gray-600 mt-1">
            {shelterName ? `Refugio: ${shelterName}` : ''}
            {shelterName && applicantLabel ? ' · ' : ''}
            {applicantLabel ? `Adoptante: ${applicantLabel}` : ''}
          </p>
        </div>

        <div className="p-6 sm:p-7 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* Formulario de nuevo seguimiento (habilitado solo para roles autorizados por el backend) */}
          {canRegisterNow ? (
            <form
              onSubmit={handleCreateFollowUp}
              className="p-4 sm:p-5 rounded-2xl bg-gray-50 border border-gray-200 space-y-4"
              noValidate
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-petlink-green-600" />
                  <span>Registrar nuevo seguimiento</span>
                </h3>
                <span className="text-[11px] text-gray-500">
                  {notesLen}/{ADOPTION_APPLICATION_LIMITS.followUpNotesMax} (mín.{' '}
                  {ADOPTION_APPLICATION_LIMITS.followUpNotesMin})
                </span>
              </div>

              {successMessage && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{successMessage}</span>
                </div>
              )}

              {submitError && (
                <div
                  className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2"
                  role="alert"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}

              <textarea
                rows={3}
                required
                minLength={ADOPTION_APPLICATION_LIMITS.followUpNotesMin}
                maxLength={ADOPTION_APPLICATION_LIMITS.followUpNotesMax}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Describe el estado de adaptación, bienestar físico, vacunación o visita de seguimiento..."
                className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none resize-y"
              />

              {/* Carga opcional de hasta 5 fotografías */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-gray-200 hover:bg-petlink-green-50 hover:border-petlink-green-200 text-xs font-semibold text-gray-700 cursor-pointer transition-colors">
                    <Camera className="w-3.5 h-3.5 text-petlink-green-600" />
                    <span>
                      Adjuntar fotos ({pendingPhotos.length}/
                      {ADOPTION_APPLICATION_LIMITS.followUpMaxPhotos})
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      disabled={
                        isSubmitting ||
                        pendingPhotos.length >=
                          ADOPTION_APPLICATION_LIMITS.followUpMaxPhotos
                      }
                      onChange={handleFilesSelected}
                      className="sr-only"
                    />
                  </label>
                  <span className="text-[11px] text-gray-500">
                    JPG, PNG o WebP · Máximo 5 MB c/u (opcional)
                  </span>
                </div>

                {photoError && (
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                    {photoError}
                  </p>
                )}

                {pendingPhotos.length > 0 && (
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    {pendingPhotos.map((p) => (
                      <div
                        key={p.id}
                        className="relative w-20 h-20 rounded-xl overflow-hidden border border-gray-200 bg-white"
                      >
                        <img
                          src={p.previewUrl}
                          alt={p.file.name}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => handleRemovePhoto(p.id)}
                          aria-label={`Quitar ${p.file.name}`}
                          className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-rose-600 transition-colors"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold shadow-xs disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Guardando seguimiento...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Guardar seguimiento</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : (
            <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200 text-xs text-blue-950 flex items-start gap-2.5">
              <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <span>
                {applicationStatus !== 'APROBADA'
                  ? 'El registro de seguimiento postadopción solo se habilita cuando la solicitud está APROBADA.'
                  : 'El historial de seguimiento postadopción es registrado por el Responsable Principal del refugio o la Administración Central (RF-12). Aquí puedes consultar cada actualización.'}
              </span>
            </div>
          )}

          {/* Historial de seguimientos */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900">
                Historial registrado ({followUps.length})
              </h3>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => void loadFollowUps()}
                className="text-xs font-semibold text-petlink-green-700 hover:underline disabled:opacity-40"
              >
                Actualizar
              </button>
            </div>

            {isLoading ? (
              <div className="py-8 text-center text-xs text-gray-500 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-petlink-green-600" />
                <span>Consultando historial de seguimiento...</span>
              </div>
            ) : loadError ? (
              <div
                className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-2"
                role="alert"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{loadError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void loadFollowUps()}
                  className="font-bold underline text-rose-900"
                >
                  Reintentar
                </button>
              </div>
            ) : followUps.length === 0 ? (
              <div className="p-6 rounded-2xl bg-gray-50 border border-dashed border-gray-200 text-center text-xs text-gray-500">
                Aún no hay registros de seguimiento postadopción para esta solicitud.
              </div>
            ) : (
              <ol className="space-y-3">
                {followUps.map((item) => (
                  <li
                    key={item.id}
                    className="p-4 rounded-2xl bg-white border border-gray-200 space-y-2.5 shadow-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500">
                      <span className="inline-flex items-center gap-1 font-semibold text-gray-700">
                        <Calendar className="w-3.5 h-3.5 text-petlink-green-600" />
                        {new Date(item.createdAt).toLocaleString('es-MX')}
                      </span>
                      <span className="font-mono text-[10px] text-gray-400">
                        Registro #{item.id.slice(0, 8)}
                      </span>
                    </div>

                    <p className="text-sm text-gray-800 whitespace-pre-line leading-relaxed">
                      {item.notes}
                    </p>

                    {Array.isArray(item.photoPaths) && item.photoPaths.length > 0 && (
                      <div className="flex flex-wrap gap-2.5 pt-1">
                        {item.photoPaths.map((rawPath, idx) => {
                          const resolvedUrl = resolveAdoptionPhotoUrl(
                            rawPath,
                            petSpecies
                          );
                          return (
                            <a
                              key={`${rawPath}-${idx}`}
                              href={resolvedUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="group relative w-24 h-20 rounded-xl overflow-hidden border border-gray-200 bg-gray-100 block"
                              title="Abrir fotografía en nueva pestaña"
                            >
                              <img
                                src={resolvedUrl}
                                alt={`Evidencia de seguimiento ${idx + 1}`}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                              />
                              <span className="absolute bottom-1 right-1 w-5 h-5 rounded-full bg-black/60 text-white flex items-center justify-center">
                                <ExternalLink className="w-2.5 h-2.5" />
                              </span>
                            </a>
                          );
                        })}
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
