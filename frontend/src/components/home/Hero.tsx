import { useState } from 'react';
import { Heart, PawPrint, Check } from 'lucide-react';

interface HeroProps {
  onSelectMapCategory?: (category: string) => void;
}

export const Hero = ({ onSelectMapCategory }: HeroProps) => {
  const [activeMapFilter, setActiveMapFilter] = useState<'Todos' | 'Perros' | 'Gatos' | 'Otros'>('Todos');

  const mapFilters: ('Todos' | 'Perros' | 'Gatos' | 'Otros')[] = ['Todos', 'Perros', 'Gatos', 'Otros'];

  const handleFilterClick = (filter: 'Todos' | 'Perros' | 'Gatos' | 'Otros') => {
    setActiveMapFilter(filter);
    if (onSelectMapCategory) {
      onSelectMapCategory(filter);
    }
  };

  // Mock pins for the map preview
  const pins = [
    { id: 1, top: '22%', left: '28%', type: 'paw' },
    { id: 2, top: '18%', left: '72%', type: 'paw' },
    { id: 3, top: '35%', left: '46%', type: 'paw' },
    { id: 4, top: '48%', left: '32%', type: 'paw' },
    { id: 5, top: '42%', left: '80%', type: 'paw' },
    { id: 6, top: '65%', left: '22%', type: 'paw' },
    { id: 7, top: '58%', left: '62%', type: 'paw' },
    { id: 8, top: '75%', left: '72%', type: 'check' },
    { id: 9, top: '30%', left: '86%', type: 'paw' },
    { id: 10, top: '62%', left: '88%', type: 'paw' },
  ];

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

          {/* Right Column: Stylized Map Card */}
          <div className="lg:col-span-6">
            <div className="bg-white rounded-3xl border border-gray-200/90 shadow-sm overflow-hidden transition-all hover:shadow-md">
              {/* Map Header */}
              <div className="p-5 pb-3">
                <h3 className="text-base font-bold text-gray-900">
                  Mapa de reportes de mascotas
                </h3>
                <p className="text-xs text-gray-500 font-medium">
                  300 reportes activos en tu zona
                </p>
              </div>

              {/* Map Canvas Illustration */}
              <div className="relative h-64 sm:h-72 w-full bg-[#EBF1EB] overflow-hidden select-none">
                {/* SVG Stylized Road Network Background */}
                <svg
                  className="absolute inset-0 w-full h-full opacity-60"
                  viewBox="0 0 500 300"
                  fill="none"
                  preserveAspectRatio="xMidYMid slice"
                >
                  {/* Subtle blocks */}
                  <rect x="20" y="20" width="100" height="70" rx="8" fill="#DDEADE" />
                  <rect x="140" y="20" width="120" height="120" rx="10" fill="#E2EEE3" />
                  <rect x="280" y="30" width="90" height="60" rx="6" fill="#DDEADE" />
                  <rect x="390" y="20" width="90" height="100" rx="8" fill="#E4EFE5" />
                  <rect x="30" y="110" width="90" height="140" rx="10" fill="#E2EEE3" />
                  <rect x="140" y="160" width="110" height="110" rx="12" fill="#D9E7DA" />
                  <rect x="270" y="110" width="100" height="130" rx="10" fill="#E2EEE3" />
                  <rect x="390" y="140" width="90" height="120" rx="8" fill="#DDEADE" />

                  {/* Curving roads */}
                  <path d="M 0 90 Q 250 80 500 130" stroke="#FFFFFF" strokeWidth="8" />
                  <path d="M 130 0 Q 140 180 120 300" stroke="#FFFFFF" strokeWidth="7" />
                  <path d="M 260 0 Q 270 200 280 300" stroke="#FFFFFF" strokeWidth="7" />
                  <path d="M 380 0 Q 370 180 390 300" stroke="#FFFFFF" strokeWidth="6" />
                  <path d="M 0 210 Q 300 240 500 190" stroke="#FFFFFF" strokeWidth="7" />
                </svg>

                {/* Pins */}
                {pins.map((pin) => (
                  <div
                    key={pin.id}
                    style={{ top: pin.top, left: pin.left }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-transform hover:scale-125"
                  >
                    {pin.type === 'check' ? (
                      <div className="w-6 h-6 rounded-full bg-petlink-green-600 text-white flex items-center justify-center shadow-md border-2 border-white">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </div>
                    ) : (
                      <div className="w-6 h-6 rounded-full bg-white text-petlink-green-600 flex items-center justify-center shadow-md border border-gray-100">
                        <PawPrint className="w-3.5 h-3.5 fill-petlink-green-600" />
                      </div>
                    )}
                  </div>
                ))}

                {/* Filter Chips inside map at bottom left */}
                <div className="absolute bottom-3 left-3 flex items-center gap-1.5 z-10">
                  {mapFilters.map((filter) => (
                    <button
                      key={filter}
                      onClick={() => handleFilterClick(filter)}
                      className={`text-xs px-3 py-1 rounded-full font-medium transition-colors shadow-sm ${
                        activeMapFilter === filter
                          ? 'bg-petlink-green-600 text-white'
                          : 'bg-white/95 text-gray-700 hover:bg-white border border-gray-200'
                      }`}
                    >
                      {filter}
                    </button>
                  ))}
                </div>
              </div>

              {/* Map Footer Legend */}
              <div className="bg-[#1E3F2A] px-5 py-2.5 flex items-center gap-6 text-xs text-white/90">
                <div className="flex items-center gap-1.5">
                  <div className="w-4 h-4 rounded-full bg-white/20 flex items-center justify-center">
                    <PawPrint className="w-2.5 h-2.5 text-white" />
                  </div>
                  <span>Huella de reporte</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-4 h-4 rounded-full bg-emerald-400 text-emerald-950 flex items-center justify-center">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </div>
                  <span>Reporte resuelto</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
