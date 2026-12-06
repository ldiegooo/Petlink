/**
 * Recursos gráficos centralizados de la identidad visual oficial de PETLINK.
 * Servidos estáticamente por Vite desde `frontend/public/branding/`.
 */
export const BRANDING_ASSETS = {
  /** Logotipo completo a color (isotipo bicolor + texto PETLINK) para fondos claros. */
  logo: '/branding/petlink-logo.svg',
  /** Logotipo completo en blanco (#ffffff) para fondos oscuros o verdes intensos. */
  logoWhite: '/branding/petlink-logo-white.svg',
  /** Logotipo completo monocromático oscuro (#163526) para superficies claras tintadas o alto contraste. */
  logoDark: '/branding/petlink-logo-dark.svg',
  /** Isotipo cuadrado (599x599, sin texto) para barras compactas, insignias e indicadores de carga. */
  icon: '/branding/petlink-icon.svg',
  /** Favicon oficial del navegador. */
  favicon: '/branding/favicon.ico',
} as const;

export type BrandLogoVariant = 'default' | 'white' | 'dark' | 'icon';
