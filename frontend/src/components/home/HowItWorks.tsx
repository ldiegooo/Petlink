import { FileText, Send, Home, ShieldCheck } from 'lucide-react';

export const HowItWorks = () => {
  const steps = [
    {
      number: '01',
      title: 'Publica un reporte',
      description: 'Añade una foto clara, el último lugar donde la viste y cómo reconocerla.',
      icon: <FileText className="w-5 h-5 text-petlink-green-600" />,
    },
    {
      number: '02',
      title: 'Activa a tu comunidad',
      description: 'Comparte el aviso y conecta con personas y refugios de tu zona.',
      icon: <Send className="w-5 h-5 text-petlink-green-600" />,
    },
    {
      number: '03',
      title: 'Hagamos el reencuentro',
      description: 'Revisa las coincidencias y contacta de forma segura con quien pueda ayudar.',
      icon: <Home className="w-5 h-5 text-petlink-green-600" />,
    },
  ];

  return (
    <section id="como-funciona" className="py-14 sm:py-16 bg-[#F8FAF9] border-y border-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Section Header */}
        <div className="space-y-1.5">
          <span className="text-[12px] font-bold tracking-wider text-petlink-green-600 uppercase">
            Cerca de ti, en cada paso
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">
            Una red de ayuda. Un camino a casa.
          </h2>
        </div>

        {/* Steps Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {steps.map((step) => (
            <div key={step.number} className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-xl bg-white border border-gray-200/80 flex items-center justify-center shadow-xs">
                  {step.icon}
                </div>
                <span className="text-sm font-semibold text-gray-400 tracking-wider">
                  {step.number}
                </span>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-bold text-gray-900 tracking-tight">
                  {step.title}
                </h3>
                <p className="text-sm text-gray-600 leading-relaxed">
                  {step.description}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Security / Safety Tip Bar */}
        <div className="pt-8 border-t border-gray-200/70 flex items-start sm:items-center gap-3 text-xs sm:text-sm text-gray-600">
          <ShieldCheck className="w-4 h-4 text-petlink-green-600 shrink-0 mt-0.5 sm:mt-0" />
          <p>
            Cuida de ti y de ellos: verifica la identidad de la mascota y nunca envíes dinero para recuperar a tu compañero.
          </p>
        </div>
      </div>
    </section>
  );
};
