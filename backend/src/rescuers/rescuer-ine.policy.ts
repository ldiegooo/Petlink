import { BadRequestException } from '@nestjs/common';

/**
 * Bucket estrictamente privado para el documento de identificación oficial (INE)
 * en solicitudes del rol global RESCATISTA (RF-25).
 * Formato de ruta de objeto: `rescuers-ine/<supabaseUid>/<uuid>.(pdf|jpg|png|webp)`
 */
export const RESCUERS_INE_BUCKET = 'rescuers-ine';

const INE_FILE_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|jpg|png|webp)$/i;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Valida que `inePath` sea una ruta de objeto en el bucket privado `rescuers-ine`
 * dentro de la carpeta del propio usuario (`<supabaseUid>`).
 * Rechaza URLs externas (`http://`, `https://`), otros buckets, carpetas de
 * otros usuarios, path traversal (`..`) o extensiones no permitidas.
 */
export function assertOwnedRescuerInePath(
  inePath: unknown,
  supabaseUid: string,
): string {
  if (typeof inePath !== 'string' || inePath.trim().length === 0) {
    throw new BadRequestException(
      'La ruta del documento INE es obligatoria (RF-25)',
    );
  }
  if (typeof supabaseUid !== 'string' || !UUID_REGEX.test(supabaseUid)) {
    throw new BadRequestException('Identidad de usuario inválida');
  }

  const trimmed = inePath.trim();
  const expectedPrefix = `${RESCUERS_INE_BUCKET}/${supabaseUid}/`;

  if (
    trimmed.includes('..') ||
    trimmed.includes('\\') ||
    /^[a-z]+:/i.test(trimmed) ||
    !trimmed.startsWith(expectedPrefix)
  ) {
    throw new BadRequestException(
      'El documento INE debe ser una ruta de objeto de Supabase Storage dentro de su carpeta privada (rescuers-ine/<uid>/<archivo>)',
    );
  }

  const fileName = trimmed.slice(expectedPrefix.length);
  if (!INE_FILE_REGEX.test(fileName)) {
    throw new BadRequestException(
      'Formato de archivo INE no permitido. Use un UUID con extensión pdf, jpg, png o webp',
    );
  }

  return trimmed;
}

/**
 * Verifica que una ruta almacenada en base de datos tenga estructura válida
 * del bucket privado `rescuers-ine/<uid>/<uuid>.<ext>` antes de firmarla.
 */
export function parseStoredRescuerInePath(inePath: unknown): {
  bucket: string;
  objectPath: string;
} {
  if (typeof inePath !== 'string') {
    throw new BadRequestException('Ruta de documento INE inválida');
  }
  const trimmed = inePath.trim();
  const prefix = `${RESCUERS_INE_BUCKET}/`;
  if (
    trimmed.includes('..') ||
    trimmed.includes('\\') ||
    /^[a-z]+:/i.test(trimmed) ||
    !trimmed.startsWith(prefix)
  ) {
    throw new BadRequestException('Ruta de documento INE corrupta o inválida');
  }

  const objectPath = trimmed.slice(prefix.length);
  const parts = objectPath.split('/');
  if (
    parts.length !== 2 ||
    !UUID_REGEX.test(parts[0]) ||
    !INE_FILE_REGEX.test(parts[1])
  ) {
    throw new BadRequestException('Estructura de objeto INE inválida');
  }

  return {
    bucket: RESCUERS_INE_BUCKET,
    objectPath,
  };
}
