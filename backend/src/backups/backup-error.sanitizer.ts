const MAX_ERROR_MESSAGE_LENGTH = 500;

/**
 * Sanitiza cualquier error antes de persistirlo en BackupRecord.errorMessage,
 * devolverlo en la API o registrarlo en logs, evitando exponer cadenas de
 * conexión, contraseñas, tokens Bearer, JWT o secretos de entorno.
 */
export function sanitizeBackupErrorMessage(error: unknown): string {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : 'Error inesperado al generar el respaldo.';

  let sanitized = raw
    .replace(/postgres(?:ql)?:\/\/[^\s'"<>]+/gi, '[POSTGRES_URI_REDACTED]')
    .replace(/mongodb(?:\+srv)?:\/\/[^\s'"<>]+/gi, '[MONGODB_URI_REDACTED]')
    .replace(
      /https?:\/\/[^@\s'"<>]+@[^\s'"<>]+/gi,
      '[URL_CREDENTIALS_REDACTED]',
    )
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
    .replace(
      /eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g,
      '[JWT_REDACTED]',
    )
    .replace(
      /\b(password|passwd|pwd|secret|token|api[_-]?key|service[_-]?role[_-]?key|access[_-]?token|private[_-]?key)\b(\s*[:=]\s*)([^\s,;'"}\]]+)/gi,
      '$1$2[REDACTED]',
    )
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!sanitized) {
    sanitized = 'No se pudo completar el respaldo debido a un error interno.';
  }

  if (sanitized.length > MAX_ERROR_MESSAGE_LENGTH) {
    sanitized = `${sanitized.slice(0, MAX_ERROR_MESSAGE_LENGTH - 3)}...`;
  }

  return sanitized;
}
