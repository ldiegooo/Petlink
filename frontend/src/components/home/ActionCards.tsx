import { Search, HeartHandshake, ArrowUpRight } from 'lucide-react';
import { ReportKind } from '../../types/report';

interface ActionCardsProps {
  onTriggerReport: (kind: ReportKind) => void;
}

export const ActionCards = ({ onTriggerReport }: ActionCardsProps) => {
  return (
    <section className="py-4 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 lg:gap-6">
          {/* Card 1: Perdí una mascota */}
          <button
            onClick={() => onTriggerReport('lost')}
            className="group text-left bg-petlink-green-600 hover:bg-petlink-green-700 transition-all rounded-2xl p-6 sm:p-7 text-white flex items-center justify-between shadow-sm hover:shadow-md cursor-pointer"
          >
            <div className="flex items-center gap-4 sm:gap-5">
              <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-white text-petlink-green-700 flex items-center justify-center shrink-0 shadow-sm">
                <Search className="w-6 h-6 stroke-[2.5]" />
              </div>
              <div className="space-y-1">
                <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                  Perdí una mascota
                </h3>
                <p className="text-sm text-emerald-100/90 leading-snug">
                  No estás solo. Avisa a tu comunidad en minutos.
                </p>
              </div>
            </div>
            <div className="w-10 h-10 rounded-full flex items-center justify-center text-white/80 group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0">
              <ArrowUpRight className="w-7 h-7" />
            </div>
          </button>

          {/* Card 2: Encontré una mascota */}
          <button
            onClick={() => onTriggerReport('found')}
            className="group text-left bg-petlink-green-600 hover:bg-petlink-green-700 transition-all rounded-2xl p-6 sm:p-7 text-white flex items-center justify-between shadow-sm hover:shadow-md cursor-pointer"
          >
            <div className="flex items-center gap-4 sm:gap-5">
              <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-white text-petlink-green-700 flex items-center justify-center shrink-0 shadow-sm">
                <HeartHandshake className="w-6 h-6 stroke-[2.2]" />
              </div>
              <div className="space-y-1">
                <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                  Encontré una mascota
                </h3>
                <p className="text-sm text-emerald-100/90 leading-snug">
                  Ayúdala a volver a casa. Publica dónde la viste.
                </p>
              </div>
            </div>
            <div className="w-10 h-10 rounded-full flex items-center justify-center text-white/80 group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0">
              <ArrowUpRight className="w-7 h-7" />
            </div>
          </button>
        </div>
      </div>
    </section>
  );
};
