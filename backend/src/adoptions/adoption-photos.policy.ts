import { BadRequestException } from '@nestjs/common';

/**
 * Bucket público de Supabase Storage para fotografías de mascotas en adopción (RF-04).
 * Se almacenan rutas de objetos (no URLs externas ni arbitrarias):
 * `adopciones-mascotas/<supabaseUid>/<uuid>.(jpg|png|webp)`
 */
export const ADOPTION_PHOTOS_BUCKET = 'adopciones-mascotas';
export const MAX_ADOPTION_PHOTOS = 5;

const PHOTO_FILE_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/i;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Valida que `photoPaths` sea un arreglo de entre 1 y 5 rutas de objetos en el bucket
 * `adopciones-mascotas` dentro de la carpeta del propio usuario (`<supabaseUid>`).
 * Rechaza URLs arbitrarias (`http://`, `https://`), otros buckets, carpetas de otros
 * usuarios, path traversal (`..`), barras invertidas (`\`), extensiones no permitidas
 * y rutas duplicadas.
 */
export function assertOwnedAdoptionPhotoPaths(
  photoPaths: unknown,
  supabaseUid: string,
  options: { allowEmpty?: boolean } = {},
): string[] {
  if (typeof supabaseUid !== 'string' || !UUID_REGEX.test(supabaseUid)) {
    throw new BadRequestException('Identidad de usuario inválida');
  }
  if (!Array.isArray(photoPaths)) {
    throw new BadRequestException(
      'Las fotografías deben enviarse como un arreglo de rutas de objetos',
    );
  }
  if (!options.allowEmpty && photoPaths.length === 0) {
    throw new BadRequestException(
      'Debe incluir al menos una fotografía de la mascota en adopción (RF-04)',
    );
  }
  if (photoPaths.length > MAX_ADOPTION_PHOTOS) {
    throw new BadRequestException(
      `Se permiten como máximo ${MAX_ADOPTION_PHOTOS} fotografías por mascota`,
    );
  }

  const expectedPrefix = `${ADOPTION_PHOTOS_BUCKET}/${supabaseUid}/`;
  const normalized: string[] = [];
  const seen = new Set<string>();

  for (const rawPath of photoPaths) {
    if (typeof rawPath !== 'string') {
      throw new BadRequestException('Ruta de fotografía inválida');
    }
    const trimmed = rawPath.trim();
    if (
      trimmed.includes('..') ||
      trimmed.includes('\\') ||
      /^[a-z]+:/i.test(trimmed) ||
      !trimmed.startsWith(expectedPrefix)
    ) {
      throw new BadRequestException(
        'Las fotografías deben ser rutas de objetos de Supabase Storage dentro de su carpeta (adopciones-mascotas/<uid>/<archivo>)',
      );
    }

    const fileName = trimmed.slice(expectedPrefix.length);
    if (!PHOTO_FILE_REGEX.test(fileName)) {
      throw new BadRequestException(
        'Formato de archivo de fotografía no permitido. Use un UUID con extensión jpg, png o webp',
      );
    }

    const canonicalKey = trimmed.toLowerCase();
    if (seen.has(canonicalKey)) {
      throw new BadRequestException(
        'No se permiten rutas de fotografía duplicadas en la misma ficha',
      );
    }
    seen.add(canonicalKey);

    normalized.push(trimmed);
  }

  return normalized;
}
