import { ArrowRight, ArrowUpRight, MapPin, Clock, Map, Sparkles } from 'lucide-react';
import { PetReport, FilterKind } from '../../types/report';

interface RecentReportsProps {
  reports: PetReport[];
  activeFilter: FilterKind;
  hasActiveFilters?: boolean;
  onFilterChange: (filter: FilterKind) => void;
  onSelectReport: (report: PetReport) => void;
  onViewAllReports: () => void;
  onExploreMap: () => void;
  onOpenAiAssistant?: () => void;
}

export const RecentReports = ({
  reports,
  activeFilter,
  hasActiveFilters,
  onFilterChange,
  onSelectReport,
  onViewAllReports,
  onExploreMap,
  onOpenAiAssistant,
}: RecentReportsProps) => {
  const filterOptions: FilterKind[] = ['Todos los reportes', 'Perdidos', 'Encontrados'];
  const canResetAll = hasActiveFilters ?? activeFilter !== 'Todos los reportes';

  return (
    <section id="reportes" className="py-12 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-[12px] font-bold tracking-wider text-petlink-green-600 uppercase">
              Una mirada puede cambiarlo todo
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">
              ¿Has visto a alguno de ellos?
            </h2>
            <p className="text-sm sm:text-base text-gray-600">
              Reportes recientes de familias y personas que quieren ayudar.
            </p>
          </div>
          <button
            type="button"
            disabled={!canResetAll}
            onClick={() => {
              if (canResetAll) onViewAllReports();
            }}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-petlink-green-700 hover:text-petlink-green-800 transition-colors shrink-0 disabled:opacity-45 disabled:cursor-default disabled:hover:text-petlink-green-700"
          >
            <span>Ver todos los reportes</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-header Filter Pills & Map Action */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 pb-2">
          {/* Pills */}
          <div className="flex items-center gap-2">
            {filterOptions.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={activeFilter === option}
                onClick={() => onFilterChange(option)}
                className={`text-xs sm:text-sm font-medium px-4 py-1.5 rounded-full transition-colors ${
                  activeFilter === option
                    ? 'bg-petlink-green-600 text-white shadow-sm'
                    : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
                }`}
              >
                {option}
              </button>
            ))}
          </div>

          {/* Explore on Map & AI Assisted Search */}
          <div className="flex flex-wrap items-center gap-3">
            {onOpenAiAssistant && (
              <button
                type="button"
                onClick={onOpenAiAssistant}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-3 py-1.5 rounded-full transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Búsqueda asistida con IA</span>
              </button>
            )}
            <button
              type="button"
              onClick={onExploreMap}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-emerald-800 hover:text-emerald-900 transition-colors"
            >
              <Map className="w-4 h-4" />
              <span>Explorar en el mapa</span>
            </button>
          </div>
        </div>

        {/* Reports Grid */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {reports.map((report) => (
            <article
              key={report.id}
              role="button"
              tabIndex={0}
              onClick={() => onSelectReport(report)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectReport(report);
                }
              }}
              className="group bg-white rounded-2xl border border-gray-200/90 overflow-hidden shadow-sm hover:shadow-md transition-all cursor-pointer flex flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-petlink-green-600"
            >
              {/* Photo & Badge */}
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-gray-100">
                <img
                  src={report.imageUrl}
                  alt={`Reporte de ${report.name}`}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  loading="lazy"
                />
                <div className="absolute top-3 left-3">
                  <span
                    className={`inline-block text-[11px] font-extrabold px-2.5 py-1 rounded tracking-wider uppercase shadow-sm ${
                      report.badge === 'SE BUSCA'
                        ? 'bg-[#FEF3C7] text-[#78350F]'
                        : report.badge === 'AVISTAMIENTO'
                        ? 'bg-blue-100 text-blue-900'
                        : 'bg-[#DCFCE7] text-[#166534]'
                    }`}
                  >
                    {report.badge}
                  </span>
                </div>
              </div>

              {/* Content Body */}
              <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-lg text-gray-900 group-hover:text-petlink-green-700 transition-colors">
                      {report.name}
                    </h3>
                    <ArrowUpRight className="w-4 h-4 text-petlink-green-700 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                  </div>
                  <p className="mt-1 text-xs text-gray-500 font-medium truncate">
                    {report.traits.join(' · ')}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-gray-100 space-y-1.5 text-xs text-gray-600">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                    <span className="truncate">{report.location}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-gray-400">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>{report.timeAgo}</span>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* Empty state if filtered */}
        {reports.length === 0 && (
          <div className="text-center py-12 bg-gray-50 rounded-2xl border border-dashed border-gray-300 mt-6">
            <p className="text-gray-500 text-sm">No se encontraron reportes con el filtro seleccionado.</p>
            <button
              type="button"
              onClick={() => onFilterChange('Todos los reportes')}
              className="mt-3 text-xs font-semibold text-petlink-green-700 hover:underline"
            >
              Restablecer filtros
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
