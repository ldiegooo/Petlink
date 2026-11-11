import { Bell, ArrowRight } from 'lucide-react';

interface AlertBannerProps {
  onRegisterAlerts: () => void;
}

export const AlertBanner = ({ onRegisterAlerts }: AlertBannerProps) => {
  return (
    <section className="py-8 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-[#F5EFEB] rounded-3xl p-6 sm:p-8 lg:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6 border border-[#EBE4DC]">
          <div className="flex items-center gap-5">
            <div className="w-14 h-14 rounded-full bg-white text-gray-800 flex items-center justify-center shrink-0 shadow-xs border border-gray-100">
              <Bell className="w-6 h-6 stroke-[2]" />
            </div>
            <div className="space-y-1">
              <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">
                Tu barrio puede ser el camino de vuelta.
              </h3>
              <p className="text-sm text-gray-600">
                Crea tu cuenta y recibe alertas de mascotas perdidas cerca de ti.
              </p>
            </div>
          </div>

          <div className="shrink-0">
            <button
              onClick={onRegisterAlerts}
              className="inline-flex items-center gap-2 bg-petlink-green-600 hover:bg-petlink-green-700 transition-colors text-white font-medium px-6 py-3.5 rounded-full text-sm shadow-sm hover:shadow"
            >
              <span>Quiero ayudar</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
