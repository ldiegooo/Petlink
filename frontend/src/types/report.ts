export type ReportKind = 'lost' | 'found' | 'sighting';

export type ReportBadge = 'SE BUSCA' | 'ENCONTRADO' | 'AVISTAMIENTO' | 'REUNIDA CON SU FAMILIA';

export type ReportCaseStatus =
  | 'PERDIDA'
  | 'ENCONTRADA'
  | 'BAJO_RESGUARDO'
  | 'REUNIDA_CON_SU_FAMILIA';

export type ReportPublicationStatus =
  | 'ACTIVO'
  | 'INACTIVO'
  | 'CERRADO_POR_USUARIO'
  | 'CERRADO_POR_ADMINISTRACION';

export interface PetReport {
  id: string;
  name: string;
  kind: ReportKind;
  badge: ReportBadge;
  species: 'Perro' | 'Gato' | 'Otro';
  traits: string[]; // e.g. ['Hembra', 'Mediana', 'Collar rojo']
  location: string; // e.g. 'Centro Histórico, Morelia'
  timeAgo: string; // e.g. 'Hace 2 horas'
  imageUrl: string;
  description: string;
  contactHint?: string;
  coordinates?: {
    lat: number;
    lng: number;
  };
  tipoReporte?: 'PERDIDA' | 'ENCONTRADA';
  estadoCaso?: ReportCaseStatus;
  estadoPublicacion?: ReportPublicationStatus;
  fechaEvento?: string;
  creadoEn?: string;
  actualizadoEn?: string;
}

export type FilterKind = 'Todos los reportes' | 'Perdidos' | 'Encontrados';
