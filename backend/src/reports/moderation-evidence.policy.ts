import { BadRequestException } from '@nestjs/common';
import {
  SupabaseJwtVerifier,
  isValidUuid,
} from '../auth/supabase-jwt.verifier';
import { REPORT_PHOTOS_BUCKET } from './report-photos.policy';

/**
 * Buckets permitidos de Supabase Storage para evidencias de denuncias de maltrato
 * y retiros indebidos:
 * - `reportes-mascotas`: bucket existente en `backend/supabase/storage_fotos_reportes.sql`.
 * - `evidencias-denuncias`: bucket privado dedicado (requiere provisión SQL manual en Supabase).
 */
export const MODERATION_EVIDENCE_BUCKETS = [
  REPORT_PHOTOS_BUCKET,
  'evidencias-denuncias',
] as const;

export const MIN_MODERATION_EVIDENCES = 1;
export const MAX_MODERATION_EVIDENCES = 5;

const EVIDENCE_FILE_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp|pdf)$/i;

/**
 * Valida que todas las evidencias de una denuncia pertenezcan exclusivamente a
 * Supabase Storage de PETLINK dentro de la carpeta del usuario autenticado (`<supabaseUid>`).
 *
 * Formatos permitidos:
 * 1. Ruta de objeto: `<bucket>/<supabaseUid>/<uuid>.(jpg|jpeg|png|webp|pdf)`
 * 2. URL de Supabase Storage del proyecto configurado (`SUPABASE_URL`):
 *    `<SUPABASE_ORIGIN>/storage/v1/object/(public|authenticated)/<bucket>/<supabaseUid>/<uuid>.(jpg|jpeg|png|webp|pdf)`
 *
 * Rechaza esquemas peligrosos (`javascript:`, `data:`, `file:`), URLs externas,
 * proyectos Supabase ajenos, buckets no autorizados, carpetas de otros usuarios,
 * traversal de rutas (`..`, `\`), query/fragmentos y duplicados.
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
      'Las evidencias deben enviarse como un arreglo de rutas o URLs válidas de PETLINK.',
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
        'Cada evidencia debe ser una ruta o URL segura de Supabase Storage de PETLINK sin caracteres inválidos ni traversal.',
      );
    }

    const objectPath = extractAllowedObjectPath(trimmed, allowedOrigin);
    if (!objectPath) {
      throw new BadRequestException(
        'Las evidencias deben subirse a Supabase Storage de PETLINK dentro de la carpeta del usuario autenticado (buckets permitidos: reportes-mascotas, evidencias-denuncias).',
      );
    }

    const segments = objectPath.split('/');
    if (segments.length !== 3) {
      throw new BadRequestException(
        'Formato de ruta de evidencia inválido. Esperado: <bucket>/<uid>/<uuid>.<ext>.',
      );
    }

    const [bucket, ownerFolder, fileName] = segments;
    if (
      !(MODERATION_EVIDENCE_BUCKETS as readonly string[]).includes(bucket) ||
      ownerFolder !== supabaseUid ||
      !EVIDENCE_FILE_REGEX.test(fileName)
    ) {
      throw new BadRequestException(
        'Las evidencias deben pertenecer a su propia carpeta en un bucket autorizado de PETLINK y tener extensión jpg, jpeg, png, webp o pdf.',
      );
    }

    const canonicalKey = objectPath.toLowerCase();
    if (seen.has(canonicalKey)) {
      throw new BadRequestException(
        'No se permiten evidencias duplicadas en la misma denuncia.',
      );
    }
    seen.add(canonicalKey);
    normalized.push(trimmed);
  }

  return normalized;
}

function extractAllowedObjectPath(
  candidate: string,
  allowedOrigin: string | null,
): string | null {
  if (/^[a-z][a-z0-9+.-]*:/i.test(candidate)) {
    // Es una URL con esquema: solo se acepta el origen oficial de Supabase Storage del proyecto
    if (!allowedOrigin) {
      return null;
    }
    const publicPrefix = `${allowedOrigin}/storage/v1/object/public/`;
    const authPrefix = `${allowedOrigin}/storage/v1/object/authenticated/`;

    if (candidate.startsWith(publicPrefix)) {
      return candidate.slice(publicPrefix.length);
    }
    if (candidate.startsWith(authPrefix)) {
      return candidate.slice(authPrefix.length);
    }
    return null;
  }

  // Ruta relativa de objeto (`<bucket>/<uid>/<archivo>`)
  return candidate;
}
