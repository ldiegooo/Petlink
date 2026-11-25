/**
 * Tipos de datos para el módulo de Avistamientos Comunitarios (RF-26, RF-27, RB-10, RB-14).
 * Cumple con el esquema de la colección 'avistamientos' en Petlink_Mongo.md.
 */

export type SightingStatus = 'PENDIENTE' | 'VALIDADO' | 'DESCARTADO';

export interface Sighting {
  id: string;
  _id?: string;
  reporteId: string;
  usuarioId?: string;
  observacion: string;
  caracteristicasObservadas?: string | null;
  ubicacion: {
    type: 'Point';
    coordinates: [number, number]; // [longitud, latitud] GeoJSON
    referencia?: string;
  };
  ubicacionAproximada?: {
    type: 'Point';
    coordinates: [number, number];
  };
  eventDate: string; // Fecha declarada del avistamiento
  capturedAt?: string; // Fecha de recepción en el servidor
  evidencia: string[]; // URLs de fotos de evidencia
  estadoRevision: SightingStatus;
  fechaRevision?: string | null;
  observacionesRevision?: string | null;
  creadoEn: string;
}

export interface AdminSightingReportSummary {
  id: string;
  tipoReporte: string;
  estadoCaso: string;
  estadoPublicacion: string;
  nombreMascota?: string | null;
  especie?: string | null;
  descripcion?: string | null;
}

export interface AdminSighting extends Sighting {
  revisadoPor?: string | null;
  reporte?: AdminSightingReportSummary | null;
}

/**
 * Avistamiento público validado para renderizar en el mapa principal (GET /api/v1/sightings/map).
 * Solo incluye ubicación aproximada y datos públicos anonimizados (RF-26, RF-27, RB-10, RNF-11).
 */
export interface ValidatedMapSighting {
  id: string;
  _id?: string;
  reporteId: string;
  reporte?: {
    id: string;
    nombreMascota?: string | null;
    especie?: string | null;
    tipoReporte?: string | null;
  } | null;
  observacion: string;
  caracteristicasObservadas?: string | null;
  fotoUrl?: string | null;
  eventDate: string;
  capturedAt?: string;
  creadoEn: string;
  estadoRevision: 'VALIDADO';
  ubicacionAproximada: {
    type: 'Point';
    coordinates: [number, number]; // [longitud, latitud] aproximadas
  };
}

export interface CreateSightingPayload {
  reporteId: string;
  observacion: string;
  caracteristicasObservadas?: string;
  ubicacion: {
    type: 'Point';
    coordinates: [number, number]; // [longitud, latitud]
    referencia?: string;
  };
  eventDate: string;
  evidencia?: string[];
}
