import { useState } from 'react';
import type { FormEvent } from 'react';
import { Search, MapPin, ChevronDown } from 'lucide-react';

interface QuickSearchProps {
  onSearch: (params: { location: string; species: string; searchMode: 'lost' | 'found' }) => void;
}

export const QuickSearch = ({ onSearch }: QuickSearchProps) => {
  const [searchMode, setSearchMode] = useState<'lost' | 'found'>('lost');
  const [location, setLocation] = useState('');
  const [species, setSpecies] = useState('Todas las mascotas');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSearch({
      location: location.trim(),
      species,
      searchMode,
    });
  };

  return (
    <section className="py-6 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-2xl border border-gray-200/90 shadow-sm p-6 sm:p-7">
          {/* Top Tabs */}
          <div className="flex items-center gap-6 pb-5 border-b border-gray-100">
            <button
              type="button"
              onClick={() => setSearchMode('lost')}
              className={`flex items-center gap-2 pb-2 text-sm font-semibold transition-colors border-b-2 -mb-[21px] ${
                searchMode === 'lost'
                  ? 'border-petlink-green-600 text-gray-900'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              <Search className="w-4 h-4 text-petlink-green-600" />
              <span>Busco a mi mascota</span>
            </button>
            <button
              type="button"
              onClick={() => setSearchMode('found')}
              className={`flex items-center gap-2 pb-2 text-sm font-semibold transition-colors border-b-2 -mb-[21px] ${
                searchMode === 'found'
                  ? 'border-petlink-green-600 text-gray-900'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              <span>Quiero encontrar a su familia</span>
            </button>
          </div>

          {/* Form Fields */}
          <form onSubmit={handleSubmit} className="pt-6 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            {/* Location Input */}
            <div className="md:col-span-6 bg-gray-50/70 hover:bg-gray-50 border border-gray-200 rounded-xl p-3 focus-within:border-petlink-green-600 focus-within:ring-1 focus-within:ring-petlink-green-600 transition-all">
              <label htmlFor="search-location" className="block text-[10px] font-bold tracking-wider text-gray-500 uppercase">
                ¿Dónde buscamos?
              </label>
              <div className="flex items-center gap-2 mt-1">
                <MapPin className="w-4 h-4 text-gray-400 shrink-0" />
                <input
                  id="search-location"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Ciudad, barrio o código postal"
                  className="w-full bg-transparent text-sm text-gray-800 placeholder-gray-400 focus:outline-none"
                />
              </div>
            </div>

            {/* Species Select */}
            <div className="md:col-span-3 bg-gray-50/70 hover:bg-gray-50 border border-gray-200 rounded-xl p-3 focus-within:border-petlink-green-600 focus-within:ring-1 focus-within:ring-petlink-green-600 transition-all relative">
              <label htmlFor="search-species" className="block text-[10px] font-bold tracking-wider text-gray-500 uppercase">
                Tipo de mascota
              </label>
              <div className="flex items-center justify-between mt-1">
                <select
                  id="search-species"
                  value={species}
                  onChange={(e) => setSpecies(e.target.value)}
                  className="w-full bg-transparent text-sm text-gray-800 focus:outline-none appearance-none cursor-pointer pr-6"
                >
                  <option value="Todas las mascotas">Todas las mascotas</option>
                  <option value="Perro">Perros</option>
                  <option value="Gato">Gatos</option>
                  <option value="Otro">Otros</option>
                </select>
                <ChevronDown className="w-4 h-4 text-gray-400 pointer-events-none absolute right-3 bottom-4" />
              </div>
            </div>

            {/* Action Submit */}
            <div className="md:col-span-3">
              <button
                type="submit"
                className="w-full h-[58px] bg-petlink-green-600 hover:bg-petlink-green-700 transition-colors text-white font-medium px-5 rounded-xl flex items-center justify-center gap-2 shadow-sm text-sm"
              >
                <span>Buscar mascotas</span>
                <Search className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
};
