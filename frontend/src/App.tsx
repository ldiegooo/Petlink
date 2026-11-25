import { useState, useMemo, useEffect, useCallback } from 'react';
import { Navbar, AppView } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { Hero } from './components/home/Hero';
import { ActionCards } from './components/home/ActionCards';
import { QuickSearch } from './components/home/QuickSearch';
import { RecentReports } from './components/home/RecentReports';
import { HowItWorks } from './components/home/HowItWorks';
import { AdoptionsSection } from './components/home/AdoptionsSection';
import { AlertBanner } from './components/home/AlertBanner';
import { ReportModal } from './components/modals/ReportModal';
import { DetailModal } from './components/modals/DetailModal';
import { AuthModal } from './components/modals/AuthModal';
import { AdoptionDetailModal } from './components/modals/AdoptionDetailModal';
import { AdoptionsCatalog } from './components/adoptions/AdoptionsCatalog';
import { ShelterDashboard } from './components/shelters/ShelterDashboard';
import { RescuerPanel } from './components/rescuers/RescuerPanel';
import { AdminPanel } from './components/admin/AdminPanel';
import { MyReportsPanel } from './components/reports/MyReportsPanel';
import { useAuth } from './context/AuthContext';

import { PetReport, FilterKind, ReportKind } from './types/report';
import { AdoptionPet } from './types/adoption';
import { ValidatedMapSighting } from './types/sighting';
import { fetchReports } from './services/reportsService';
import { fetchAdoptionPets } from './services/adoptionsService';
import { fetchValidatedSightingsForMap } from './services/sightingsService';

function getViewFromPathname(pathname: string): AppView {
  const normalized = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (normalized === '/adopciones') return 'adoptions';
  if (normalized === '/refugios') return 'shelter-dashboard';
  if (normalized === '/rescatistas') return 'rescuer-panel';
  if (normalized === '/admin') return 'admin-panel';
  if (normalized === '/mis-reportes') return 'my-reports';
  return 'home';
}

function getPathnameFromView(view: AppView): string {
  if (view === 'adoptions') return '/adopciones';
  if (view === 'shelter-dashboard') return '/refugios';
  if (view === 'rescuer-panel') return '/rescatistas';
  if (view === 'admin-panel') return '/admin';
  if (view === 'my-reports') return '/mis-reportes';
  return '/';
}

export default function App() {
  const [currentView, setCurrentView] = useState<AppView>(() =>
    typeof window !== 'undefined' ? getViewFromPathname(window.location.pathname) : 'home'
  );
  const [reports, setReports] = useState<PetReport[]>([]);
  const [validatedSightings, setValidatedSightings] = useState<ValidatedMapSighting[]>([]);
  const [adoptions, setAdoptions] = useState<AdoptionPet[]>([]);
  const [sessionPublishedPets, setSessionPublishedPets] = useState<AdoptionPet[]>([]);
  const [selectedAdoptionPet, setSelectedAdoptionPet] = useState<AdoptionPet | null>(null);

  const [activeFilter, setActiveFilter] = useState<FilterKind>('Todos los reportes');
  const [searchLocation, setSearchLocation] = useState<string>('');
  const [searchSpecies, setSearchSpecies] = useState<string>('Todas las mascotas');

  const [selectedReport, setSelectedReport] = useState<PetReport | null>(null);
  const [reportModalMode, setReportModalMode] = useState<ReportKind | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const navigateToView = useCallback((view: AppView) => {
    setCurrentView(view);
    if (typeof window !== 'undefined') {
      const targetPath = getPathnameFromView(view);
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ view }, '', targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  // Sincronización con los botones Atrás/Adelante del navegador (ruta /adopciones, /refugios, /)
  useEffect(() => {
    const handlePopState = () => {
      setCurrentView(getViewFromPathname(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const loadReports = useCallback(async () => {
    try {
      const { reports: fetched } = await fetchReports({
        page: 1,
        limit: 50,
        incluirReunidos24h: 'true',
      });
      setReports(fetched);
    } catch (err) {
      console.warn('No se pudieron cargar reportes desde el backend:', err);
    }
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  // Carga en una sola petición los avistamientos públicos con estadoRevision === 'VALIDADO'
  // al iniciar o al regresar a la vista principal (p. ej. tras dictaminar en el panel admin).
  useEffect(() => {
    if (currentView !== 'home') return;
    let isMounted = true;
    fetchValidatedSightingsForMap().then((items) => {
      if (isMounted) {
        setValidatedSightings(items);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [currentView]);

  // Vista previa de adopciones desde PostgreSQL. Si el backend falla no se muestran
  // mascotas/refugios ficticios en la portada (el catálogo sí indica "Vista demo").
  useEffect(() => {
    let isMounted = true;
    const loadAdoptionsPreview = async () => {
      const result = await fetchAdoptionPets({ page: 1, limit: 6 }, sessionPublishedPets);
      if (isMounted) {
        setAdoptions(result.source === 'api' ? result.items : []);
      }
    };
    void loadAdoptionsPreview();
    return () => {
      isMounted = false;
    };
  }, [sessionPublishedPets]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  // Avisar si la cuenta no pudo darse de alta en el backend (registro incompleto)
  const { backendSyncError } = useAuth();
  useEffect(() => {
    if (backendSyncError) showToast(backendSyncError);
  }, [backendSyncError]);

  // Filtered reports calculation
  const filteredReports = useMemo(() => {
    return reports.filter((report) => {
      // Kind filter
      if (activeFilter === 'Perdidos' && report.kind !== 'lost') {
        return false;
      }
      if (activeFilter === 'Encontrados' && report.kind !== 'found') {
        return false;
      }

      // Location search ("¿Dónde buscamos?")
      if (searchLocation.trim()) {
        const q = searchLocation.trim().toLowerCase();
        const matchesLocation = report.location.toLowerCase().includes(q);
        const matchesDescription = (report.description || '').toLowerCase().includes(q);
        const matchesName = report.name.toLowerCase().includes(q);
        const matchesTraits = report.traits.some((t) => t.toLowerCase().includes(q));
        if (!matchesLocation && !matchesDescription && !matchesName && !matchesTraits) {
          return false;
        }
      }

      // Species filter
      if (
        searchSpecies !== 'Todas las mascotas' &&
        report.species.toLowerCase() !== searchSpecies.toLowerCase()
      ) {
        return false;
      }

      return true;
    });
  }, [reports, activeFilter, searchLocation, searchSpecies]);

  const handleQuickSearch = (params: {
    location: string;
    species: string;
    searchMode: 'lost' | 'found';
  }) => {
    setSearchLocation(params.location);
    setSearchSpecies(params.species);
    setActiveFilter(params.searchMode === 'lost' ? 'Perdidos' : 'Encontrados');

    // Smooth scroll to reports section
    const el = document.getElementById('reportes');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleAddLocalReport = (newReport: {
    name: string;
    kind: ReportKind;
    species: 'Perro' | 'Gato' | 'Otro';
    traits: string[];
    location: string;
    description: string;
    coordinates: { lat: number; lng: number };
  }) => {
    const reportItem: PetReport = {
      id: `DEMO-${Date.now().toString().slice(-4)}`,
      name: newReport.name,
      kind: newReport.kind,
      badge: newReport.kind === 'lost' ? 'SE BUSCA' : 'ENCONTRADO',
      species: newReport.species,
      traits: newReport.traits.length ? newReport.traits : ['Nuevo reporte en demo'],
      location: newReport.location,
      timeAgo: 'Hace unos momentos',
      imageUrl:
        newReport.species === 'Gato'
          ? 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=800&q=80'
          : 'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=800&q=80',
      description: newReport.description,
      coordinates: newReport.coordinates,
    };

    setReports((prev) => [reportItem, ...prev]);
  };

  return (
    <div className="min-h-screen flex flex-col bg-white">
      {/* Navbar */}
      <Navbar
        onOpenReportModal={() => setReportModalMode('lost')}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
        currentView={currentView}
        onNavigate={navigateToView}
      />

      {/* Main Content */}
      <main className="flex-1">
        {currentView === 'adoptions' ? (
          <AdoptionsCatalog
            onBackToHome={() => navigateToView('home')}
            extraPets={sessionPublishedPets}
            onApplyForAdoption={(pet) =>
              showToast(
                `Prototipo Sprint 4: La solicitud socioeconómica y seguimiento privado para adoptar a "${pet.name}" se habilitará en la siguiente fase.`
              )
            }
          />
        ) : currentView === 'rescuer-panel' ? (
          <RescuerPanel onBackToHome={() => navigateToView('home')} />
        ) : currentView === 'admin-panel' ? (
          <AdminPanel onBackToHome={() => navigateToView('home')} />
        ) : currentView === 'my-reports' ? (
          <MyReportsPanel
            onBackToHome={() => navigateToView('home')}
            onOpenReportModal={() => setReportModalMode('lost')}
            onSelectReport={(r) => setSelectedReport(r)}
            onReportStatusChanged={(updatedReport) => {
              setReports((prev) => {
                const exists = prev.some((r) => r.id === updatedReport.id);
                return exists
                  ? prev.map((r) => (r.id === updatedReport.id ? updatedReport : r))
                  : [updatedReport, ...prev];
              });
              void loadReports();
              void fetchValidatedSightingsForMap().then(setValidatedSightings);
            }}
          />
        ) : currentView === 'shelter-dashboard' ? (
          <ShelterDashboard
            onBackToHome={() => navigateToView('home')}
            onOpenAdoptionDetail={(pet) => setSelectedAdoptionPet(pet)}
            onPetPublishedExternal={(pet) =>
              setSessionPublishedPets((prev) => [pet, ...prev])
            }
          />
        ) : (
          <>
            {/* Hero Section with OpenStreetMap + Leaflet map */}
            <Hero
              reports={reports}
              validatedSightings={validatedSightings}
              onSelectReport={(r) => setSelectedReport(r)}
              onSelectMapCategory={(cat) => {
                if (cat === 'Todos') {
                  setSearchSpecies('Todas las mascotas');
                } else if (cat === 'Perros') {
                  setSearchSpecies('Perro');
                } else if (cat === 'Gatos') {
                  setSearchSpecies('Gato');
                } else {
                  setSearchSpecies('Otro');
                }
              }}
            />

            {/* Action Cards (Perdí / Encontré) */}
            <ActionCards onTriggerReport={(kind) => setReportModalMode(kind)} />

            {/* Quick Search */}
            <QuickSearch onSearch={handleQuickSearch} />

            {/* Recent Reports */}
            <RecentReports
              reports={filteredReports}
              activeFilter={activeFilter}
              onFilterChange={(f: FilterKind) => {
                setActiveFilter(f);
                setSearchLocation('');
                setSearchSpecies('Todas las mascotas');
              }}
              onSelectReport={(r: PetReport) => setSelectedReport(r)}
              onViewAllReports={() => {
                setActiveFilter('Todos los reportes');
                setSearchLocation('');
                setSearchSpecies('Todas las mascotas');
              }}
              onExploreMap={() => {
                const el = document.getElementById('inicio');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
              onViewMyZone={() => {
                showToast('Mostrando reportes ordenados por cercanía en esta demostración.');
              }}
            />

            {/* How It Works */}
            <HowItWorks />

            {/* Adoptions Section */}
            <AdoptionsSection
              adoptions={adoptions}
              onSelectPet={(pet: AdoptionPet) => setSelectedAdoptionPet(pet)}
              onViewAllAdoptions={() => navigateToView('adoptions')}
              onViewShelters={() => navigateToView('shelter-dashboard')}
            />

            {/* Alert Callout Banner */}
            <AlertBanner
              onRegisterAlerts={() =>
                showToast(
                  'Las alertas de proximidad geolocalizadas se notificarán dentro de la plataforma PETLINK y por correo registrado.'
                )
              }
            />
          </>
        )}
      </main>

      {/* Footer */}
      <Footer
        onOpenReportModal={() => setReportModalMode('lost')}
        onNotice={(msg) => showToast(msg)}
        onNavigate={navigateToView}
      />

      {/* Modals */}
      <ReportModal
        mode={reportModalMode}
        onClose={() => setReportModalMode(null)}
        onReportCreated={(created) => {
          setReports((prev) => [created, ...prev]);
          showToast('Reporte publicado exitosamente en la comunidad PETLINK.');
        }}
        onAddReportLocally={handleAddLocalReport}
      />

      <DetailModal
        report={selectedReport}
        onClose={() => setSelectedReport(null)}
        onHaveInfo={(r) => {
          showToast(`Prototipo: El canal de contacto seguro para el reporte de "${r.name}" se habilitará en la fase de backend.`);
          setSelectedReport(null);
        }}
        onSightingCreated={() => {
          showToast(
            `¡Avistamiento registrado para ${selectedReport?.name || 'la mascota'}! Quedó en estado PENDIENTE de validación.`
          );
        }}
      />

      <AdoptionDetailModal
        pet={selectedAdoptionPet}
        isOpen={Boolean(selectedAdoptionPet)}
        onClose={() => setSelectedAdoptionPet(null)}
        onApplyForAdoption={(pet) => {
          showToast(
            `Prototipo Sprint 4: La solicitud socioeconómica y seguimiento privado para adoptar a "${pet.name}" se habilitará en la siguiente fase.`
          );
          setSelectedAdoptionPet(null);
        }}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={(msg) => showToast(msg)}
      />

      {/* Ephemeral Toast Notification */}
      {toastMessage && (
        <aside
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 max-w-md bg-gray-900 text-white text-xs sm:text-sm px-4 py-3 rounded-2xl shadow-xl flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom duration-200"
        >
          <span>{toastMessage}</span>
          <button
            onClick={() => setToastMessage(null)}
            className="text-gray-400 hover:text-white font-bold p-1"
          >
            ✕
          </button>
        </aside>
      )}
    </div>
  );
}
