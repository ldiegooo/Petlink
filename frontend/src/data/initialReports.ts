import { PetReport } from '../types/report';

/**
 * Datos estáticos para demostración visual de la interfaz.
 * No representan registros reales ni persistidos en base de datos.
 */
export const INITIAL_REPORTS: PetReport[] = [
  {
    id: 'REP-001',
    name: 'Luna',
    kind: 'lost',
    badge: 'SE BUSCA',
    species: 'Perro',
    traits: ['Hembra', 'Mediana', 'Collar rojo'],
    location: 'Centro Histórico, Morelia',
    timeAgo: 'Hace 2 horas',
    imageUrl: 'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=800&q=80',
    description: 'Perrita cariñosa color dorado con collar rojo visible. Se asustó con el tráfico y se alejó del parque.',
    coordinates: { lat: 19.7037, lng: -101.1924 }
  },
  {
    id: 'REP-002',
    name: 'Gato encontrado',
    kind: 'found',
    badge: 'ENCONTRADO',
    species: 'Gato',
    traits: ['Macho', 'Atigrado', 'Sin collar'],
    location: 'Ventura Puente, Morelia',
    timeAgo: 'Hace 3 horas',
    imageUrl: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=800&q=80',
    description: 'Gato atigrado gris y blanco descansando sobre un muro de piedra en el parque. Tranquilo y bien cuidado.',
    coordinates: { lat: 19.6925, lng: -101.185 }
  },
  {
    id: 'REP-003',
    name: 'Bruno',
    kind: 'lost',
    badge: 'SE BUSCA',
    species: 'Perro',
    traits: ['Macho', 'Grande', 'Microchip'],
    location: 'Altozano, Morelia',
    timeAgo: 'Hace 5 horas',
    imageUrl: 'https://images.unsplash.com/photo-1517849845537-4d257902454a?auto=format&fit=crop&w=800&q=80',
    description: 'Border collie blanco y negro con microchip registrado. Responde a su nombre y es muy amigable.',
    coordinates: { lat: 19.658, lng: -101.176 }
  },
  {
    id: 'REP-004',
    name: 'Nala',
    kind: 'lost',
    badge: 'SE BUSCA',
    species: 'Gato',
    traits: ['Hembra', 'Pequeña', 'Tricolor'],
    location: 'Chapultepec Sur, Morelia',
    timeAgo: 'Hace 6 horas',
    imageUrl: 'https://images.unsplash.com/photo-1573865526739-10659fec78a5?auto=format&fit=crop&w=800&q=80',
    description: 'Gatita tricolor de contextura pequeña vista cerca de jardineras. Es asustadiza.',
    coordinates: { lat: 19.691, lng: -101.172 }
  }
];
