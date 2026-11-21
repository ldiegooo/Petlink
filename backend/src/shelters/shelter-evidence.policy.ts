import { BadRequestException } from '@nestjs/common';

/**
 * Bucket privado para documentos y evidencias de verificación de refugios.
 * Se almacenan rutas de objetos de Supabase Storage (no URLs públicas ni externas):
 * `evidencias-refugios/<supabaseUid>/<uuid>.(pdf|jpg|png|webp)`
 */
export const SHELTER_EVIDENCES_BUCKET = 'evidencias-refugios';
export const MAX_SHELTER_EVIDENCES = 5;

const EVIDENCE_FILE_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|jpg|png|webp)$/i;

/**
 * Valida que cada ruta de evidencia sea una ruta de objeto de Supabase Storage
 * dentro de la carpeta del usuario autenticado (`<supabaseUid>`).
 * Rechaza URLs externas (`http://`, `https://`), otros buckets, carpetas de
 * otros usuarios, path traversal (`..`) o extensiones no permitidas.
 */
export function assertOwnedShelterEvidencePaths(
  evidencePaths: unknown,
  supabaseUid: string,
): string[] {
  if (evidencePaths === undefined || evidencePaths === null) {
    return [];
  }
  if (!Array.isArray(evidencePaths)) {
    throw new BadRequestException(
      'Las rutas de evidencia deben ser un arreglo',
    );
  }
  if (evidencePaths.length > MAX_SHELTER_EVIDENCES) {
    throw new BadRequestException(
      `Se permiten como máximo ${MAX_SHELTER_EVIDENCES} documentos de evidencia`,
    );
  }

  const expectedPrefix = `${SHELTER_EVIDENCES_BUCKET}/${supabaseUid}/`;
  const normalized: string[] = [];
  const seen = new Set<string>();

  for (const rawPath of evidencePaths) {
    if (typeof rawPath !== 'string') {
      throw new BadRequestException('Ruta de evidencia inválida');
    }
    const trimmed = rawPath.trim();
    if (
      trimmed.includes('..') ||
      trimmed.includes('\\') ||
      /^[a-z]+:/i.test(trimmed) ||
      !trimmed.startsWith(expectedPrefix)
    ) {
      throw new BadRequestException(
        'Las evidencias deben ser rutas de objetos de Supabase Storage dentro de la carpeta propia del solicitante (evidencias-refugios/<uid>/<archivo>)',
      );
    }

    const fileName = trimmed.slice(expectedPrefix.length);
    if (!EVIDENCE_FILE_REGEX.test(fileName)) {
      throw new BadRequestException(
        'Formato de archivo de evidencia no permitido. Use un UUID con extensión pdf, jpg, png o webp',
      );
    }

    const canonicalKey = trimmed.toLowerCase();
    if (seen.has(canonicalKey)) {
      throw new BadRequestException(
        'No se permiten rutas de evidencia duplicadas en la misma solicitud',
      );
    }
    seen.add(canonicalKey);

    normalized.push(trimmed);
  }

  return normalized;
}
