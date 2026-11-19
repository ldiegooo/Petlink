import { supabase, isSupabaseConfigured } from './supabaseClient';
import { AuthRequiredError } from './api';

/** Bucket público de Supabase Storage (ver backend/supabase/storage_fotos_reportes.sql). */
export const REPORT_PHOTOS_BUCKET = 'reportes-mascotas';
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export interface UploadedPhoto {
  url: string;
  path: string;
}

/** Devuelve un mensaje de error si el archivo no es válido, o null si se puede subir. */
export function validatePhoto(file: File): string | null {
  if (!ALLOWED_TYPES[file.type]) {
    return 'Formato no permitido. Usa una imagen JPG, PNG o WebP.';
  }
  if (file.size > MAX_PHOTO_BYTES) {
    return 'La imagen supera 5 MB. Elige una más ligera.';
  }
  return null;
}

/**
 * Sube la foto a `<uid>/<uuid>.<ext>` con la sesión real del usuario.
 * Las políticas de Storage solo permiten escribir en la carpeta propia.
 */
export async function uploadReportPhoto(file: File): Promise<UploadedPhoto> {
  const invalid = validatePhoto(file);
  if (invalid) throw new Error(invalid);

  if (!isSupabaseConfigured()) throw new AuthRequiredError();
  const { data } = await supabase.auth.getSession();
  const uid = data.session?.user.id;
  if (!uid) throw new AuthRequiredError();

  const path = `${uid}/${crypto.randomUUID()}.${ALLOWED_TYPES[file.type]}`;
  const { error } = await supabase.storage.from(REPORT_PHOTOS_BUCKET).upload(path, file, {
    contentType: file.type,
    cacheControl: '3600',
    upsert: false,
  });

  if (error) {
    console.warn('PETLINK: error al subir la foto a Supabase Storage:', error.message);
    if (/bucket not found/i.test(error.message)) {
      throw new Error(
        'El almacenamiento de fotos no está configurado en Supabase (bucket reportes-mascotas).'
      );
    }
    if (/row-level security|unauthorized|not authorized/i.test(error.message)) {
      throw new Error('No tienes permiso para subir fotos. Cierra sesión y vuelve a entrar.');
    }
    throw new Error(`No se pudo subir la foto: ${error.message}`);
  }

  const { data: publicUrl } = supabase.storage.from(REPORT_PHOTOS_BUCKET).getPublicUrl(path);
  return { url: publicUrl.publicUrl, path };
}

/** Limpieza si el reporte no se pudo guardar después de subir la foto. */
export async function deleteReportPhoto(path: string): Promise<void> {
  const { error } = await supabase.storage.from(REPORT_PHOTOS_BUCKET).remove([path]);
  if (error) console.warn('PETLINK: no se pudo eliminar la foto huérfana:', error.message);
}
