import { BadRequestException } from '@nestjs/common';
import { SupabaseJwtVerifier } from '../auth/supabase-jwt.verifier';

/** Bucket público de Supabase Storage (backend/supabase/storage_fotos_reportes.sql). */
export const REPORT_PHOTOS_BUCKET = 'reportes-mascotas';
export const MAX_REPORT_PHOTOS = 5;

const FILE_NAME_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/i;

/**
 * Solo se aceptan fotos subidas por el propio usuario al Storage del proyecto:
 * `<SUPABASE_URL>/storage/v1/object/public/reportes-mascotas/<uid>/<uuid>.<ext>`.
 * Evita enlaces externos arbitrarios y reutilizar fotos de otros usuarios.
 */
export function assertOwnedPhotoUrls(
  fotos: unknown,
  supabaseUrl: string | undefined,
  supabaseUid: string,
): void {
  if (fotos === undefined || (Array.isArray(fotos) && fotos.length === 0)) {
    return;
  }
  const issuer = SupabaseJwtVerifier.resolveIssuer(supabaseUrl);
  if (!issuer || !Array.isArray(fotos)) {
    throw new BadRequestException('Fotografías no válidas');
  }
  const origin = issuer.replace(/\/auth\/v1$/, '');
  const prefix = `${origin}/storage/v1/object/public/${REPORT_PHOTOS_BUCKET}/${supabaseUid}/`;

  for (const foto of fotos) {
    if (
      typeof foto !== 'string' ||
      !foto.startsWith(prefix) ||
      !FILE_NAME_REGEX.test(foto.slice(prefix.length))
    ) {
      throw new BadRequestException(
        'Las fotografías deben subirse desde PETLINK a su propia carpeta de Supabase Storage',
      );
    }
  }
}
