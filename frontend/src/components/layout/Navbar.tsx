import { useState } from 'react';
import {
  PawPrint,
  Menu,
  X,
  Plus,
  LogOut,
  User as UserIcon,
  Shield,
  ShieldAlert,
  Home,
  Heart,
  HeartHandshake,
  FileText,
  Gift,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export type AppView =
  | 'home'
  | 'adoptions'
  | 'my-adoptions'
  | 'my-donations'
  | 'shelters'
  | 'care'
  | 'shelter-dashboard'
  | 'rescuer-panel'
  | 'citizen-moderation'
  | 'admin-panel'
  | 'my-reports';

interface NavbarProps {
  onOpenReportModal: () => void;
  onOpenAuthModal: () => void;
  currentView?: AppView;
  onNavigate?: (view: AppView) => void;
}

export const Navbar = ({
  onOpenReportModal,
  onOpenAuthModal,
  currentView = 'home',
  onNavigate,
}: NavbarProps) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { profile, hasRealSession, isConfigured, signOut } = useAuth();
  const isAuthorizedUser = Boolean(profile) && (hasRealSession || !isConfigured);

  const navLinks = [
    { label: 'Buscar mascotas', href: '#reportes', view: 'home' as const },
    { label: 'Adopciones', href: '/adopciones', view: 'adoptions' as const },
    { label: 'Refugios', href: '/refugios', view: 'shelters' as const },
    { label: 'Cuidados', href: '/cuidados', view: 'care' as const },
  ];

  // Accesos según el rol que devuelve el backend. Ocultarlos es solo UX:
  // cada endpoint vuelve a validar el rol en el servidor (RolesGuard).
  const roleViews: { view: AppView; label: string; Icon: typeof Home }[] = profile
    ? [
        { view: 'my-reports', label: 'Mis reportes', Icon: FileText },
        { view: 'my-adoptions', label: 'Mis adopciones', Icon: Heart },
        { view: 'my-donations', label: 'Mis donaciones', Icon: Gift },
        { view: 'citizen-moderation', label: 'Denuncias', Icon: ShieldAlert },
        { view: 'shelter-dashboard', label: 'Mi refugio', Icon: Home },
        {
          view: 'rescuer-panel',
          label: profile.rol === 'RESCATISTA' ? 'Panel rescatista' : 'Ser rescatista',
          Icon: HeartHandshake,
        },
        ...(profile.rol === 'ADMINISTRADOR'
          ? [{ view: 'admin-panel' as const, label: 'Administración', Icon: Shield }]
          : []),
      ]
    : [];

  const handleLogout = async () => {
    await signOut();
  };

  const handleLinkClick = (e: React.MouseEvent, link: { href: string; view: AppView }) => {
    if (onNavigate) {
      if (link.view !== 'home') {
        e.preventDefault();
        onNavigate(link.view);
        return;
      }
      if (currentView !== 'home' && link.view === 'home') {
        onNavigate('home');
      }
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-20 py-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
        {/* Logo + Desktop Nav Links agrupados para evitar desbordamiento al iniciar sesión como ADMINISTRADOR */}
        <div className="flex items-center gap-6 lg:gap-8 min-w-0">
          <a
            href="#inicio"
            onClick={(e) => {
              if (onNavigate) {
                e.preventDefault();
                onNavigate('home');
              }
            }}
            className="flex items-center gap-2.5 group cursor-pointer shrink-0"
          >
            <div className="w-10 h-10 rounded-xl bg-petlink-green-600 text-white flex items-center justify-center shadow-sm group-hover:bg-petlink-green-700 transition-colors">
              <PawPrint className="w-5 h-5" />
            </div>
            <span className="font-extrabold text-xl tracking-tight text-gray-900">
              PET<span className="text-petlink-green-600">LINK</span>
            </span>
          </a>

          {/* Desktop Nav Links */}
          <nav className="hidden md:flex items-center gap-4 lg:gap-6 flex-wrap">
            {navLinks.map((link) => {
              const isActivePageLink =
                currentView === link.view &&
                (link.view === 'adoptions' || link.view === 'shelters' || link.view === 'care');
              return (
                <a
                  key={link.label}
                  href={link.href}
                  onClick={(e) => handleLinkClick(e, link)}
                  className={`text-sm font-medium whitespace-nowrap transition-colors ${
                    isActivePageLink
                      ? 'text-petlink-green-700 font-bold border-b-2 border-petlink-green-600 pb-0.5'
                      : 'text-gray-700 hover:text-petlink-green-700'
                  }`}
                >
                  {link.label}
                </a>
              );
            })}
          </nav>
        </div>

        {/* Right Actions */}
        <div className="hidden md:flex flex-wrap items-center justify-end gap-2 lg:gap-2.5 min-w-0">
          {/* Accesos por rol */}
          {roleViews.map(({ view, label, Icon }) => (
            <button
              key={view}
              type="button"
              onClick={() => onNavigate && onNavigate(view)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap transition-all shrink-0 cursor-pointer ${
                currentView === view
                  ? 'bg-petlink-green-50 border-petlink-green-300 text-petlink-green-800'
                  : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
              }`}
            >
              <Icon
                className={`w-3.5 h-3.5 shrink-0 ${
                  view === 'admin-panel' ? 'text-purple-600' : 'text-petlink-green-600'
                }`}
              />
              <span>{label}</span>
            </button>
          ))}

          {profile ? (
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200/80 px-2.5 py-1.5 rounded-full max-w-full">
                {profile.rol === 'ADMINISTRADOR' ? (
                  <Shield className="w-4 h-4 text-purple-600 shrink-0" />
                ) : (
                  <UserIcon className="w-4 h-4 text-petlink-green-700 shrink-0" />
                )}
                <span
                  className="text-xs font-semibold text-gray-800 truncate max-w-[130px] lg:max-w-[170px]"
                  title={profile.nombre}
                >
                  {profile.nombre}
                </span>
                <span className="text-[10px] uppercase font-bold text-gray-600 bg-gray-200/90 px-1.5 py-0.5 rounded shrink-0">
                  {profile.rol}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="p-2 text-gray-500 hover:text-red-600 transition-colors rounded-lg hover:bg-gray-50 shrink-0 cursor-pointer"
                title="Cerrar sesión"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="text-sm font-semibold text-gray-700 hover:text-petlink-green-700 px-3 py-2 whitespace-nowrap transition-colors shrink-0 cursor-pointer"
            >
              Iniciar sesión
            </button>
          )}

          {isAuthorizedUser && (
            <button
              type="button"
              onClick={onOpenReportModal}
              className="inline-flex items-center gap-1.5 bg-petlink-green-600 hover:bg-petlink-green-700 text-white px-4 py-2 rounded-full font-semibold text-xs lg:text-sm whitespace-nowrap transition-colors shadow-sm hover:shadow shrink-0 cursor-pointer"
            >
              <span>Publicar denuncia</span>
              <Plus className="w-4 h-4 shrink-0" />
            </button>
          )}
        </div>

        {/* Mobile actions + menu button */}
        <div className="flex md:hidden items-center gap-2">
          {isAuthorizedUser && (
            <button
              type="button"
              onClick={onOpenReportModal}
              className="inline-flex items-center gap-1 bg-petlink-green-600 hover:bg-petlink-green-700 text-white px-3 py-1.5 rounded-full font-semibold text-xs whitespace-nowrap transition-colors shadow-xs shrink-0"
            >
              <span>Publicar denuncia</span>
              <Plus className="w-3.5 h-3.5 shrink-0" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-xl text-gray-600 hover:text-gray-900 hover:bg-gray-100 focus:outline-none"
            aria-label="Menú principal"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-gray-200 px-4 pt-2 pb-6 space-y-3 shadow-lg animate-in slide-in-from-top-2 duration-150">
          <nav className="flex flex-col space-y-2">
            {navLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                onClick={(e) => {
                  handleLinkClick(e, link);
                  setMobileMenuOpen(false);
                }}
                className={`text-base py-2 border-b border-gray-50 ${
                  currentView === link.view && link.view !== 'home'
                    ? 'font-bold text-petlink-green-700'
                    : 'font-medium text-gray-700 hover:text-petlink-green-700'
                }`}
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="pt-2 flex flex-col gap-2">
            {roleViews.map(({ view, label }) => (
              <button
                key={view}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate && onNavigate(view);
                }}
                className="w-full text-center py-2 text-xs font-semibold bg-petlink-green-50 text-petlink-green-800 rounded-xl border border-petlink-green-200"
              >
                {label}
              </button>
            ))}

            {profile ? (
              <div className="flex items-center justify-between bg-gray-50 p-3 rounded-xl">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-petlink-green-100 text-petlink-green-800 flex items-center justify-center font-bold text-xs">
                    {profile.nombre.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-gray-900">{profile.nombre}</div>
                    <div className="text-xs text-petlink-green-700">{profile.rol}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void handleLogout();
                    setMobileMenuOpen(false);
                  }}
                  className="text-xs text-red-600 font-medium px-2 py-1 bg-white border border-red-200 rounded-lg"
                >
                  Cerrar sesión
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuthModal();
                }}
                className="w-full text-center py-2.5 text-sm font-medium text-gray-700 bg-gray-50 rounded-xl"
              >
                Iniciar sesión
              </button>
            )}

            {isAuthorizedUser && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenReportModal();
                }}
                className="w-full inline-flex items-center justify-center gap-2 bg-petlink-green-600 text-white py-2.5 rounded-xl font-semibold text-sm shadow-sm"
              >
                <span>Publicar denuncia</span>
                <Plus className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
