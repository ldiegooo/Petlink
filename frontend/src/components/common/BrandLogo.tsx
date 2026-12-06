import { BRANDING_ASSETS, type BrandLogoVariant } from '../../constants/branding';

interface BrandLogoProps {
  /** Variante gráfica según el contraste del fondo y el espacio disponible. */
  variant?: BrandLogoVariant;
  /** Texto alternativo cuando la imagen aporta el nombre de la marca por sí sola. */
  alt?: string;
  /** Si se acompaña de texto visible "PETLINK" adyacente, evita lectura duplicada en lectores de pantalla. */
  decorative?: boolean;
  /** Clases de tamaño (ej. `h-9 w-auto`, `h-16 w-auto`). Siempre conserva proporciones con `object-contain`. */
  className?: string;
}

const VARIANT_SRC: Record<BrandLogoVariant, string> = {
  default: BRANDING_ASSETS.logo,
  white: BRANDING_ASSETS.logoWhite,
  dark: BRANDING_ASSETS.logoDark,
  icon: BRANDING_ASSETS.icon,
};

/**
 * Renderiza el logotipo o isotipo oficial de PETLINK preservando sus proporciones originales.
 */
export const BrandLogo = ({
  variant = 'default',
  alt = 'PETLINK',
  decorative = false,
  className = 'h-10 w-auto',
}: BrandLogoProps) => {
  return (
    <img
      src={VARIANT_SRC[variant]}
      alt={decorative ? '' : alt}
      aria-hidden={decorative || undefined}
      draggable={false}
      className={`object-contain select-none shrink-0 ${className}`.trim()}
    />
  );
};

interface BrandLoaderProps {
  label?: string;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Indicador de carga institucional de PETLINK basado en `petlink-icon.svg`.
 */
export const BrandLoader = ({
  label,
  size = 'md',
  className = '',
}: BrandLoaderProps) => {
  const isSmall = size === 'sm';

  if (isSmall) {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`inline-flex items-center justify-center gap-2.5 text-sm text-gray-600 ${className}`.trim()}
      >
        <span className="relative inline-flex items-center justify-center w-8 h-8 rounded-full bg-petlink-green-50 shrink-0">
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full border-2 border-petlink-green-200 border-t-petlink-green-600 animate-spin"
          />
          <BrandLogo variant="icon" decorative className="h-4 w-auto" />
        </span>
        {label && <span>{label}</span>}
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center text-center gap-3 ${className}`.trim()}
    >
      <span className="relative inline-flex items-center justify-center w-14 h-14 rounded-full bg-petlink-green-50/80 shadow-xs">
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full border-2 border-petlink-green-200 border-t-petlink-green-600 animate-spin"
        />
        <BrandLogo variant="icon" decorative className="h-7 w-auto" />
      </span>
      {label && <p className="text-sm font-medium text-gray-600">{label}</p>}
    </div>
  );
};
