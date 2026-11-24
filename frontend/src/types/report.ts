export type ReportKind = 'lost' | 'found' | 'sighting';

export type ReportBadge = 'SE BUSCA' | 'ENCONTRADO' | 'AVISTAMIENTO';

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
}

export type FilterKind = 'Todos los reportes' | 'Perdidos' | 'Encontrados';
