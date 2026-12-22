import type { MouseEvent } from 'react';
import type { AppView } from './Navbar';
import type { LegalInfoTopic } from '../modals/LegalInfoModal';
import type { FilterKind } from '../../types/report';
import { Instagram, Facebook, Mail } from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';

interface FooterProps {
  onOpenReportModal?: () => void;
  onNotice?: (msg: string) => void;
  onNavigate?: (view: AppView) => void;
  onNavigateToSection?: (sectionId: string, filter?: FilterKind) => void;
  onOpenInfoModal?: (topic: LegalInfoTopic) => void;
}

export const Footer = ({
  onOpenReportModal,
  onNotice,
  onNavigate,
  onNavigateToSection,
  onOpenInfoModal,
}: FooterProps) => {
  const handleSectionLink = (e: MouseEvent, sectionId: string, filter?: FilterKind) => {
    e.preventDefault();
    if (onNavigateToSection) {
      onNavigateToSection(sectionId, filter);
      return;
    }
    if (onNavigate) {
      onNavigate('home');
    }
    requestAnimationFrame(() => {
      const target = document.getElementById(sectionId);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  };

  const handleGenericClick = (e: MouseEvent, title: string) => {
    e.preventDefault();
    if (onNotice) {
      onNotice(`La sección "${title}" estará disponible en las siguientes fases del proyecto.`);
    }
  };

  return (
    <footer className="bg-petlink-green-900 text-white pt-16 pb-12 border-t border-petlink-green-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 lg:gap-8">
          {/* Brand Column */}
          <div className="lg:col-span-2 space-y-4">
            <a
              href="#inicio"
              onClick={(e) => handleSectionLink(e, 'inicio')}
              className="inline-flex items-center w-fit group"
              aria-label="PETLINK — Ir al inicio"
            >
              <BrandLogo
                variant="white"
                alt="PETLINK"
                className="h-16 sm:h-20 w-auto transition-opacity group-hover:opacity-90"
              />
            </a>
            <p className="text-emerald-100/80 text-sm max-w-sm leading-relaxed">
              Más cerca de casa. Más cerca de una familia. Una comunidad unida por el cuidado animal.
            </p>
            <div className="flex items-center gap-3 pt-2">
              <a
                href="https://www.instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
                aria-label="Instagram"
              >
                <Instagram className="w-4 h-4" />
              </a>
              <a
                href="https://www.facebook.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
                aria-label="Facebook"
              >
                <Facebook className="w-4 h-4" />
              </a>
              <a
                href="mailto:contacto@petlink.org"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
                aria-label="Correo de contacto"
              >
                <Mail className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Column 2: Encontrar y ayudar */}
          <div className="space-y-3">
            <h4 className="text-white text-sm font-semibold tracking-wide">
              Encontrar y ayudar
            </h4>
            <ul className="space-y-2 text-sm text-emerald-100/75">
              <li>
                <a
                  href="#reportes"
                  onClick={(e) => handleSectionLink(e, 'reportes', 'Perdidos')}
                  className="hover:text-white transition-colors"
                >
                  Mascotas perdidas
                </a>
              </li>
              <li>
                <a
                  href="#reportes"
                  onClick={(e) => handleSectionLink(e, 'reportes', 'Encontrados')}
                  className="hover:text-white transition-colors"
                >
                  Mascotas encontradas
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenReportModal}
                  className="hover:text-white transition-colors text-left"
                >
                  Publicar denuncia
                </button>
              </li>
              <li>
                <a
                  href="/cuidados"
                  onClick={(e) => {
                    if (!onNavigate) return handleSectionLink(e, 'como-funciona');
                    e.preventDefault();
                    onNavigate('care');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Cuidados
                </a>
              </li>
              <li>
                <a
                  href="#como-funciona"
                  onClick={(e) => handleSectionLink(e, 'como-funciona')}
                  className="hover:text-white transition-colors"
                >
                  Consejos de búsqueda
                </a>
              </li>
              <li>
                <a
                  href="/rescatistas"
                  onClick={(e) => {
                    if (!onNavigate) return handleGenericClick(e, 'Quiero ser un rescatista');
                    e.preventDefault();
                    onNavigate('rescuer-panel');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Quiero ser un rescatista
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3: Nuevos comienzos */}
          <div className="space-y-3">
            <h4 className="text-white text-sm font-semibold tracking-wide">
              Nuevos comienzos
            </h4>
            <ul className="space-y-2 text-sm text-emerald-100/75">
              <li>
                <a
                  href="/adopciones"
                  onClick={(e) => {
                    if (!onNavigate) return handleSectionLink(e, 'adopciones');
                    e.preventDefault();
                    onNavigate('adoptions');
                  }}
                  className="hover:text-white transition-colors"
                >
                  En adopción
                </a>
              </li>
              <li>
                <a
                  href="/refugios"
                  onClick={(e) => {
                    if (!onNavigate) return handleSectionLink(e, 'refugios');
                    e.preventDefault();
                    onNavigate('shelters');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Nuestra red de refugios
                </a>
              </li>
              <li>
                <a
                  href="/adopciones"
                  onClick={(e) => {
                    if (!onNavigate) return handleSectionLink(e, 'adopciones');
                    e.preventDefault();
                    onNavigate('adoptions');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Adopción responsable
                </a>
              </li>
              <li>
                <a
                  href="/mi-refugio"
                  onClick={(e) => {
                    if (!onNavigate) return handleGenericClick(e, 'Soy un refugio');
                    e.preventDefault();
                    onNavigate('shelter-dashboard');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Soy un refugio
                </a>
              </li>
            </ul>
          </div>

          {/* Column 4: PETLINK */}
          <div className="space-y-3">
            <h4 className="text-white text-sm font-semibold tracking-wide">
              PETLINK
            </h4>
            <ul className="space-y-2 text-sm text-emerald-100/75">
              <li>
                <a
                  href="#inicio"
                  onClick={(e) => handleSectionLink(e, 'inicio')}
                  className="hover:text-white transition-colors"
                >
                  Nuestra comunidad
                </a>
              </li>
              <li>
                <a
                  href="#como-funciona"
                  onClick={(e) => handleSectionLink(e, 'como-funciona')}
                  className="hover:text-white transition-colors"
                >
                  Cómo funciona
                </a>
              </li>
              <li>
                <a
                  href="mailto:contacto@petlink.org"
                  className="hover:text-white transition-colors"
                >
                  Ayuda y contacto
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    if (onOpenInfoModal) {
                      onOpenInfoModal('seguridad');
                    }
                  }}
                  className="hover:text-white transition-colors text-left"
                >
                  Seguridad
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-12 pt-8 border-t border-emerald-800/60 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-emerald-200/60">
          <p>© 2026 PETLINK. Cada mascota importa.</p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => {
                if (onOpenInfoModal) onOpenInfoModal('privacidad');
              }}
              className="hover:text-white transition-colors"
            >
              Privacidad
            </button>
            <button
              type="button"
              onClick={() => {
                if (onOpenInfoModal) onOpenInfoModal('terminos');
              }}
              className="hover:text-white transition-colors"
            >
              Términos de uso
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
