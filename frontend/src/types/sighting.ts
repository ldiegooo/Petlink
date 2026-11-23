/**
 * Tipos de datos para el módulo de Avistamientos Comunitarios (RF-26, RF-27, RB-10, RB-14).
 * Cumple con el esquema de la colección 'avistamientos' en Petlink_Mongo.md.
 */

export type SightingStatus = 'PENDIENTE' | 'VALIDADO' | 'DESCARTADO';

export interface Sighting {
  id: string;
  reporteId: string;
  usuarioId?: string;
  observacion: string;
  caracteristicasObservadas?: string;
  ubicacion: {
    type: 'Point';
    coordinates: [number, number]; // [longitud, latitud] GeoJSON
    referencia?: string;
  };
  eventDate: string; // Fecha declarada del avistamiento
  evidencia: string[]; // URLs de fotos de evidencia
  estadoRevision: SightingStatus;
  creadoEn: string;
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
