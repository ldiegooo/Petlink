import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Baby,
  CheckCircle2,
  Droplets,
  Heart,
  Home,
  PawPrint,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Syringe,
} from 'lucide-react';

interface PetCareSectionProps {
  onBackToHome: () => void;
  onExploreAdoptions?: () => void;
  onExploreShelters?: () => void;
}

type CareCategoryId =
  | 'alimentacion'
  | 'higiene'
  | 'vacunacion'
  | 'veterinario'
  | 'ejercicio'
  | 'bienestar'
  | 'etapas';

interface CareCategory {
  id: CareCategoryId;
  title: string;
  shortLabel: string;
  summary: string;
  Icon: typeof Heart;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  keyPoints: string[];
  responsibleTip: string;
}

const CARE_CATEGORIES: CareCategory[] = [
  {
    id: 'alimentacion',
    title: 'Alimentación e hidratación',
    shortLabel: 'Alimentación',
    summary:
      'Una nutrición equilibrada acorde a la especie, tamaño, edad y nivel de actividad es la base para una vida sana y longeva.',
    Icon: Droplets,
    accentBg: 'bg-sky-50',
    accentText: 'text-sky-700',
    accentBorder: 'border-sky-200',
    keyPoints: [
      'Mantén agua limpia y fresca disponible todo el día, lavando los recipientes diariamente para evitar bacterias.',
      'Elige alimento formulado específicamente para perros o gatos según su etapa de vida (cachorro, adulto o senior).',
      'Respeta las porciones recomendadas y establece horarios regulares para prevenir sobrepeso o problemas digestivos.',
      'Evita alimentos tóxicos para mascotas como chocolate, cebolla, ajo, uvas, pasas, huesos cocidos, alcohol, cafeína o xilitol.',
    ],
    responsibleTip:
      'Cualquier cambio de dieta debe hacerse de forma gradual durante 5 a 7 días y bajo orientación veterinaria si existen alergias o padecimientos renales o digestivos.',
  },
  {
    id: 'higiene',
    title: 'Higiene y baño',
    shortLabel: 'Higiene y baño',
    summary:
      'El aseo periódico cuida la piel y el pelaje, previene infecciones y permite detectar a tiempo parásitos o lesiones.',
    Icon: Sparkles,
    accentBg: 'bg-teal-50',
    accentText: 'text-teal-700',
    accentBorder: 'border-teal-200',
    keyPoints: [
      'Utiliza únicamente champú de uso veterinario o específico para mascotas; los productos para humanos alteran el pH de su piel.',
      'Ajusta la frecuencia del baño al tipo de pelaje y especie: en perros suele ser cada 3 a 4 semanas, mientras que los gatos se acicalan solos y solo requieren baño en casos puntuales.',
      'Cepilla el pelaje regularmente para retirar pelo muerto, evitar nudos y reducir bolas de pelo en gatos.',
      'Revisa y limpia con suavidad orejas, ojos, dientes y uñas utilizando insumos adecuados y sin introducir hisopos en el canal auditivo.',
    ],
    responsibleTip:
      'Seca muy bien a tu mascota después del baño (especialmente pliegues y orejas) y evita corrientes de aire frío.',
  },
  {
    id: 'vacunacion',
    title: 'Vacunación y desparasitación',
    shortLabel: 'Vacunas y desparasitación',
    summary:
      'El esquema preventivo protege tanto a tu mascota como a tu familia y a otros animales de la comunidad frente a enfermedades graves.',
    Icon: Syringe,
    accentBg: 'bg-emerald-50',
    accentText: 'text-emerald-700',
    accentBorder: 'border-emerald-200',
    keyPoints: [
      'Conserva actualizada su cartilla de vacunación con los refuerzos anuales indicados por un médico veterinario (incluyendo rabia y vacunas esenciales por especie).',
      'Cumple el calendario de desparasitación interna según el peso real del animal y los resultados coproparasitoscópicos cuando se indiquen.',
      'Aplica protección externa contra pulgas, garrapatas y ácaros, sobre todo en temporadas cálidas o si convive con otros animales.',
      'Evita paseos en parques o contacto con animales sin esquema completo mientras un cachorro aún no termina sus primeras vacunas.',
    ],
    responsibleTip:
      'Nunca administres desparasitantes ni medicamentos calculando la dosis por cuenta propia; algunos antiparasitarios para perros son altamente tóxicos en gatos.',
  },
  {
    id: 'veterinario',
    title: 'Visitas veterinarias y prevención de enfermedades',
    shortLabel: 'Prevención veterinaria',
    summary:
      'Las revisiones preventivas permiten detectar padecimientos silenciosos antes de que se conviertan en urgencias médicas.',
    Icon: Stethoscope,
    accentBg: 'bg-indigo-50',
    accentText: 'text-indigo-700',
    accentBorder: 'border-indigo-200',
    keyPoints: [
      'Programa al menos una revisión general al año en mascotas jóvenes y adultas, y cada 6 meses en animales mayores.',
      'Considera la esterilización responsable: previene camadas no planificadas, extravíos por celo e infecciones o tumores reproductivos.',
      'Observa señales de alerta temprana: pérdida de apetito, decaimiento, vómito o diarrea persistentes, dificultad para respirar, tos o cojera.',
      'Coloca placa de identificación legible en su collar con un teléfono actualizado para facilitar su regreso en caso de extravío.',
    ],
    responsibleTip:
      'No automediques a tu mascota con analgésicos o antiinflamatorios de uso humano (como paracetamol o ibuprofeno), ya que pueden provocar intoxicaciones severas.',
  },
  {
    id: 'ejercicio',
    title: 'Ejercicio y actividad física',
    shortLabel: 'Ejercicio físico',
    summary:
      'El movimiento diario fortalece músculos y articulaciones, regula el peso corporal y canaliza la energía de manera saludable.',
    Icon: Activity,
    accentBg: 'bg-amber-50',
    accentText: 'text-amber-700',
    accentBorder: 'border-amber-200',
    keyPoints: [
      'Adapta la duración e intensidad del paseo a la raza, edad y condición física de tu perro, usando siempre correa y pechera o collar seguro.',
      'Evita caminar sobre asfalto caliente en horas de sol intenso; prueba la temperatura con el dorso de tu mano durante 5 segundos para proteger sus almohadillas.',
      'En gatos y mascotas de interior, fomenta el juego diario con rascadores, juguetes interactivos y estructuras seguras para trepar.',
      'Lleva agua para hidratarlo en paseos largos y recoge siempre sus heces para cuidar la convivencia vecinal y la salud pública.',
    ],
    responsibleTip:
      'En razas braquicéfalas (de hocico corto) o mascotas con problemas cardíacos o articulares, consulta qué rutinas de ejercicio son seguras.',
  },
  {
    id: 'bienestar',
    title: 'Salud emocional y bienestar',
    shortLabel: 'Salud emocional',
    summary:
      'Un entorno predecible, afectuoso y libre de maltrato favorece la confianza, reduce la ansiedad y previene conductas destructivas o escapes.',
    Icon: Heart,
    accentBg: 'bg-rose-50',
    accentText: 'text-rose-700',
    accentBorder: 'border-rose-200',
    keyPoints: [
      'Educa siempre mediante refuerzo positivo, paciencia y constancia; los castigos físicos o gritos generan miedo y desconfianza.',
      'Proporciona un espacio propio, limpio, tranquilo y protegido del sol directo, la lluvia y el frío para descansar.',
      'Ofrece enriquecimiento ambiental (juguetes para olfatear o morder, rutinas estables y compañía) para evitar estrés por soledad.',
      'Durante tormentas o pirotecnia, resguárdalo dentro de casa con ventanas cerradas, placa puesta y un refugio tranquilo.',
    ],
    responsibleTip:
      'Los cambios bruscos de conducta (agresividad repentina, aislamiento o vocalización excesiva) suelen tener un origen médico o de dolor; consúltalos con un especialista.',
  },
  {
    id: 'etapas',
    title: 'Cuidados especiales para cachorros y mascotas adultas',
    shortLabel: 'Cachorros y adultos mayores',
    summary:
      'Las necesidades físicas, nutricionales y de acompañamiento cambian significativamente en los primeros meses y en la etapa senior.',
    Icon: Baby,
    accentBg: 'bg-purple-50',
    accentText: 'text-purple-700',
    accentBorder: 'border-purple-200',
    keyPoints: [
      'Cachorros: requieren comidas frecuentes en porciones pequeñas, control de temperatura, socialización temprana segura y resguardo estricto hasta completar su vacunación.',
      'Hogar seguro para cachorros: retira cables expuestos, plantas ornamentales tóxicas, medicamentos y objetos pequeños que puedan ingerir.',
      'Mascotas adultas y senior: necesitan alimento de fácil digestión, camas acolchadas a nivel del suelo y superficies antideslizantes para cuidar sus articulaciones.',
      'Seguimiento en edad avanzada: vigila cambios en la vista, audición, consumo de agua, salud dental y movilidad con chequeos semestrales.',
    ],
    responsibleTip:
      'Adoptar un cachorro exige tiempo para su educación inicial; adoptar un adulto o senior brinda una compañía serena y agradecida que merece comodidad y seguimiento médico.',
  },
];

export const PetCareSection = ({
  onBackToHome,
  onExploreAdoptions,
  onExploreShelters,
}: PetCareSectionProps) => {
  const [selectedCategory, setSelectedCategory] = useState<'todas' | CareCategoryId>('todas');

  const visibleCategories =
    selectedCategory === 'todas'
      ? CARE_CATEGORIES
      : CARE_CATEGORIES.filter((cat) => cat.id === selectedCategory);

  return (
    <div className="min-h-screen bg-gray-50/50 py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Navegación y encabezado */}
        <div className="space-y-4">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-gray-600 hover:text-petlink-green-700 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver a la página principal</span>
          </button>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-petlink-green-50 text-petlink-green-700 border border-petlink-green-200">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Tenencia Responsable y Bienestar Animal</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">
                Guía de Cuidados para Mascotas
              </h1>
              <p className="text-sm sm:text-base text-gray-600 max-w-3xl leading-relaxed">
                Recomendaciones prácticas y responsables para proteger la salud física y emocional de perros, gatos y otros animales de compañía en cada etapa de su vida.
              </p>
            </div>
          </div>
        </div>

        {/* Aviso obligatorio: no sustituye consulta veterinaria */}
        <div
          role="note"
          aria-label="Aviso de orientación veterinaria"
          className="rounded-3xl bg-amber-50/90 border border-amber-200 p-5 sm:p-6 flex items-start gap-3.5 shadow-xs"
        >
          <div className="w-10 h-10 rounded-2xl bg-white text-amber-700 border border-amber-200 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="space-y-1 text-xs sm:text-sm text-amber-950 leading-relaxed">
            <p className="font-extrabold">
              Información orientativa: no sustituye una consulta veterinaria profesional
            </p>
            <p className="text-amber-900/90">
              Esta guía tiene fines educativos para fomentar la tenencia responsable en la comunidad PETLINK. Cada animal tiene necesidades particulares según su especie, edad e historial clínico; ante cualquier síntoma, duda nutricional, vacunación o tratamiento, acude siempre con un médico veterinario titulado.
            </p>
          </div>
        </div>

        {/* Filtros rápidos por categoría */}
        <div className="bg-white rounded-3xl border border-gray-200/90 p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
              Explorar por categoría
            </span>
            {selectedCategory !== 'todas' && (
              <button
                type="button"
                onClick={() => setSelectedCategory('todas')}
                className="text-xs font-semibold text-petlink-green-700 hover:underline cursor-pointer"
              >
                Ver todas las categorías
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={selectedCategory === 'todas'}
              onClick={() => setSelectedCategory('todas')}
              className={`px-3.5 py-2 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                selectedCategory === 'todas'
                  ? 'bg-petlink-green-600 text-white border-petlink-green-600 shadow-xs'
                  : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
              }`}
            >
              Todas ({CARE_CATEGORIES.length})
            </button>

            {CARE_CATEGORIES.map((category) => {
              const Icon = category.Icon;
              const isSelected = selectedCategory === category.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedCategory(category.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-petlink-green-600 text-white border-petlink-green-600 shadow-xs'
                      : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isSelected ? 'text-white' : 'text-petlink-green-600'
                    }`}
                  />
                  <span>{category.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tarjetas organizadas por categoría */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {visibleCategories.map((category) => {
            const Icon = category.Icon;
            return (
              <article
                key={category.id}
                id={`cuidado-${category.id}`}
                className="bg-white rounded-3xl border border-gray-200/90 p-6 sm:p-7 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-5"
              >
                <div className="space-y-4">
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${category.accentBg} ${category.accentText} ${category.accentBorder}`}
                    >
                      <Icon className="w-6 h-6" />
                    </div>
                    <div className="space-y-1">
                      <h2 className="text-xl font-extrabold text-gray-900 tracking-tight">
                        {category.title}
                      </h2>
                      <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                        {category.summary}
                      </p>
                    </div>
                  </div>

                  <ul className="space-y-2.5 pt-2 border-t border-gray-100">
                    {category.keyPoints.map((point) => (
                      <li
                        key={point}
                        className="flex items-start gap-2.5 text-xs sm:text-sm text-gray-700 leading-relaxed"
                      >
                        <CheckCircle2 className="w-4 h-4 text-petlink-green-600 shrink-0 mt-0.5" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-100 text-xs text-emerald-950 flex items-start gap-2.5">
                  <PawPrint className="w-4 h-4 text-petlink-green-700 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    <strong className="font-bold">Recomendación responsable: </strong>
                    {category.responsibleTip}
                  </p>
                </div>
              </article>
            );
          })}
        </div>

        {/* Bloque complementario de vinculación comunitaria */}
        <div className="rounded-3xl bg-[#E1EFE6] border border-emerald-200/70 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-2xl">
            <h2 className="text-xl sm:text-2xl font-extrabold text-emerald-950 tracking-tight">
              Cuidarlos también es prevenir extravíos y adoptar con compromiso
            </h2>
            <p className="text-xs sm:text-sm text-emerald-900/85 leading-relaxed">
              Mantener placa de identificación, paseos con correa y atención veterinaria al día reduce el riesgo de pérdida y fortalece el bienestar de toda la comunidad.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {onExploreAdoptions && (
              <button
                type="button"
                onClick={onExploreAdoptions}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs sm:text-sm font-bold transition-colors shadow-xs cursor-pointer"
              >
                <Heart className="w-4 h-4" />
                <span>Ver adopción responsable</span>
              </button>
            )}
            {onExploreShelters && (
              <button
                type="button"
                onClick={onExploreShelters}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/90 hover:bg-white text-emerald-950 text-xs sm:text-sm font-bold transition-colors shadow-xs cursor-pointer"
              >
                <Home className="w-4 h-4 text-petlink-green-700" />
                <span>Directorio de refugios</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
