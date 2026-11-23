import { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Search,
  Filter,
  MapPin,
  CheckCircle2,
  Users,
  PawPrint,
  Building,
  Zap,
  Syringe,
  Scissors,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { AdoptionPet, QueryAdoptionsParams } from '../../types/adoption';
import { fetchAdoptionPets } from '../../services/adoptionsService';
import { AdoptionDetailModal } from '../modals/AdoptionDetailModal';

interface AdoptionsCatalogProps {
  onBackToHome: () => void;
  onApplyForAdoption?: (pet: AdoptionPet) => void;
}

export const AdoptionsCatalog = ({
  onBackToHome,
  onApplyForAdoption,
}: AdoptionsCatalogProps) => {
  const [pets, setPets] = useState<AdoptionPet[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [selectedPet, setSelectedPet] = useState<AdoptionPet | null>(null);

  // Estados de filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [speciesFilter, setSpeciesFilter] = useState<'TODOS' | 'PERRO' | 'GATO'>('TODOS');
  const [energyFilter, setEnergyFilter] = useState<'TODOS' | 'BAJO' | 'MEDIO' | 'ALTO'>('TODOS');
  const [sizeFilter, setSizeFilter] = useState<'TODOS' | 'PEQUENO' | 'MEDIANO' | 'GRANDE'>('TODOS');
  const [sexFilter, setSexFilter] = useState<'TODOS' | 'MACHO' | 'HEMBRA'>('TODOS');

  // Filtros de compatibilidad y salud (booleanos)
  const [filterKids, setFilterKids] = useState(false);
  const [filterDogs, setFilterDogs] = useState(false);
  const [filterCats, setFilterCats] = useState(false);
  const [filterApartment, setFilterApartment] = useState(false);
  const [filterVaccinated, setFilterVaccinated] = useState(false);
  const [filterSterilized, setFilterSterilized] = useState(false);

  // Carga reactiva de mascotas con los filtros
  useEffect(() => {
    let isMounted = true;
    const loadPets = async () => {
      const params: QueryAdoptionsParams = {
        search: searchTerm,
        species: speciesFilter !== 'TODOS' ? speciesFilter : undefined,
        energyLevel: energyFilter !== 'TODOS' ? energyFilter : undefined,
        size: sizeFilter !== 'TODOS' ? sizeFilter : undefined,
        sex: sexFilter !== 'TODOS' ? sexFilter : undefined,
        goodWithKids: filterKids || undefined,
        goodWithDogs: filterDogs || undefined,
        goodWithCats: filterCats || undefined,
        apartmentFriendly: filterApartment || undefined,
        vaccinated: filterVaccinated || undefined,
        sterilized: filterSterilized || undefined,
      };

      const result = await fetchAdoptionPets(params);
      if (isMounted) {
        setPets(result.items);
        setTotalCount(result.total);
      }
    };

    void loadPets();
    return () => {
      isMounted = false;
    };
  }, [
    searchTerm,
    speciesFilter,
    energyFilter,
    sizeFilter,
    sexFilter,
    filterKids,
    filterDogs,
    filterCats,
    filterApartment,
    filterVaccinated,
    filterSterilized,
  ]);

  const hasActiveFilters = useMemo(() => {
    return (
      searchTerm.trim() !== '' ||
      speciesFilter !== 'TODOS' ||
      energyFilter !== 'TODOS' ||
      sizeFilter !== 'TODOS' ||
      sexFilter !== 'TODOS' ||
      filterKids ||
      filterDogs ||
      filterCats ||
      filterApartment ||
      filterVaccinated ||
      filterSterilized
    );
  }, [
    searchTerm,
    speciesFilter,
    energyFilter,
    sizeFilter,
    sexFilter,
    filterKids,
    filterDogs,
    filterCats,
    filterApartment,
    filterVaccinated,
    filterSterilized,
  ]);

  const handleResetFilters = () => {
    setSearchTerm('');
    setSpeciesFilter('TODOS');
    setEnergyFilter('TODOS');
    setSizeFilter('TODOS');
    setSexFilter('TODOS');
    setFilterKids(false);
    setFilterDogs(false);
    setFilterCats(false);
    setFilterApartment(false);
    setFilterVaccinated(false);
    setFilterSterilized(false);
  };

  return (
    <div className="min-h-screen bg-gray-50/50 py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Navigation & Header */}
        <div className="space-y-4">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-gray-600 hover:text-petlink-green-700 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver a la página principal</span>
          </button>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-petlink-green-50 text-petlink-green-700 border border-petlink-green-200 mb-2">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Adopción Responsable Verificada (RF-05, RNF-05)</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">
                Catálogo de Adopciones
              </h1>
              <p className="text-sm sm:text-base text-gray-600 mt-1 max-w-2xl">
                Conoce a perros y gatos bajo el resguardo de refugios certificados.
                Consulta su compatibilidad de convivencia y ficha médica completa.
              </p>
            </div>

            <div className="text-xs sm:text-sm font-medium text-gray-500 bg-white px-4 py-2.5 rounded-2xl border border-gray-200/80 shadow-xs self-start md:self-auto">
              <span>{totalCount} mascotas disponibles</span>
            </div>
          </div>
        </div>

        {/* Panel de Filtros y Búsqueda */}
        <div className="bg-white rounded-3xl border border-gray-200/90 p-5 sm:p-6 shadow-sm space-y-5">
          {/* Fila 1: Búsqueda y Filtros Principales */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
            {/* Input de Búsqueda */}
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar por nombre, raza o refugio..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-gray-50 text-xs sm:text-sm rounded-xl border border-gray-200 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
              />
            </div>

            {/* Selector de Especie */}
            <div className="md:col-span-3">
              <select
                value={speciesFilter}
                onChange={(e) => setSpeciesFilter(e.target.value as 'TODOS' | 'PERRO' | 'GATO')}
                className="w-full py-2.5 px-3 bg-gray-50 text-xs sm:text-sm rounded-xl border border-gray-200 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none font-medium text-gray-700"
              >
                <option value="TODOS">Todas las especies</option>
                <option value="PERRO">Solo perros</option>
                <option value="GATO">Solo gatos</option>
              </select>
            </div>

            {/* Selector de Nivel de Energía */}
            <div className="md:col-span-2">
              <select
                value={energyFilter}
                onChange={(e) =>
                  setEnergyFilter(e.target.value as 'TODOS' | 'BAJO' | 'MEDIO' | 'ALTO')
                }
                className="w-full py-2.5 px-3 bg-gray-50 text-xs sm:text-sm rounded-xl border border-gray-200 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none font-medium text-gray-700"
              >
                <option value="TODOS">Energía (Cualquiera)</option>
                <option value="BAJO">Energía baja</option>
                <option value="MEDIO">Energía media</option>
                <option value="ALTO">Energía alta</option>
              </select>
            </div>

            {/* Selector de Tamaño */}
            <div className="md:col-span-2">
              <select
                value={sizeFilter}
                onChange={(e) =>
                  setSizeFilter(e.target.value as 'TODOS' | 'PEQUENO' | 'MEDIANO' | 'GRANDE')
                }
                className="w-full py-2.5 px-3 bg-gray-50 text-xs sm:text-sm rounded-xl border border-gray-200 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none font-medium text-gray-700"
              >
                <option value="TODOS">Tamaño (Todos)</option>
                <option value="PEQUENO">Pequeño</option>
                <option value="MEDIANO">Mediano</option>
                <option value="GRANDE">Grande</option>
              </select>
            </div>
          </div>

          {/* Fila 2: Chips de Convivencia, Compatibilidad y Salud (RF-07, RF-06) */}
          <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-gray-700 flex items-center gap-1 mr-1">
                <Filter className="w-3.5 h-3.5 text-petlink-green-600" />
                <span>Filtros de convivencia:</span>
              </span>

              {/* Con niños */}
              <button
                type="button"
                onClick={() => setFilterKids(!filterKids)}
                className={`text-xs px-3 py-1.5 rounded-full font-medium transition-colors flex items-center gap-1.5 border ${
                  filterKids
                    ? 'bg-petlink-green-600 text-white border-petlink-green-600'
                    : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Con niños</span>
              </button>

              {/* Con perros */}
              <button
                type="button"
                onClick={() => setFilterDogs(!filterDogs)}
                className={`text-xs px-3 py-1.5 rounded-full font-medium transition-colors flex items-center gap-1.5 border ${
                  filterDogs
                    ? 'bg-petlink-green-600 text-white border-petlink-green-600'
                    : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                }`}
              >
                <PawPrint className="w-3.5 h-3.5" />
                <span>Con otros perros</span>
              </button>

              {/* Con gatos */}
              <button
                type="button"
                onClick={() => setFilterCats(!filterCats)}
                className={`text-xs px-3 py-1.5 rounded-full font-medium transition-colors flex items-center gap-1.5 border ${
                  filterCats
                    ? 'bg-petlink-green-600 text-white border-petlink-green-600'
                    : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                }`}
              >
                <PawPrint className="w-3.5 h-3.5" />
                <span>Con gatos</span>
              </button>

              {/* Apto departamento */}
              <button
                type="button"
                onClick={() => setFilterApartment(!filterApartment)}
                className={`text-xs px-3 py-1.5 rounded-full font-medium transition-colors flex items-center gap-1.5 border ${
                  filterApartment
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                }`}
              >
                <Building className="w-3.5 h-3.5" />
                <span>Apto departamento</span>
              </button>

              {/* Esterilizado */}
              <button
                type="button"
                onClick={() => setFilterSterilized(!filterSterilized)}
                className={`text-xs px-3 py-1.5 rounded-full font-medium transition-colors flex items-center gap-1.5 border ${
                  filterSterilized
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                }`}
              >
                <Scissors className="w-3.5 h-3.5" />
                <span>Esterilizado</span>
              </button>

              {/* Vacunado */}
              <button
                type="button"
                onClick={() => setFilterVaccinated(!filterVaccinated)}
                className={`text-xs px-3 py-1.5 rounded-full font-medium transition-colors flex items-center gap-1.5 border ${
                  filterVaccinated
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                }`}
              >
                <Syringe className="w-3.5 h-3.5" />
                <span>Vacunas al día</span>
              </button>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs text-rose-600 hover:text-rose-700 font-semibold flex items-center gap-1 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Limpiar filtros</span>
              </button>
            )}
          </div>
        </div>

        {/* Grid de Mascotas en Adopción */}
        {pets.length === 0 ? (
          <div className="bg-white rounded-3xl border border-gray-200 p-12 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center mx-auto">
              <PawPrint className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-gray-900">
                No encontramos coincidencias
              </h3>
              <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto">
                Prueba relajando algunos filtros de compatibilidad o cambiando los términos de búsqueda.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-5 py-2.5 bg-petlink-green-600 hover:bg-petlink-green-700 text-white font-semibold text-xs rounded-xl transition-colors shadow-sm"
            >
              Restablecer filtros
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {pets.map((pet) => (
              <div
                key={pet.id}
                onClick={() => setSelectedPet(pet)}
                className="bg-white rounded-3xl border border-gray-200/90 overflow-hidden shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col group"
              >
                {/* Photo & Status */}
                <div className="relative aspect-[16/10] w-full bg-gray-100 overflow-hidden">
                  <img
                    src={pet.imageUrl || pet.photoPaths?.[0]}
                    alt={pet.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                  />
                  <div className="absolute top-3 left-3 flex items-center gap-2">
                    <span className="text-[10px] font-extrabold px-2.5 py-1 rounded bg-emerald-600 text-white uppercase tracking-wider shadow-sm">
                      Disponible
                    </span>
                  </div>

                  <div className="absolute bottom-3 right-3">
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-black/60 text-white backdrop-blur-xs">
                      {pet.breed}
                    </span>
                  </div>
                </div>

                {/* Card Details */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xl font-bold text-gray-900 group-hover:text-petlink-green-700 transition-colors">
                        {pet.name}
                      </h3>
                      <span className="text-xs text-gray-500 font-medium">
                        {pet.sex} · {pet.ageDisplay || pet.age}
                      </span>
                    </div>

                    <p className="text-xs text-gray-600 mt-2 line-clamp-2 leading-relaxed">
                      {pet.description}
                    </p>

                    {/* Chips de Compatibilidad Resumida */}
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {pet.goodWithKids && (
                        <span className="text-[10px] font-semibold bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded border border-emerald-100 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Niños
                        </span>
                      )}
                      {pet.goodWithDogs && (
                        <span className="text-[10px] font-semibold bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded border border-emerald-100 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Perros
                        </span>
                      )}
                      {pet.apartmentFriendly && (
                        <span className="text-[10px] font-semibold bg-blue-50 text-blue-800 px-2 py-0.5 rounded border border-blue-100 flex items-center gap-1">
                          <Building className="w-3 h-3 text-blue-600" /> Depa
                        </span>
                      )}
                      <span className="text-[10px] font-semibold bg-gray-50 text-gray-700 px-2 py-0.5 rounded border border-gray-200 flex items-center gap-1">
                        <Zap className="w-3 h-3 text-amber-500" /> {pet.energyLevel.toLowerCase()}
                      </span>
                    </div>
                  </div>

                  {/* Refugio y Botón Ficha Médica */}
                  <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-2">
                    <div className="text-xs text-gray-500 flex items-center gap-1 truncate">
                      <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span className="truncate">{pet.shelterName}</span>
                    </div>

                    <span className="text-xs font-bold text-petlink-green-700 group-hover:underline flex items-center gap-1 shrink-0">
                      <span>Ver ficha médica</span>
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal de Ficha Detallada */}
      <AdoptionDetailModal
        pet={selectedPet}
        isOpen={Boolean(selectedPet)}
        onClose={() => setSelectedPet(null)}
        onApplyForAdoption={onApplyForAdoption}
      />
    </div>
  );
};
