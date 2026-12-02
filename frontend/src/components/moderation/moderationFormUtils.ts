export {
  validateAbuseReportFormInput,
  type AbuseReportFormFieldErrors,
  type AbuseReportFormInput,
  type AbuseReportFormValidationResult,
} from '../../services/moderationApi';

/**
 * Utilidades de formularios ciudadanos de denuncias (S4-10).
 * Sin dependencias externas: conversiones de fecha y validación integral previa al envío.
 */

/** Devuelve `YYYY-MM-DDTHH:mm` en hora local, útil para el atributo `max` del input. */
export function toLocalDateTimeInputValue(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

/**
 * Convierte el valor de un `datetime-local` (hora local) a ISO 8601 UTC.
 * Si el valor no es una fecha válida lo devuelve sin cambios para que la
 * validación del servicio emita el mensaje correspondiente.
 */
export function localDateTimeInputToIso(value: string): string {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toISOString();
}

export function formatModerationDate(value?: string | null): string {
  if (!value) return '—';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleString('es-MX');
}
