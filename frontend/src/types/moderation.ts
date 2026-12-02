/**
 * Tipos de Moderación Administrativa y Denuncias Ciudadanas (S4-10: RF-22, RF-23, RF-30, RB-26).
 * Alineados estrictamente con:
 * - `backend/src/abuse-reports/`
 * - `backend/src/unlawful-removals/`
 * - `backend/src/reports/moderation-evidence.policy.ts`
 */

export type AbuseReportReviewStatus =
  | 'PENDIENTE'
  | 'EN_REVISION'
  | 'ATENDIDO'
  | 'DESCARTADO';

export type UnlawfulRemovalReceptionStatus = 'RECIBIDA';

/**
 * Decisión Pendiente 2 ERS 2.2 / PETLINK_MONGO.md Sec. 3.5:
 * Estrictamente solo PENDIENTE y EN_REVISION (sin dictamen definitivo).
 */
export type UnlawfulRemovalReviewStatus = 'PENDIENTE' | 'EN_REVISION';

export interface ModerationGeoPoint {
  type: 'Point';
  /** GeoJSON: [longitud, latitud] */
  coordinates: [number, number];
  referencia?: string;
}

// ─── Denuncias de maltrato animal (RF-22, RF-23) ────────────────────────────

export interface CreateAbuseReportPayload {
  descripcion: string;
  tipoSituacion?: string;
  ubicacion: ModerationGeoPoint;
  fechaReporte?: string;
  evidencias: string[];
}

export interface ModerateAbuseReportPayload {
  estadoRevision: AbuseReportReviewStatus;
  observaciones?: string;
}

export interface AbuseReportModerationInfo {
  revisadoPor?: string | null;
  fechaRevision?: string | null;
  observaciones?: string | null;
}

export interface AbuseReportRecord {
  _id: string;
  id?: string;
  usuarioId: string;
  descripcion: string;
  tipoSituacion?: string | null;
  ubicacion: ModerationGeoPoint;
  fechaReporte: string;
  evidencias: string[];
  estadoRevision: AbuseReportReviewStatus;
  moderacion?: AbuseReportModerationInfo | null;
  creadoEn: string;
  actualizadoEn: string;
  versionEsquema?: number;
}

export interface AbuseReportsListResponse {
  data: AbuseReportRecord[];
  meta: {
    total: number;
  };
}

// ─── Denuncias por retiro o traslado indebido (RF-30, RB-26) ────────────────

export interface PersonaSenaladaPayload {
  usuarioId?: string | null;
  descripcion: string;
}

export interface CreateUnlawfulRemovalPayload {
  personaSenalada: PersonaSenaladaPayload;
  descripcion: string;
  fechaEvento: string;
  ubicacion: ModerationGeoPoint;
  evidencias: string[];
}

export interface ReviewUnlawfulRemovalPayload {
  estadoRevision: UnlawfulRemovalReviewStatus;
  observaciones?: string;
}

/**
 * Proyección confidencial devuelta al denunciante (RB-26):
 * Expone únicamente estado general y marcas temporales, omitiendo personaSenalada,
 * evidencias, ubicación exacta y notas internas de revisión.
 */
export interface UnlawfulRemovalReporterStatus {
  _id: string;
  id: string;
  estadoRecepcion: UnlawfulRemovalReceptionStatus;
  estadoRevision: UnlawfulRemovalReviewStatus;
  fechaEvento: string;
  creadoEn: string;
  actualizadoEn: string;
}

export interface UnlawfulRemovalReporterListResponse {
  data: UnlawfulRemovalReporterStatus[];
  meta: {
    total: number;
  };
}

export interface UnlawfulRemovalAdminRevisionInfo {
  revisadoPor?: string | null;
  fechaRevision?: string | null;
  observaciones?: string | null;
}

export interface AdminUnlawfulRemovalRecord {
  _id: string;
  id?: string;
  denuncianteId: string;
  personaSenalada: {
    usuarioId?: string | null;
    descripcion: string;
  };
  descripcion: string;
  fechaEvento: string;
  ubicacion: ModerationGeoPoint;
  evidencias: string[];
  estadoRecepcion: UnlawfulRemovalReceptionStatus;
  estadoRevision: UnlawfulRemovalReviewStatus;
  estadoResolucion?: string;
  revision?: UnlawfulRemovalAdminRevisionInfo | null;
  creadoEn: string;
  actualizadoEn: string;
  versionEsquema?: number;
}

export interface AdminUnlawfulRemovalsListResponse {
  data: AdminUnlawfulRemovalRecord[];
  meta: {
    total: number;
  };
}
