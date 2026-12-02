/**
 * Tipos del módulo de Asistencia de IA Orientativa (S4-11 Parte 2: RF-31, RB-24).
 * Alineados estrictamente con `backend/src/ai/ai.service.ts`, `ai-rate-limit.guard.ts`
 * y `backend/src/ai/dto/match-suggestions.dto.ts`.
 */

export type AiReportType = 'PERDIDA' | 'ENCONTRADA';
export type AiPetSex = 'MACHO' | 'HEMBRA' | 'DESCONOCIDO';

export interface AiGeoPoint {
  type: 'Point';
  /** GeoJSON: [longitud, latitud] */
  coordinates: [number, number];
  referencia?: string;
}

export interface AiMascotaDetalleInput {
  nombre?: string;
  especie: string;
  raza?: string;
  color?: string;
  tamano?: string;
  sexo?: AiPetSex;
  edadAproximada?: string;
  caracteristicasDistintivas?: string;
}

export interface AiMatchByReportPayload {
  reporteId: string;
  limit?: number;
}

export interface AiMatchByAttributesPayload {
  tipoReporte: AiReportType;
  mascota: AiMascotaDetalleInput;
  ubicacion: AiGeoPoint;
  fechaEvento?: string;
  descripcion?: string;
  limit?: number;
}

export type AiMatchSuggestionsRequest =
  | AiMatchByReportPayload
  | AiMatchByAttributesPayload;

export interface AiEthicalSafeguards {
  isOrientativeOnly: true;
  isNonConclusive: true;
  requiresHumanReview: true;
  canConfirmReunification: false;
  canRejectEvidence: false;
  canMakeAdminDecisions: false;
  referenceRadiusKm: number;
  thresholdPendingDecision: string;
  disclaimer: string;
}

export interface AiImageIntegrityWarning {
  hasSuspiciousPatterns: boolean;
  orientativeNotice: string;
  flaggedUrls: string[];
}

export interface AiMatchFactorBreakdown {
  speciesScore: number;
  traitsScore: number;
  proximityScore: number;
  temporalScore: number;
  distanceKm: number | null;
  withinInitial3KmRadius: boolean;
  matchedFactors: string[];
}

export interface AiSuggestedMascota {
  nombre: string | null;
  especie: string;
  raza: string | null;
  color: string | null;
  tamano: string | null;
  sexo: string | null;
  caracteristicasDistintivas: string | null;
  fotos: string[];
}

export interface AiMatchSuggestionItem {
  reporteId: string;
  tipoReporte: AiReportType;
  estadoCaso: string;
  mascota: AiSuggestedMascota | null;
  descripcion: string | null;
  fechaEvento: string;
  ubicacionAproximada: {
    type: 'Point';
    coordinates: [number, number];
  } | null;
  similarityIndex: number;
  similarityPercentage: number;
  breakdown: AiMatchFactorBreakdown;
  imageAnalysis: AiImageIntegrityWarning;
  orientativeLabel: string;
}

export interface AiMatchSuggestionsResponse {
  safeguards: AiEthicalSafeguards;
  sourceSummary: {
    reporteId: string | null;
    tipoReporteAnalizado: AiReportType;
    tipoReporteBuscado: AiReportType;
    especie: string;
    imageAnalysis: AiImageIntegrityWarning;
  };
  suggestions: AiMatchSuggestionItem[];
  meta: {
    totalCandidatesEvaluated: number;
    totalSuggestionsReturned: number;
    referenceRadiusKm: number;
  };
}
