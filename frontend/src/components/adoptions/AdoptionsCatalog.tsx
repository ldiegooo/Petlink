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
  ShieldCheck,
  RotateCcw,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from 'lucide-react';
import {
  AdoptionPet,
  AdoptionsMeta,
  EnergyLevel,
  PetAgeCategory,
  PetSex,
  PetSize,
  PetSpecies,
  QueryAdoptionsParams,
} from '../../types/adoption';
import { fetchAdoptionPets } from '../../services/adoptionsService';
import { AdoptionDetailModal } from '../modals/AdoptionDetailModal';
import type { DonationShelterTarget } from '../../types/donation';

interface AdoptionsCatalogProps {
  onBackToHome: () => void;
  onApplyForAdoption?: (pet: AdoptionPet) => void;
  onDonateToShelter?: (shelter: DonationShelterTarget) => void;
  extraPets?: AdoptionPet[];
}

const SEX_LABELS: Record<PetSex, string> = {
  MACHO: 'Macho',
  HEMBRA: 'Hembra',
};

const ENERGY_LABELS: Record<EnergyLevel, string> = {
  BAJO: 'Energía baja',
  MEDIO: 'Energía media',
  ALTO: 'Energía alta',
};

const SPECIES_LABELS: Record<PetSpecies, string> = {
  PERRO: 'Perro',
  GATO: 'Gato',
  OTRO: 'Otro',
};

export const AdoptionsCatalog = ({
  onBackToHome,
  onApplyForAdoption,
  onDonateToShelter,
  extraPets = [],
}: AdoptionsCatalogProps) => {
  const [pets, setPets] = useState<AdoptionPet[]>([]);
  const [meta, setMeta] = useState<AdoptionsMeta>({
    total: 0,
    page: 1,
    limit: 12,
    totalPages: 1,
  });
  const [dataSource, setDataSource] = useState<'api' | 'demo' | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedPet, setSelectedPet] = useState<AdoptionPet | null>(null);

  // Estados de filtros principales (RF-05: especie, edad, tamaño, sexo, energía)
  const [searchTerm, setSearchTerm] = useState('');
  const [speciesFilter, setSpeciesFilter] = useState<'TODOS' | PetSpecies>('TODOS');
  const [ageFilter, setAgeFilter] = useState<'TODOS' | PetAgeCategory>('TODOS');
  const [sizeFilter, setSizeFilter] = useState<'TODOS' | PetSize>('TODOS');
  const [sexFilter, setSexFilter] = useState<'TODOS' | PetSex>('TODOS');
  const [energyFilter, setEnergyFilter] = useState<'TODOS' | EnergyLevel>('TODOS');

  // Filtros de compatibilidad y salud (RF-06, RF-07)
  const [filterKids, setFilterKids] = useState(false);
  const [filterDogs, setFilterDogs] = useState(false);
  const [filterCats, setFilterCats] = useState(false);
  const [filterApartment, setFilterApartment] = useState(false);
  const [filterVaccinated, setFilterVaccinated] = useState(false);
  const [filterDewormed, setFilterDewormed] = useState(false);
  const [filterSterilized, setFilterSterilized] = useState(false);

  // Paginación
  const [page, setPage] = useState(1);

  // Reiniciar a página 1 cada vez que cambia algún filtro
  useEffect(() => {
    setPage(1);
  }, [
    searchTerm,
    speciesFilter,
    ageFilter,
    sizeFilter,
    sexFilter,
    energyFilter,
    filterKids,
    filterDogs,
    filterCats,
    filterApartment,
    filterVaccinated,
    filterDewormed,
    filterSterilized,
  ]);

  // Carga reactiva de mascotas con los filtros activos
  useEffect(() => {
    let isMounted = true;
    const loadPets = async () => {
      setIsLoading(true);
      const params: QueryAdoptionsParams = {
        search: searchTerm.trim() || undefined,
        species: speciesFilter !== 'TODOS' ? speciesFilter : undefined,
        ageCategory: ageFilter !== 'TODOS' ? ageFilter : undefined,
        size: sizeFilter !== 'TODOS' ? sizeFilter : undefined,
        sex: sexFilter !== 'TODOS' ? sexFilter : undefined,
        energyLevel: energyFilter !== 'TODOS' ? energyFilter : undefined,
        goodWithKids: filterKids || undefined,
        goodWithDogs: filterDogs || undefined,
        goodWithCats: filterCats || undefined,
        apartmentFriendly: filterApartment || undefined,
        vaccinated: filterVaccinated || undefined,
        dewormed: filterDewormed || undefined,
        sterilized: filterSterilized || undefined,
        page,
        limit: 12,
      };

      const result = await fetchAdoptionPets(params, extraPets);
      if (isMounted) {
        setPets(result.items);
        setMeta(result.meta);
        setDataSource(result.source);
        setIsLoading(false);
      }
    };

    void loadPets();
    return () => {
      isMounted = false;
    };
  }, [
    searchTerm,
    speciesFilter,
    ageFilter,
    sizeFilter,
    sexFilter,
    energyFilter,
    filterKids,
    filterDogs,
    filterCats,
    filterApartment,
    filterVaccinated,
    filterDewormed,
    filterSterilized,
    page,
    extraPets,
  ]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (searchTerm.trim() !== '') count += 1;
    if (speciesFilter !== 'TODOS') count += 1;
    if (ageFilter !== 'TODOS') count += 1;
    if (sizeFilter !== 'TODOS') count += 1;
    if (sexFilter !== 'TODOS') count += 1;
    if (energyFilter !== 'TODOS') count += 1;
    if (filterKids) count += 1;
    if (filterDogs) count += 1;
    if (filterCats) count += 1;
    if (filterApartment) count += 1;
    if (filterVaccinated) count += 1;
    if (filterDewormed) count += 1;
    if (filterSterilized) count += 1;
    return count;
  }, [
    searchTerm,
    speciesFilter,
    ageFilter,
    sizeFilter,
    sexFilter,
    energyFilter,
    filterKids,
    filterDogs,
    filterCats,
    filterApartment,
    filterVaccinated,
    filterDewormed,
    filterSterilized,
  ]);

  const handleResetFilters = () => {
    setSearchTerm('');
    setSpeciesFilter('TODOS');
    setAgeFilter('TODOS');
    setSizeFilter('TODOS');
    setSexFilter('TODOS');
    setEnergyFilter('TODOS');
    setFilterKids(false);
    setFilterDogs(false);
    setFilterCats(false);
    setFilterApartment(false);
    setFilterVaccinated(false);
    setFilterDewormed(false);
    setFilterSterilized(false);
    setPage(1);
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
                Conoce a mascotas bajo el resguardo de refugios certificados.
                Filtra por especie, edad, tamaño, sexo, compatibilidad de convivencia y salud.
              </p>
            </div>

            <div className="flex items-center gap-2 self-start md:self-auto">
              <div className="text-xs sm:text-sm font-medium text-gray-600 bg-white px-4 py-2.5 rounded-2xl border border-gray-200/80 shadow-xs flex items-center gap-2">
                {isLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-petlink-green-600" />
                    <span>Consultando catálogo...</span>
                  </>
                ) : (
                  <span>
                    {meta.total} {meta.total === 1 ? 'mascota disponible' : 'mascotas disponibles'}
                  </span>
                )}
              </div>
              {dataSource === 'demo' && !isLoading && (
                <span
                  title="Backend sin conexión: mostrando catálogo local de demostración"
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200"
                >
                  Vista demo
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Panel de Filtros y Búsqueda (RF-05) */}
        <div className="bg-white rounded-3xl border border-gray-200/90 p-5 sm:p-6 shadow-sm space-y-5">
          {/* Fila 1: Búsqueda + Especie + Edad */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
            {/* Input de Búsqueda */}
            <div className="md:col-span-6 relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Buscar mascotas por nombre, raza o refugio"
                placeholder="Buscar por nombre, raza, ciudad o refugio..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-gray-50 text-xs sm:text-sm rounded-xl border border-gray-200 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
              />
            </div>

            {/* Selector de Especie */}
            <div className="md:col-span-3">
              <select
                aria-label="Filtrar por especie"
                value={speciesFilter}
                onChange={(e) => setSpeciesFilter(e.target.value as 'TODOS' | PetSpecies)}
                className="w-full py-2.5 px-3 bg-gray-50 text-xs sm:text-sm rounded-xl border border-gray-200 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none font-medium text-gray-700"
              >
                <option value="TODOS">Todas las especies</option>
                <option value="PERRO">Perros</option>
                <option value="GATO">Gatos</option>
                <option value="OTRO">Otras especies</option>
              </select>
            </div>

            {/* Selector de Edad (RF-05) */}
            <div className="md:col-span-3">
              <select
                aria-label="Filtrar por edad"
                value={ageFilter}
                onChange={(e) => setAgeFilter(e.target.value as 'TODOS' | PetAgeCategory)}
                className="w-full py-2.5 px-3 bg-gray-50 text-xs sm:text-sm rounded-xl border border-gray-200 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none font-medium text-gray-700"
              >
                <option value="TODOS">Edad (Todas)</option>
                <option value="CACHORRO">Cachorro</option>
                <option value="JOVEN">Joven</option>
                <option value="ADULTO">Adulto</option>
                <option value="SENIOR">Senior</option>
              </select>
            </div>
          </div>

          {/* Fila 2: Tamaño + Sexo + Nivel de Energía */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {/* Selector de Tamaño */}
            <select
              aria-label="Filtrar por tamaño"
              value={sizeFilter}
              onChange={(e) => setSizeFilter(e.target.value as 'TODOS' | PetSize)}
              className="w-full py-2.5 px-3 bg-gray-50 text-xs sm:text-sm rounded-xl border border-gray-200 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none font-medium text-gray-700"
            >
              <option value="TODOS">Tamaño (Todos)</option>
              <option value="PEQUENO">Pequeño</option>
              <option value="MEDIANO">Mediano</option>
              <option value="GRANDE">Grande</option>
            </select>

            {/* Selector de Sexo (RF-05) */}
            <select
              aria-label="Filtrar por sexo"
              value={sexFilter}
              onChange={(e) => setSexFilter(e.target.value as 'TODOS' | PetSex)}
              className="w-full py-2.5 px-3 bg-gray-50 text-xs sm:text-sm rounded-xl border border-gray-200 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none font-medium text-gray-700"
            >
              <option value="TODOS">Sexo (Todos)</option>
              <option value="MACHO">Macho</option>
              <option value="HEMBRA">Hembra</option>
            </select>

            {/* Selector de Nivel de Energía */}
            <select
              aria-label="Filtrar por nivel de energía"
              value={energyFilter}
              onChange={(e) => setEnergyFilter(e.target.value as 'TODOS' | EnergyLevel)}
              className="w-full py-2.5 px-3 bg-gray-50 text-xs sm:text-sm rounded-xl border border-gray-200 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none font-medium text-gray-700"
            >
              <option value="TODOS">Energía (Cualquiera)</option>
              <option value="BAJO">Energía baja</option>
              <option value="MEDIO">Energía media</option>
              <option value="ALTO">Energía alta</option>
            </select>
          </div>

          {/* Fila 3: Chips de Convivencia, Compatibilidad y Salud (RF-07, RF-06) */}
          <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-gray-700 flex items-center gap-1 mr-1">
                <Filter className="w-3.5 h-3.5 text-petlink-green-600" />
                <span>Convivencia y salud:</span>
              </span>

              {/* Con niños */}
              <button
                type="button"
                aria-pressed={filterKids}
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
                aria-pressed={filterDogs}
                onClick={() => setFilterDogs(!filterDogs)}
                className={`text-xs px-3 py-1.5 rounded-full font-medium transition-colors flex items-center gap-1.5 border ${
                  filterDogs
                    ? 'bg-petlink-green-600 text-white border-petlink-green-600'
                    : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                }`}
              >
                <PawPrint className="w-3.5 h-3.5" />
                <span>Con perros</span>
              </button>

              {/* Con gatos */}
              <button
                type="button"
                aria-pressed={filterCats}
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
                aria-pressed={filterApartment}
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
                aria-pressed={filterSterilized}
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
                aria-pressed={filterVaccinated}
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

              {/* Desparasitado */}
              <button
                type="button"
                aria-pressed={filterDewormed}
                onClick={() => setFilterDewormed(!filterDewormed)}
                className={`text-xs px-3 py-1.5 rounded-full font-medium transition-colors flex items-center gap-1.5 border ${
                  filterDewormed
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Desparasitado</span>
              </button>
            </div>

            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs text-rose-600 hover:text-rose-700 font-semibold flex items-center gap-1 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Limpiar filtros ({activeFiltersCount})</span>
              </button>
            )}
          </div>
        </div>

        {/* Grid de Mascotas en Adopción */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white rounded-3xl border border-gray-200/90 overflow-hidden animate-pulse"
              >
                <div className="aspect-[16/10] w-full bg-gray-200" />
                <div className="p-5 space-y-3">
                  <div className="h-5 bg-gray-200 rounded w-1/2" />
                  <div className="h-3 bg-gray-100 rounded w-full" />
                  <div className="h-3 bg-gray-100 rounded w-3/4" />
                  <div className="flex gap-2 pt-2">
                    <div className="h-5 bg-gray-100 rounded w-16" />
                    <div className="h-5 bg-gray-100 rounded w-16" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : pets.length === 0 ? (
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
            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-5 py-2.5 bg-petlink-green-600 hover:bg-petlink-green-700 text-white font-semibold text-xs rounded-xl transition-colors shadow-sm"
              >
                Restablecer filtros
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {pets.map((pet) => (
                <div
                  key={pet.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedPet(pet)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedPet(pet);
                    }
                  }}
                  className="bg-white rounded-3xl border border-gray-200/90 overflow-hidden shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col group focus:outline-none focus:ring-2 focus:ring-petlink-green-500"
                >
                  {/* Photo & Status */}
                  <div className="relative aspect-[16/10] w-full bg-gray-100 overflow-hidden">
                    <img
                      src={pet.imageUrl || pet.photoPaths?.[0]}
                      alt={`${pet.name} (${SPECIES_LABELS[pet.species]}) en adopción`}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                    />
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span className="text-[10px] font-extrabold px-2.5 py-1 rounded bg-emerald-600 text-white uppercase tracking-wider shadow-sm">
                        {pet.status === 'DISPONIBLE' ? 'Disponible' : pet.status}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-1 rounded bg-white/90 text-gray-800 shadow-xs">
                        {SPECIES_LABELS[pet.species]}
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
                          {SEX_LABELS[pet.sex]} · {pet.ageDisplay || pet.age}
                        </span>
                      </div>

                      <p className="text-xs text-gray-600 mt-2 line-clamp-2 leading-relaxed">
                        {pet.description}
                      </p>

                      {/* Chips de Compatibilidad y Salud Resumida (RF-06, RF-07, RNF-05) */}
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
                        {pet.goodWithCats && (
                          <span className="text-[10px] font-semibold bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded border border-emerald-100 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Gatos
                          </span>
                        )}
                        {pet.apartmentFriendly && (
                          <span className="text-[10px] font-semibold bg-blue-50 text-blue-800 px-2 py-0.5 rounded border border-blue-100 flex items-center gap-1">
                            <Building className="w-3 h-3 text-blue-600" /> Depa
                          </span>
                        )}
                        <span className="text-[10px] font-semibold bg-gray-50 text-gray-700 px-2 py-0.5 rounded border border-gray-200 flex items-center gap-1">
                          <Zap className="w-3 h-3 text-amber-500" /> {ENERGY_LABELS[pet.energyLevel]}
                        </span>
                        {pet.medicalRecord?.vaccinated && (
                          <span
                            title="Vacunación al día"
                            className="text-[10px] font-semibold bg-teal-50 text-teal-800 px-2 py-0.5 rounded border border-teal-100 flex items-center gap-1"
                          >
                            <Syringe className="w-3 h-3 text-teal-600" /> Vacunado
                          </span>
                        )}
                        {pet.medicalRecord?.sterilized && (
                          <span
                            title="Esterilizado"
                            className="text-[10px] font-semibold bg-teal-50 text-teal-800 px-2 py-0.5 rounded border border-teal-100 flex items-center gap-1"
                          >
                            <Scissors className="w-3 h-3 text-teal-600" /> Esterilizado
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Refugio y Botones de acción */}
                    <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-2">
                      <div className="text-xs text-gray-500 flex items-center gap-1 truncate min-w-0">
                        <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                        <span className="truncate">{pet.shelterName}</span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-bold text-petlink-green-700 group-hover:underline">
                          Ficha médica
                        </span>
                        {pet.status === 'DISPONIBLE' && onApplyForAdoption ? (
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
                        ) : (
                          <span className="px-2.5 py-1 rounded-xl bg-gray-100 text-gray-500 text-[11px] font-semibold">
                            {pet.status === 'DISPONIBLE' ? 'Disponible' : pet.status}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Paginación cuando existen múltiples páginas */}
            {meta.totalPages > 1 && (
              <div className="flex items-center justify-center gap-3 pt-4">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Anterior</span>
                </button>
                <span className="text-xs font-semibold text-gray-600">
                  Página {meta.page} de {meta.totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= meta.totalPages}
                  onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <span>Siguiente</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal de Ficha Detallada */}
      <AdoptionDetailModal
        pet={selectedPet}
        isOpen={Boolean(selectedPet)}
        onClose={() => setSelectedPet(null)}
        onApplyForAdoption={
          onApplyForAdoption
            ? (pet) => {
                setSelectedPet(null);
                onApplyForAdoption(pet);
              }
            : undefined
        }
        onDonateToShelter={
          onDonateToShelter
            ? (shelter) => {
                setSelectedPet(null);
                onDonateToShelter(shelter);
              }
            : undefined
        }
      />
    </div>
  );
};
