import { ArrowRight, MapPin, Heart, Home } from 'lucide-react';
import { AdoptionPet } from '../../types/adoption';

interface AdoptionsSectionProps {
  adoptions: AdoptionPet[];
  onSelectPet: (pet: AdoptionPet) => void;
  onViewAllAdoptions: () => void;
  onViewShelters: () => void;
}

export const AdoptionsSection = ({
  adoptions,
  onSelectPet,
  onViewAllAdoptions,
  onViewShelters,
}: AdoptionsSectionProps) => {
  return (
    <section id="adopciones" className="py-14 sm:py-16 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-[12px] font-bold tracking-wider text-petlink-green-600 uppercase">
              También hay nuevos comienzos
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">
              Un hogar cambia una vida.
            </h2>
            <p className="text-sm sm:text-base text-gray-600">
              Adopta con calma, información y el acompañamiento de un refugio.
            </p>
          </div>
          <button
            onClick={onViewAllAdoptions}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-petlink-green-700 hover:text-petlink-green-800 transition-colors shrink-0"
          >
            <span>Ver adopciones</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Cards Row: 2 Adoption Cards + 1 Shelter Callout */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {adoptions.map((pet) => (
            <div
              key={pet.id}
              onClick={() => onSelectPet(pet)}
              className="bg-white rounded-2xl border border-gray-200/90 p-3 sm:p-4 shadow-sm hover:shadow-md transition-all cursor-pointer flex flex-row items-stretch gap-4 group"
            >
              <div className="w-32 sm:w-36 h-36 rounded-xl overflow-hidden shrink-0 bg-gray-100">
                <img
                  src={pet.imageUrl}
                  alt={`Mascota en adopción: ${pet.name}`}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  loading="lazy"
                />
              </div>
              <div className="flex flex-col justify-between py-1 flex-1">
                <div>
                  <h3 className="font-bold text-lg text-gray-900 group-hover:text-petlink-green-700 transition-colors">
                    {pet.name}
                  </h3>
                  <p className="text-xs text-gray-500 font-medium mt-0.5">
                    {pet.sex} · {pet.age} · {pet.sizeOrTag}
                  </p>
                  <div className="flex items-center gap-1.5 text-xs text-gray-600 mt-2.5">
                    <MapPin className="w-3 h-3 text-gray-400 shrink-0" />
                    <span className="truncate">{pet.location} · {pet.shelterName}</span>
                  </div>
                </div>

                <div className="pt-3">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-petlink-green-700 group-hover:text-petlink-green-800">
                    Conoce a {pet.name} <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            </div>
          ))}

          {/* Card 3: Shelter Promo */}
          <div
            id="refugios"
            className="bg-[#E1EFE6] rounded-2xl p-6 sm:p-7 flex flex-col justify-between shadow-xs"
          >
            <div>
              <div className="w-10 h-10 rounded-xl bg-white/70 text-petlink-green-800 flex items-center justify-center mb-4">
                <Home className="w-5 h-5" />
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-emerald-950 tracking-tight leading-snug">
                Quienes los cuidan también necesitan apoyo.
              </h3>
              <p className="text-xs sm:text-sm text-emerald-900/85 mt-2 leading-relaxed">
                Conoce refugios de tu zona y descubre cómo colaborar.
              </p>
            </div>

            <div className="pt-6">
              <button
                onClick={onViewShelters}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-900 hover:text-emerald-950 transition-colors"
              >
                <span>Conocer los refugios</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Shelter Disclaimer */}
        <div className="pt-2 flex items-center gap-2 text-xs text-gray-500">
          <Heart className="w-3.5 h-3.5 text-gray-400" />
          <span>Una decisión para toda la vida. Todos los perfiles son publicados por refugios.</span>
        </div>
      </div>
    </section>
  );
};
