import { AdoptionPet } from '../types/adoption';

/**
 * Datos estáticos para demostración visual de la sección de adopción.
 * Publicados ilustrativamente en nombre de refugios verificados.
 */
export const INITIAL_ADOPTIONS: AdoptionPet[] = [
  {
    id: 'ADOPT-001',
    name: 'Milo',
    sex: 'Macho',
    age: '2 años',
    sizeOrTag: 'Mediano',
    location: 'Morelia, Michoacán',
    shelterName: 'Huellas Amigas',
    imageUrl: 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=800&q=80',
    description: 'Tranquilo, sociable con otros perros y acostumbrado a paseos por la ciudad.'
  },
  {
    id: 'ADOPT-002',
    name: 'Oliva',
    sex: 'Hembra',
    age: '1 año',
    sizeOrTag: 'Tranquila',
    location: 'Morelia, Michoacán',
    shelterName: 'Huellas Amigas',
    imageUrl: 'https://images.unsplash.com/photo-1495360010541-f48722b34f7d?auto=format&fit=crop&w=800&q=80',
    description: 'Gatita dulce y calmada que adora los rincones con luz de sol.'
  }
];
