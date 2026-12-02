import { BadRequestException } from '@nestjs/common';
import {
  SupabaseJwtVerifier,
  isValidUuid,
} from '../auth/supabase-jwt.verifier';

/**
 * Bucket privado dedicado de Supabase Storage para evidencias confidenciales
 * de denuncias de maltrato animal y retiros indebidos (RB-26).
 * Provisionado en `backend/supabase/storage_evidencias_denuncias.sql` (`public = false`).
 */
export const MODERATION_EVIDENCES_BUCKET = 'evidencias-denuncias';

export const MODERATION_EVIDENCE_BUCKETS = [
  MODERATION_EVIDENCES_BUCKET,
] as const;

export const MIN_MODERATION_EVIDENCES = 1;
export const MAX_MODERATION_EVIDENCES = 5;

const EVIDENCE_FILE_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp|pdf)$/i;

/**
 * Valida que todas las evidencias de una denuncia pertenezcan exclusivamente al
 * bucket privado `evidencias-denuncias` de Supabase Storage de PETLINK dentro de
 * la carpeta del usuario autenticado (`<supabaseUid>`) y normaliza el resultado
 * a rutas canónicas de almacenamiento (`evidencias-denuncias/<supabaseUid>/<uuid>.<ext>`).
 *
 * Formatos aceptados en entrada:
 * 1. Ruta canónica de almacenamiento: `evidencias-denuncias/<supabaseUid>/<uuid>.(jpg|jpeg|png|webp|pdf)`
 * 2. Ruta autenticada equivalente del proyecto configurado (`SUPABASE_URL`):
 *    `<SUPABASE_ORIGIN>/storage/v1/object/authenticated/evidencias-denuncias/<supabaseUid>/<uuid>.(jpg|jpeg|png|webp|pdf)`
 *
 * Rechaza estrictamente URLs públicas (`/storage/v1/object/public/`), buckets públicos
 * como `reportes-mascotas`, esquemas peligrosos (`javascript:`, `data:`, `file:`),
 * dominios externos, carpetas de otros usuarios, traversal (`..`, `\`), query/fragmentos y duplicados.
 */
export function assertOwnedModerationEvidences(
  evidencias: unknown,
  supabaseUid: string,
  supabaseUrl?: string,
): string[] {
  if (!isValidUuid(supabaseUid)) {
    throw new BadRequestException('Identidad de usuario inválida.');
  }

  if (!Array.isArray(evidencias)) {
    throw new BadRequestException(
      'Las evidencias deben enviarse como un arreglo de rutas privadas válidas de PETLINK.',
    );
  }

  if (
    evidencias.length < MIN_MODERATION_EVIDENCES ||
    evidencias.length > MAX_MODERATION_EVIDENCES
  ) {
    throw new BadRequestException(
      `Debe incluir entre ${MIN_MODERATION_EVIDENCES} y ${MAX_MODERATION_EVIDENCES} evidencias válidas.`,
    );
  }

  const issuer = SupabaseJwtVerifier.resolveIssuer(supabaseUrl);
  const allowedOrigin = issuer ? issuer.replace(/\/auth\/v1$/, '') : null;

  const normalized: string[] = [];
  const seen = new Set<string>();

  for (const rawItem of evidencias) {
    if (typeof rawItem !== 'string') {
      throw new BadRequestException('Evidencia inválida.');
    }

    const trimmed = rawItem.trim();
    if (
      !trimmed ||
      trimmed.includes('..') ||
      trimmed.includes('\\') ||
      trimmed.includes('?') ||
      trimmed.includes('#') ||
      /[\u0000-\u001F\u007F]/.test(trimmed)
    ) {
      throw new BadRequestException(
        'Cada evidencia debe ser una ruta segura del bucket privado evidencias-denuncias sin caracteres inválidos ni traversal.',
      );
    }

    const objectPath = extractAllowedPrivateObjectPath(trimmed, allowedOrigin);
    if (!objectPath) {
      throw new BadRequestException(
        'Las evidencias confidenciales no pueden usar URLs públicas; deben almacenarse en el bucket privado evidencias-denuncias dentro de la carpeta del usuario autenticado.',
      );
    }

    const segments = objectPath.split('/');
    if (segments.length !== 3) {
      throw new BadRequestException(
        'Formato de ruta de evidencia inválido. Esperado: evidencias-denuncias/<uid>/<uuid>.<ext>.',
      );
    }

    const [bucket, ownerFolder, fileName] = segments;
    if (
      !(MODERATION_EVIDENCE_BUCKETS as readonly string[]).includes(bucket) ||
      ownerFolder !== supabaseUid ||
      !EVIDENCE_FILE_REGEX.test(fileName)
    ) {
      throw new BadRequestException(
        'Las evidencias deben pertenecer a su propia carpeta en el bucket privado evidencias-denuncias y tener extensión jpg, jpeg, png, webp o pdf.',
      );
    }

    const canonicalKey = objectPath.toLowerCase();
    if (seen.has(canonicalKey)) {
      throw new BadRequestException(
        'No se permiten evidencias duplicadas en la misma denuncia.',
      );
    }
    seen.add(canonicalKey);
    normalized.push(objectPath);
  }

  return normalized;
}

function extractAllowedPrivateObjectPath(
  candidate: string,
  allowedOrigin: string | null,
): string | null {
  if (/^[a-z][a-z0-9+.-]*:/i.test(candidate)) {
    // Nunca aceptar `/storage/v1/object/public/` para evidencias confidenciales
    if (!allowedOrigin) {
      return null;
    }
    const authPrefix = `${allowedOrigin}/storage/v1/object/authenticated/`;
    if (candidate.startsWith(authPrefix)) {
      return candidate.slice(authPrefix.length);
    }
    return null;
  }

  // Ruta relativa canónica de almacenamiento (`evidencias-denuncias/<uid>/<archivo>`)
  return candidate;
}
