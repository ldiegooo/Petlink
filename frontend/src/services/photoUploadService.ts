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

// ─── Subida genérica a buckets del Sprint 3 ────────────────────────────────
// Ver backend/supabase/storage_refugios_rescatistas_adopciones.sql

export const SHELTER_EVIDENCES_BUCKET = 'evidencias-refugios';
export const RESCUERS_INE_BUCKET = 'rescuers-ine';
export const ADOPTION_PHOTOS_BUCKET = 'adopciones-mascotas';

const DOCUMENT_TYPES: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

/** Valida un documento (PDF o imagen) de hasta 10 MB. */
export function validateDocument(file: File): string | null {
  if (!DOCUMENT_TYPES[file.type]) {
    return `"${file.name}": formato no permitido. Usa PDF, JPG, PNG o WebP.`;
  }
  if (file.size > MAX_DOCUMENT_BYTES) {
    return `"${file.name}" supera 10 MB.`;
  }
  return null;
}

function describeStorageError(message: string, bucket: string): Error {
  if (/bucket not found/i.test(message)) {
    return new Error(
      `El almacenamiento "${bucket}" no está configurado en Supabase. Ejecuta storage_refugios_rescatistas_adopciones.sql.`
    );
  }
  if (/row-level security|unauthorized|not authorized/i.test(message)) {
    return new Error('No tienes permiso para subir este archivo. Cierra sesión y vuelve a entrar.');
  }
  return new Error(`No se pudo subir el archivo: ${message}`);
}

/**
 * Sube un archivo a `<bucket>/<uid>/<uuid>.<ext>` con la sesión real del usuario
 * y devuelve la RUTA del objeto con el prefijo del bucket, que es el formato que
 * validan los *.policy.ts del backend.
 */
export async function uploadToOwnFolder(
  bucket: string,
  file: File,
  allowedTypes: Record<string, string> = DOCUMENT_TYPES
): Promise<string> {
  const ext = allowedTypes[file.type];
  if (!ext) throw new Error(`"${file.name}": formato no permitido.`);
  if (!isSupabaseConfigured()) throw new AuthRequiredError();
  const { data } = await supabase.auth.getSession();
  const uid = data.session?.user.id;
  if (!uid) throw new AuthRequiredError();

  const objectPath = `${uid}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(objectPath, file, {
    contentType: file.type,
    cacheControl: '3600',
    upsert: false,
  });
  if (error) {
    console.warn(`PETLINK: error al subir a ${bucket}:`, error.message);
    throw describeStorageError(error.message, bucket);
  }
  return `${bucket}/${objectPath}`;
}

/** Sube una foto de mascota en adopción (bucket público). */
export function uploadAdoptionPhoto(file: File): Promise<string> {
  const invalid = validatePhoto(file);
  if (invalid) return Promise.reject(new Error(invalid));
  return uploadToOwnFolder(ADOPTION_PHOTOS_BUCKET, file, ALLOWED_TYPES);
}

/**
 * Sube una evidencia visual de denuncia (maltrato o retiro indebido) al bucket
 * autorizado `reportes-mascotas` (ver `backend/src/reports/moderation-evidence.policy.ts`).
 *
 * - Valida MIME (jpeg/png/webp) y tamaño máximo (5 MB) antes de subir.
 * - Se usa `reportes-mascotas` porque es el único bucket autorizado por la política
 *   que está provisionado en `backend/supabase/*.sql`; `evidencias-denuncias` no tiene
 *   script de creación ni políticas RLS en el repositorio.
 * - Si se indica `userId`, exige que coincida con la sesión real de Supabase para
 *   que la ruta quede en la carpeta del denunciante (el backend lo vuelve a verificar).
 * - Retorna la ruta `<bucket>/<uid>/<uuid>.(jpg|png|webp)` aceptada por el backend
 *   y reutilizable con `removeOwnObjects` si falla el guardado de la denuncia.
 */
export async function uploadModerationEvidence(
  file: File,
  userId?: string
): Promise<{ path: string }> {
  const invalid = validatePhoto(file);
  if (invalid) throw new Error(invalid);

  if (userId !== undefined) {
    if (!isSupabaseConfigured()) throw new AuthRequiredError();
    const { data } = await supabase.auth.getSession();
    const sessionUid = data.session?.user.id;
    if (!sessionUid) throw new AuthRequiredError();
    if (sessionUid !== userId) {
      throw new Error(
        'La sesión activa no coincide con el usuario que registra la denuncia. Cierra sesión y vuelve a entrar.'
      );
    }
  }

  const path = await uploadToOwnFolder(REPORT_PHOTOS_BUCKET, file, ALLOWED_TYPES);
  return { path };
}

/** Borra objetos propios ya subidos (limpieza si el envío del formulario falla). */
export async function removeOwnObjects(bucketPrefixedPaths: string[]): Promise<void> {
  const byBucket = new Map<string, string[]>();
  for (const full of bucketPrefixedPaths) {
    const [bucket, ...rest] = full.split('/');
    byBucket.set(bucket, [...(byBucket.get(bucket) ?? []), rest.join('/')]);
  }
  for (const [bucket, paths] of byBucket) {
    const { error } = await supabase.storage.from(bucket).remove(paths);
    if (error) console.warn(`PETLINK: no se pudieron limpiar archivos de ${bucket}:`, error.message);
  }
}

/**
 * URL firmada temporal (60 s) para ver un archivo privado. Funciona para el
 * dueño del archivo o para un ADMINISTRADOR (política petlink_s3_select_privados).
 */
export async function getPrivateFileUrl(bucketPrefixedPath: string): Promise<string> {
  const [bucket, ...rest] = bucketPrefixedPath.split('/');
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(rest.join('/'), 60);
  if (error || !data?.signedUrl) {
    throw new Error(
      `No se pudo abrir el archivo${error ? `: ${error.message}` : ''}. Verifica que tu cuenta sea administradora.`
    );
  }
  return data.signedUrl;
}
