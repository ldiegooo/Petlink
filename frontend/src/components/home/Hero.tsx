import { useState } from 'react';
import { Heart, Check, AlertTriangle, MapPin, Eye } from 'lucide-react';
import { PetReport } from '../../types/report';
import { ValidatedMapSighting } from '../../types/sighting';
import { INITIAL_REPORTS } from '../../data/initialReports';
import { InteractivePetMap } from '../map/InteractivePetMap';

interface HeroProps {
  onSelectMapCategory?: (category: string) => void;
  reports?: PetReport[];
  validatedSightings?: ValidatedMapSighting[];
  onSelectReport?: (report: PetReport) => void;
}

export const Hero = ({
  onSelectMapCategory,
  reports,
  validatedSightings = [],
  onSelectReport,
}: HeroProps) => {
  const [activeMapFilter, setActiveMapFilter] = useState<'Todos' | 'Perros' | 'Gatos' | 'Otros'>('Todos');

  const mapFilters: ('Todos' | 'Perros' | 'Gatos' | 'Otros')[] = ['Todos', 'Perros', 'Gatos', 'Otros'];

  const handleFilterClick = (filter: 'Todos' | 'Perros' | 'Gatos' | 'Otros') => {
    setActiveMapFilter(filter);
    if (onSelectMapCategory) {
      onSelectMapCategory(filter);
    }
  };

  const displayedReports = (reports && reports.length > 0) ? reports : INITIAL_REPORTS;

  return (
    <section id="inicio" className="pt-8 pb-10 sm:pt-12 sm:pb-12 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          {/* Left Column: Copy */}
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-block">
              <span className="text-[12px] sm:text-xs font-bold tracking-wider text-petlink-green-600 uppercase">
                Cada reencuentro empieza contigo
              </span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[3.25rem] font-extrabold text-gray-900 tracking-tight leading-[1.15]">
              Hagamos que <br />
              vuelvan a casa.
            </h1>

            <p className="text-base sm:text-lg text-gray-600 leading-relaxed max-w-xl">
              Conectamos a quienes buscan con quienes encuentran. Tu ayuda puede reunir a una mascota con su familia.
            </p>

            {/* Trust badge */}
            <div className="pt-2 flex items-center gap-4">
              <div className="w-11 h-11 rounded-full bg-petlink-green-50 text-petlink-green-700 flex items-center justify-center shrink-0 border border-petlink-green-100">
                <Heart className="w-5 h-5 fill-petlink-green-600 text-petlink-green-600" />
              </div>
              <div>
                <p className="text-sm font-bold text-gray-900">
                  Más de 2.400 historias de regreso
                </p>
                <p className="text-xs text-gray-500">
                  Una comunidad que mira, comparte y ayuda.
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Leaflet & OpenStreetMap Interactive Map Card */}
          <div className="lg:col-span-6">
            <div className="bg-white rounded-3xl border border-gray-200/90 shadow-sm overflow-hidden transition-all hover:shadow-md">
              {/* Map Header */}
              <div className="p-5 pb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-gray-900">
                    Mapa de reportes de mascotas
                  </h3>
                  <p className="text-xs text-gray-500 font-medium">
                    {displayedReports.length} reportes activos en tu zona (OpenStreetMap)
                  </p>
                </div>

                {/* Filter Chips inside card header */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  {mapFilters.map((filter) => (
                    <button
                      key={filter}
                      onClick={() => handleFilterClick(filter)}
                      className={`text-xs px-2.5 py-1 rounded-full font-medium transition-colors shadow-sm ${
                        activeMapFilter === filter
                          ? 'bg-petlink-green-600 text-white'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200 border border-gray-200'
                      }`}
                    >
                      {filter}
                    </button>
                  ))}
                </div>
              </div>

              {/* Map Canvas: OpenStreetMap + Leaflet + Geolocation API */}
              <div className="relative w-full overflow-hidden">
                <InteractivePetMap
                  reports={displayedReports}
                  validatedSightings={validatedSightings}
                  selectedCategory={activeMapFilter}
                  onSelectCategory={handleFilterClick}
                  onSelectReport={onSelectReport}
                  className="h-72 sm:h-80 w-full"
                />
              </div>

              {/* Map Footer Legend (RNF-11, RB-11) */}
              <div className="bg-[#1E3F2A] px-4 py-2.5 flex flex-wrap items-center justify-between gap-y-2 gap-x-4 text-[11px] text-white/90">
                <div className="flex items-center gap-1.5">
                  <div className="w-3.5 h-3.5 rounded-full bg-amber-500 flex items-center justify-center">
                    <AlertTriangle className="w-2 h-2 text-white" />
                  </div>
                  <span>Perdido</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3.5 h-3.5 rounded-full bg-emerald-500 flex items-center justify-center">
                    <Check className="w-2 h-2 text-white stroke-[3]" />
                  </div>
                  <span>Encontrado</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3.5 h-3.5 rounded-full bg-blue-500 flex items-center justify-center">
                    <Eye className="w-2 h-2 text-white" />
                  </div>
                  <span>Avistamiento validado</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3.5 h-3.5 rounded-full bg-blue-600 border border-white flex items-center justify-center">
                    <MapPin className="w-2 h-2 text-white" />
                  </div>
                  <span>Mi ubicación</span>
                </div>
                <div className="flex items-center gap-1.5 text-white/70">
                  <span className="w-3 h-3 rounded-full border border-dashed border-emerald-300 inline-block"></span>
                  <span>Zona aprox. (Privacidad RNF-11)</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
