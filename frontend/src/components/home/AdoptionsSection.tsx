import { ArrowRight, MapPin, Heart, Home, Sparkles, Building, CheckCircle2, Zap } from 'lucide-react';
import { AdoptionPet } from '../../types/adoption';

interface AdoptionsSectionProps {
  adoptions: AdoptionPet[];
  onSelectPet: (pet: AdoptionPet) => void;
  onApplyForAdoption?: (pet: AdoptionPet) => void;
  onViewAllAdoptions: () => void;
  onViewShelters: () => void;
}

export const AdoptionsSection = ({
  adoptions,
  onSelectPet,
  onApplyForAdoption,
  onViewAllAdoptions,
  onViewShelters,
}: AdoptionsSectionProps) => {
  // Mostrar los primeros 2 perfiles destacados en la sección de inicio
  const previewPets = adoptions.slice(0, 2);

  return (
    <section id="adopciones" className="py-14 sm:py-16 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-[12px] font-bold tracking-wider text-petlink-green-600 uppercase flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>También hay nuevos comienzos (RF-05)</span>
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">
              Un hogar cambia una vida.
            </h2>
            <p className="text-sm sm:text-base text-gray-600 max-w-xl">
              Adopta con calma, información y el acompañamiento de un refugio formalmente verificado.
            </p>
          </div>
          <button
            onClick={onViewAllAdoptions}
            className="inline-flex items-center gap-2 px-4 py-2 bg-petlink-green-50 hover:bg-petlink-green-100 text-petlink-green-700 text-sm font-bold rounded-xl transition-colors shrink-0 border border-petlink-green-200"
          >
            <span>Ver catálogo completo</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Cards Row: Adoption Cards + Shelter Callout */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {previewPets.length === 0 && (
            <div className="md:col-span-2 rounded-3xl border border-dashed border-gray-200 bg-gray-50 p-8 text-center text-sm text-gray-600">
              Todavía no hay mascotas publicadas por refugios verificados.
            </div>
          )}
          {previewPets.map((pet) => (
            <div
              key={pet.id}
              onClick={() => onSelectPet(pet)}
              className="bg-white rounded-3xl border border-gray-200/90 p-4 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between group"
            >
              <div>
                <div className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-gray-100 mb-3.5">
                  <img
                    src={pet.imageUrl || pet.photoPaths?.[0]}
                    alt={`Mascota en adopción: ${pet.name}`}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                  />
                  <div className="absolute top-2.5 left-2.5">
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-emerald-600 text-white uppercase tracking-wider shadow-xs">
                      Disponible
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-xl text-gray-900 group-hover:text-petlink-green-700 transition-colors">
                    {pet.name}
                  </h3>
                  <span className="text-xs text-gray-500 font-medium">
                    {pet.sex === 'MACHO' ? 'Macho' : 'Hembra'} · {pet.ageDisplay || pet.age}
                  </span>
                </div>

                <p className="text-xs text-gray-600 mt-1 line-clamp-2 leading-relaxed">
                  {pet.description}
                </p>

                {/* Compatibility quick badges */}
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {pet.goodWithKids && (
                    <span className="text-[10px] font-semibold bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded flex items-center gap-1 border border-emerald-100">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Niños
                    </span>
                  )}
                  {pet.apartmentFriendly && (
                    <span className="text-[10px] font-semibold bg-blue-50 text-blue-800 px-2 py-0.5 rounded flex items-center gap-1 border border-blue-100">
                      <Building className="w-3 h-3 text-blue-600" /> Depa
                    </span>
                  )}
                  <span className="text-[10px] font-semibold bg-gray-50 text-gray-700 px-2 py-0.5 rounded flex items-center gap-1 border border-gray-200">
                    <Zap className="w-3 h-3 text-amber-500" /> Energía {pet.energyLevel.toLowerCase()}
                  </span>
                </div>
              </div>

              <div className="pt-4 border-t border-gray-100 flex items-center justify-between gap-2 mt-3">
                <div className="flex items-center gap-1 text-xs text-gray-500 truncate min-w-0">
                  <MapPin className="w-3 h-3 text-gray-400 shrink-0" />
                  <span className="truncate">{pet.shelterName}</span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-petlink-green-700 group-hover:underline">
                    Ficha médica
                  </span>
                  {pet.status === 'DISPONIBLE' && onApplyForAdoption && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onApplyForAdoption(pet);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold transition-colors shadow-xs"
                    >
                      Adoptar
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}

          {/* Card 3: Shelter Promo */}
          <div
            id="refugios"
            className="bg-[#E1EFE6] rounded-3xl p-6 sm:p-7 flex flex-col justify-between shadow-xs border border-emerald-200/60"
          >
            <div>
              <div className="w-11 h-11 rounded-2xl bg-white/90 text-petlink-green-800 flex items-center justify-center mb-4 shadow-xs">
                <Home className="w-5 h-5 text-petlink-green-700" />
              </div>
              <h3 className="text-xl font-extrabold text-emerald-950 tracking-tight leading-snug">
                Quienes los cuidan también necesitan apoyo.
              </h3>
              <p className="text-xs sm:text-sm text-emerald-900/85 mt-2 leading-relaxed">
                Conoce los refugios autorizados en Michoacán. Publican perfiles con control veterinario y reciben solicitudes de adopción responsable.
              </p>
            </div>

            <div className="pt-6">
              <button
                onClick={onViewShelters}
                className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-emerald-950 hover:text-emerald-900 bg-white/80 hover:bg-white px-4 py-2.5 rounded-xl transition-all shadow-xs"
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
          <span>Una decisión para toda la vida. Todos los perfiles son publicados por refugios verificados.</span>
        </div>
      </div>
    </section>
  );
};
