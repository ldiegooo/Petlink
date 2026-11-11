export interface AdoptionPet {
  id: string;
  name: string;
  sex: 'Macho' | 'Hembra';
  age: string;
  sizeOrTag: string; // e.g. 'Mediano', 'Tranquila'
  location: string;
  shelterName: string;
  imageUrl: string;
  description?: string;
}
