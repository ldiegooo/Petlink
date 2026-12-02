import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Building,
  Globe,
  Heart,
  Home,
  Loader2,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import type { DonationShelterTarget } from '../../types/donation';
import type { Shelter } from '../../types/shelter';
import { fetchPublicShelters } from '../../services/sheltersService';

interface PublicSheltersDirectoryProps {
  onBackToHome: () => void;
  onOpenShelterDashboard: () => void;
  onDonateToShelter: (shelter: DonationShelterTarget) => void;
}

export const PublicSheltersDirectory = ({
  onBackToHome,
  onOpenShelterDashboard,
  onDonateToShelter,
}: PublicSheltersDirectoryProps) => {
  const [shelters, setShelters] = useState<Shelter[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadShelters = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const list = await fetchPublicShelters();
      setShelters(list);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo consultar el directorio de refugios verificados.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadShelters();
  }, [loadShelters]);

  const filteredShelters = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return shelters;
    return shelters.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        s.state.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q)
    );
  }, [shelters, searchTerm]);

  return (
    <div className="min-h-screen bg-gray-50/50 py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Navegación y cabecera */}
        <div className="space-y-4">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-gray-600 hover:text-petlink-green-700 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver a la página principal</span>
          </button>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-petlink-green-50 text-petlink-green-700 border border-petlink-green-200 mb-2">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Red de Refugios Verificados (RB-01, RF-16)</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">
                Directorio de Refugios Autorizados
              </h1>
              <p className="text-sm sm:text-base text-gray-600 mt-1 max-w-2xl">
                Conoce a los refugios formalmente aprobados por la Administración Central de PETLINK y apóyalos directamente mediante donaciones seguras con Mercado Pago.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
              <button
                type="button"
                disabled={isLoading}
                onClick={() => void loadShelters()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                <span>Actualizar</span>
              </button>
              <button
                type="button"
                onClick={onOpenShelterDashboard}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-petlink-green-300 bg-petlink-green-50 hover:bg-petlink-green-100 text-petlink-green-800 text-xs font-bold transition-colors"
              >
                <Building className="w-4 h-4" />
                <span>Panel de mi refugio / Registrar refugio</span>
              </button>
            </div>
          </div>
        </div>

        {/* Buscador */}
        <div className="bg-white rounded-3xl border border-gray-200/90 p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Buscar refugios verificados"
              placeholder="Buscar por nombre, ciudad, estado o descripción..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 text-xs sm:text-sm rounded-xl border border-gray-200 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
            />
          </div>
          <span className="text-xs font-semibold text-gray-600 px-2 shrink-0">
            {isLoading
              ? 'Consultando refugios...'
              : `${filteredShelters.length} ${
                  filteredShelters.length === 1
                    ? 'refugio verificado'
                    : 'refugios verificados'
                }`}
          </span>
        </div>

        {/* Estados */}
        {error && (
          <div
            className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800 flex items-start justify-between gap-3"
            role="alert"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => void loadShelters()}
              className="text-xs font-bold underline text-rose-900 shrink-0"
            >
              Reintentar
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="bg-white rounded-3xl border border-gray-200 p-12 text-center text-sm text-gray-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-petlink-green-600" />
            <span>Cargando directorio de refugios verificados...</span>
          </div>
        ) : !error && filteredShelters.length === 0 ? (
          <div className="bg-white rounded-3xl border border-gray-200 p-12 text-center space-y-3">
            <Home className="w-10 h-10 text-gray-300 mx-auto" />
            <h2 className="text-lg font-bold text-gray-900">
              {searchTerm.trim()
                ? 'No encontramos refugios con ese criterio'
                : 'Todavía no hay refugios verificados publicados'}
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto">
              {searchTerm.trim()
                ? 'Intenta limpiar la búsqueda o consultar otra ciudad.'
                : '¿Representas a un refugio animal? Puedes iniciar tu solicitud de verificación desde el panel de refugios.'}
            </p>
            {searchTerm.trim() ? (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="px-4 py-2 rounded-xl bg-petlink-green-600 text-white text-xs font-bold"
              >
                Limpiar búsqueda
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenShelterDashboard}
                className="px-4 py-2 rounded-xl bg-petlink-green-600 text-white text-xs font-bold"
              >
                Registrar mi refugio
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredShelters.map((shelter) => (
              <article
                key={shelter.id}
                className="bg-white rounded-3xl border border-gray-200/90 p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-5"
              >
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-petlink-green-50 text-petlink-green-700 border border-petlink-green-200 flex items-center justify-center shrink-0">
                        <Home className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-lg font-extrabold text-gray-900 leading-tight break-words">
                          {shelter.name}
                        </h2>
                        <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200 uppercase">
                          <ShieldCheck className="w-3 h-3" />
                          <span>Refugio Verificado</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-gray-600 leading-relaxed line-clamp-4">
                    {shelter.description}
                  </p>

                  <div className="space-y-1.5 text-xs text-gray-600 pt-2 border-t border-gray-100">
                    <p className="flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-petlink-green-600 shrink-0 mt-0.5" />
                      <span>
                        {shelter.address}, {shelter.city}, {shelter.state}
                      </span>
                    </p>
                    <p className="flex items-center gap-1.5 truncate">
                      <Mail className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span className="truncate">{shelter.contactEmail}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span>{shelter.contactPhone}</span>
                    </p>
                    {shelter.websiteUrl && (
                      <a
                        href={shelter.websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-petlink-green-700 font-semibold hover:underline"
                      >
                        <Globe className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{shelter.websiteUrl}</span>
                      </a>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() =>
                      onDonateToShelter({
                        id: shelter.id,
                        name: shelter.name,
                        city: shelter.city,
                        state: shelter.state,
                      })
                    }
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold shadow-xs transition-colors"
                  >
                    <Heart className="w-4 h-4 fill-white text-white" />
                    <span>Donar a este refugio</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
