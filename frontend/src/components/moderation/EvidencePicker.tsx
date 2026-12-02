import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { AlertCircle, ImagePlus, X } from 'lucide-react';
import { validatePhoto } from '../../services/photoUploadService';
import { MODERATION_LIMITS } from '../../services/moderationService';

interface EvidencePickerProps {
  files: File[];
  onChange: (files: File[]) => void;
  disabled?: boolean;
  inputId: string;
}

const fileKey = (file: File) => `${file.name}-${file.size}-${file.lastModified}`;

/**
 * Selector controlado de 1 a 5 evidencias (JPG, PNG o WebP de hasta 5 MB).
 * Los archivos se conservan en memoria y solo se suben a Supabase Storage al
 * enviar la denuncia, para no dejar objetos huérfanos si el usuario cancela.
 */
export const EvidencePicker = ({ files, onChange, disabled = false, inputId }: EvidencePickerProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pickerError, setPickerError] = useState<string | null>(null);

  const previews = useMemo(
    () => files.map((file) => ({ key: fileKey(file), name: file.name, url: URL.createObjectURL(file) })),
    [files]
  );

  useEffect(() => {
    return () => {
      previews.forEach((p) => URL.revokeObjectURL(p.url));
    };
  }, [previews]);

  const handleSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (selected.length === 0) return;

    setPickerError(null);
    const existingKeys = new Set(files.map(fileKey));
    const accepted: File[] = [];
    for (const file of selected) {
      const invalid = validatePhoto(file);
      if (invalid) {
        setPickerError(`"${file.name}": ${invalid}`);
        continue;
      }
      if (existingKeys.has(fileKey(file))) {
        setPickerError(`"${file.name}" ya fue agregado.`);
        continue;
      }
      existingKeys.add(fileKey(file));
      accepted.push(file);
    }

    const next = [...files, ...accepted];
    if (next.length > MODERATION_LIMITS.maxEvidences) {
      setPickerError(`Solo puedes adjuntar hasta ${MODERATION_LIMITS.maxEvidences} evidencias.`);
      onChange(next.slice(0, MODERATION_LIMITS.maxEvidences));
      return;
    }
    onChange(next);
  };

  const removeAt = (index: number) => {
    setPickerError(null);
    onChange(files.filter((_, i) => i !== index));
  };

  const canAddMore = files.length < MODERATION_LIMITS.maxEvidences;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-xs font-bold text-gray-800">
          Evidencias fotográficas * ({files.length}/{MODERATION_LIMITS.maxEvidences})
        </label>
        <span className="text-[11px] text-gray-500">JPG, PNG o WebP · máx. 5 MB c/u</span>
      </div>

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        disabled={disabled || !canAddMore}
        onChange={handleSelect}
        className="sr-only"
      />

      <div className="flex flex-wrap gap-2">
        {previews.map((preview, index) => (
          <div
            key={preview.key}
            className="relative w-20 h-20 rounded-xl overflow-hidden border border-gray-200 bg-gray-100"
          >
            <img src={preview.url} alt={`Evidencia ${index + 1}: ${preview.name}`} className="w-full h-full object-cover" />
            <button
              type="button"
              disabled={disabled}
              onClick={() => removeAt(index)}
              className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center disabled:opacity-50"
              aria-label={`Quitar evidencia ${index + 1}`}
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ))}

        {canAddMore && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
            className="w-20 h-20 rounded-xl border-2 border-dashed border-gray-300 hover:border-petlink-green-500 hover:bg-petlink-green-50 text-gray-500 hover:text-petlink-green-700 flex flex-col items-center justify-center gap-1 text-[10px] font-semibold disabled:opacity-50"
          >
            <ImagePlus className="w-5 h-5" />
            <span>Agregar</span>
          </button>
        )}
      </div>

      {files.length === 0 && (
        <p className="text-[11px] text-amber-700">
          Se requiere al menos {MODERATION_LIMITS.minEvidences} evidencia para registrar la denuncia.
        </p>
      )}

      {pickerError && (
        <p className="text-[11px] text-rose-700 flex items-start gap-1.5" role="alert">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{pickerError}</span>
        </p>
      )}
    </div>
  );
};
