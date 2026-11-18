import { useState } from 'react';
import { PawPrint, Menu, X, Plus, LogOut, User as UserIcon, Shield } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface NavbarProps {
  onOpenReportModal: () => void;
  onOpenAuthModal: () => void;
}

export const Navbar = ({ onOpenReportModal, onOpenAuthModal }: NavbarProps) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { profile, signOut } = useAuth();

  const navLinks = [
    { label: 'Buscar mascotas', href: '#reportes' },
    { label: 'Adopciones', href: '#adopciones' },
    { label: 'Refugios', href: '#refugios' },
    { label: 'Cuidados', href: '#como-funciona' },
  ];

  const handleLogout = async () => {
    await signOut();
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
        {/* Logo */}
        <a href="#inicio" className="flex items-center gap-2.5 group">
          <div className="w-10 h-10 rounded-xl bg-petlink-green-600 text-white flex items-center justify-center shadow-sm group-hover:bg-petlink-green-700 transition-colors">
            <PawPrint className="w-5 h-5" />
          </div>
          <span className="font-extrabold text-xl tracking-tight text-gray-900">
            PET<span className="text-petlink-green-600">LINK</span>
          </span>
        </a>

        {/* Desktop Nav Links */}
        <nav className="hidden md:flex items-center gap-8">
          {navLinks.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className="text-sm font-medium text-gray-700 hover:text-petlink-green-700 transition-colors"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Right Actions */}
        <div className="hidden md:flex items-center gap-4">
          {profile ? (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 bg-gray-50 border border-gray-200/80 px-3 py-1.5 rounded-full">
                <div className="w-7 h-7 rounded-full bg-petlink-green-100 text-petlink-green-800 flex items-center justify-center font-bold text-xs">
                  {profile.nombre.charAt(0).toUpperCase()}
                </div>
                <div className="text-left">
                  <div className="text-xs font-semibold text-gray-800 leading-tight max-w-[120px] truncate">
                    {profile.nombre}
                  </div>
                  <div className="flex items-center gap-1 text-[10px] text-petlink-green-700 font-medium">
                    {profile.rol === 'ADMINISTRADOR' ? (
                      <span className="inline-flex items-center gap-0.5 text-purple-700 font-semibold">
                        <Shield className="w-2.5 h-2.5" /> Admin
                      </span>
                    ) : profile.rol === 'RESCATISTA' ? (
                      <span className="text-emerald-700 font-semibold">Rescatista</span>
                    ) : (
                      <span>Comunidad</span>
                    )}
                  </div>
                </div>
              </div>
              <button
                onClick={handleLogout}
                title="Cerrar sesión"
                className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors"
                aria-label="Cerrar sesión"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenAuthModal}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-700 hover:text-petlink-green-700 transition-colors px-3 py-2 rounded-xl hover:bg-gray-50"
            >
              <UserIcon className="w-4 h-4" />
              <span>Iniciar sesión</span>
            </button>
          )}

          <button
            onClick={onOpenReportModal}
            className="inline-flex items-center gap-1.5 bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-sm font-medium px-4 py-2.5 rounded-full shadow-sm hover:shadow transition-all"
          >
            <span>Reportar mascota</span>
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Mobile menu button */}
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="md:hidden p-2 text-gray-700 hover:text-gray-900"
          aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
        >
          {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Navigation Dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-gray-100 px-4 pt-3 pb-6 space-y-4 shadow-lg animate-in fade-in slide-in-from-top duration-200">
          <nav className="flex flex-col space-y-3">
            {navLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="text-base font-medium text-gray-800 hover:text-petlink-green-700 py-1"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="pt-3 border-t border-gray-100 flex flex-col gap-3">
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
                  onClick={() => {
                    handleLogout();
                    setMobileMenuOpen(false);
                  }}
                  className="text-xs text-red-600 font-medium px-2 py-1 bg-white border border-red-200 rounded-lg"
                >
                  Cerrar sesión
                </button>
              </div>
            ) : (
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuthModal();
                }}
                className="w-full text-center py-2.5 text-sm font-medium text-gray-700 bg-gray-50 rounded-xl"
              >
                Iniciar sesión
              </button>
            )}

            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenReportModal();
              }}
              className="w-full inline-flex items-center justify-center gap-2 bg-petlink-green-600 text-white py-2.5 rounded-xl font-medium text-sm shadow-sm"
            >
              <span>Reportar mascota</span>
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
