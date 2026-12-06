import { useEffect } from 'react';
import { ShieldCheck, Lock, FileText, X } from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';

export type LegalInfoTopic = 'seguridad' | 'privacidad' | 'terminos';

interface LegalInfoModalProps {
  topic: LegalInfoTopic | null;
  onClose: () => void;
}

const TOPIC_CONTENT: Record<
  LegalInfoTopic,
  {
    title: string;
    subtitle: string;
    icon: typeof ShieldCheck;
    sections: { heading: string; body: string }[];
  }
> = {
  seguridad: {
    title: 'Seguridad y Protección Comunitaria',
    subtitle: 'Medidas aplicadas en PETLINK para proteger a las personas, las mascotas y los refugios.',
    icon: ShieldCheck,
    sections: [
      {
        heading: 'Privacidad geográfica en reportes y avistamientos',
        body: 'Las ubicaciones públicas se muestran de forma aproximada (~1 km) para evitar la exposición de domicilios particulares. La identidad de los informantes de avistamientos permanece anónima ante terceros.',
      },
      {
        heading: 'Refugios y rescatistas verificados',
        body: 'Solo los refugios formalmente aprobados por la Administración Central pueden publicar mascotas en adopción y recibir donaciones. Los rescatistas pasan por verificación documental previa.',
      },
      {
        heading: 'Donaciones seguras vía Mercado Pago',
        body: 'PETLINK nunca solicita ni almacena números de tarjeta ni códigos CVV. El procesamiento del pago ocurre directamente en la pasarela oficial de Mercado Pago y se confirma en el servidor.',
      },
      {
        heading: 'Prevención de fraudes y denuncias',
        body: 'Nunca realices pagos a cuentas personales para recuperar una mascota. Si detectas maltrato animal o un retiro indebido, puedes reportarlo desde los módulos de moderación.',
      },
    ],
  },
  privacidad: {
    title: 'Aviso de Privacidad',
    subtitle: 'Tratamiento responsable de datos personales dentro de la plataforma universitaria PETLINK.',
    icon: Lock,
    sections: [
      {
        heading: 'Autenticación y resguardo de cuentas',
        body: 'El acceso y las contraseñas se administran mediante Supabase Auth. PETLINK no almacena contraseñas en texto plano ni datos bancarios.',
      },
      {
        heading: 'Datos en solicitudes de adopción',
        body: 'La información sobre vivienda, experiencia y compromiso enviada en una solicitud de adopción es privada y accesible únicamente para el Responsable Principal del refugio correspondiente.',
      },
      {
        heading: 'Documentación de rescatistas y denuncias',
        body: 'Los documentos de identificación (INE) y las denuncias por retiros indebidos se resguardan con acceso restringido exclusivo para personal administrativo autorizado.',
      },
    ],
  },
  terminos: {
    title: 'Términos de Uso',
    subtitle: 'Lineamientos para el uso comunitario responsable de PETLINK.',
    icon: FileText,
    sections: [
      {
        heading: 'Alcance comunitario de la plataforma',
        body: 'PETLINK facilita la localización comunitaria de mascotas extraviadas y la adopción responsable mediante refugios verificados. La plataforma no sustituye a las autoridades ni garantiza físicamente la seguridad de los animales.',
      },
      {
        heading: 'Veracidad de reportes y avistamientos',
        body: 'Los usuarios se comprometen a publicar información veraz. La validación de un avistamiento o el cierre de una intervención de rescate no declara automáticamente la reunificación familiar; esta requiere confirmación expresa.',
      },
      {
        heading: 'Límites de actuación',
        body: 'El rol de Rescatista verificado no autoriza ingresar a propiedades privadas ni retener animales sin justificación vinculada a un caso.',
      },
    ],
  },
};

export const LegalInfoModal = ({ topic, onClose }: LegalInfoModalProps) => {
  useEffect(() => {
    if (!topic) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [topic, onClose]);

  if (!topic) return null;

  const content = TOPIC_CONTENT[topic];
  const Icon = content.icon;

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-xs flex p-3 sm:p-6 overflow-y-auto overscroll-contain animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl relative m-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="legal-info-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center transition-colors"
          aria-label="Cerrar ventana informativa"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="px-6 sm:px-7 pt-6 pb-4 border-b border-gray-100 bg-petlink-green-50/40 flex items-start gap-4">
          <BrandLogo
            variant="dark"
            alt="PETLINK"
            className="h-12 sm:h-14 w-auto mt-0.5"
          />
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-petlink-green-100 text-petlink-green-800 border border-petlink-green-200 mb-2">
              <Icon className="w-3.5 h-3.5" />
              <span>Información Institucional PETLINK</span>
            </div>
            <h2
              id="legal-info-modal-title"
              className="text-xl sm:text-2xl font-extrabold text-gray-900 pr-10"
            >
              {content.title}
            </h2>
            <p className="text-xs sm:text-sm text-gray-600 mt-1">{content.subtitle}</p>
          </div>
        </div>

        <div className="p-6 sm:p-7 space-y-4">
          {content.sections.map((section) => (
            <div
              key={section.heading}
              className="p-4 rounded-2xl bg-gray-50 border border-gray-200/80 space-y-1.5"
            >
              <h3 className="text-sm font-bold text-gray-900">{section.heading}</h3>
              <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                {section.body}
              </p>
            </div>
          ))}
        </div>

        <div className="sticky bottom-0 z-10 px-6 py-4 border-t border-gray-100 bg-white/95 backdrop-blur-xs flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold transition-colors"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};
