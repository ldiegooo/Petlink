import { useState, useMemo, useEffect, useCallback } from 'react';
import { Navbar, AppView } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { Hero } from './components/home/Hero';
import { ActionCards } from './components/home/ActionCards';
import { QuickSearch } from './components/home/QuickSearch';
import { RecentReports } from './components/home/RecentReports';
import { HowItWorks } from './components/home/HowItWorks';
import { AdoptionsSection } from './components/home/AdoptionsSection';
import { ReportModal } from './components/modals/ReportModal';
import { DetailModal } from './components/modals/DetailModal';
import { AuthModal } from './components/modals/AuthModal';
import { AdoptionDetailModal } from './components/modals/AdoptionDetailModal';
import { AdoptionApplicationModal } from './components/modals/AdoptionApplicationModal';
import { DonationModal } from './components/modals/DonationModal';
import { AiMatchSuggestionsModal } from './components/ai/AiMatchSuggestionsModal';
import { LegalInfoModal, LegalInfoTopic } from './components/modals/LegalInfoModal';

// Desactivación temporal de accesos visibles a IA en la interfaz (sin eliminar la integración)
const ENABLE_AI_ASSISTANT_UI = false;
import { AdoptionsCatalog } from './components/adoptions/AdoptionsCatalog';
import { MyAdoptionApplicationsPanel } from './components/adoptions/MyAdoptionApplicationsPanel';
import { MyDonationsPanel } from './components/donations/MyDonationsPanel';
import { PublicSheltersDirectory } from './components/shelters/PublicSheltersDirectory';
import { PetCareSection } from './components/care/PetCareSection';
import { ShelterDashboard } from './components/shelters/ShelterDashboard';
import { RescuerPanel } from './components/rescuers/RescuerPanel';
import { CitizenModerationPanel } from './components/moderation/CitizenModerationPanel';
import { AdminPanel } from './components/admin/AdminPanel';
import { MyReportsPanel } from './components/reports/MyReportsPanel';
import { useAuth } from './context/AuthContext';

import { PetReport, FilterKind, ReportKind } from './types/report';
import { AdoptionPet } from './types/adoption';
import type { DonationReturnOutcome, DonationShelterTarget } from './types/donation';
import { ValidatedMapSighting } from './types/sighting';
import { fetchReports } from './services/reportsService';
import { fetchAdoptionPets } from './services/adoptionsService';
import { parseDonationReturnParam } from './services/donationsService';
import { fetchValidatedSightingsForMap } from './services/sightingsService';

function getViewFromPathname(pathname: string): AppView {
  const normalized = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (normalized === '/adopciones') return 'adoptions';
  if (normalized === '/mis-adopciones') return 'my-adoptions';
  if (normalized === '/mis-donaciones') return 'my-donations';
  if (normalized === '/refugios') return 'shelters';
  if (normalized === '/cuidados') return 'care';
  if (normalized === '/mi-refugio') return 'shelter-dashboard';
  if (normalized === '/rescatistas') return 'rescuer-panel';
  if (normalized === '/denuncias') return 'citizen-moderation';
  if (normalized === '/admin') return 'admin-panel';
  if (normalized === '/mis-reportes') return 'my-reports';
  return 'home';
}

function getPathnameFromView(view: AppView): string {
  if (view === 'adoptions') return '/adopciones';
  if (view === 'my-adoptions') return '/mis-adopciones';
  if (view === 'my-donations') return '/mis-donaciones';
  if (view === 'shelters') return '/refugios';
  if (view === 'care') return '/cuidados';
  if (view === 'shelter-dashboard') return '/mi-refugio';
  if (view === 'rescuer-panel') return '/rescatistas';
  if (view === 'citizen-moderation') return '/denuncias';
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
  const [applicationPet, setApplicationPet] = useState<AdoptionPet | null>(null);
  const [isDonationModalOpen, setIsDonationModalOpen] = useState<boolean>(false);
  const [donationTargetShelter, setDonationTargetShelter] =
    useState<DonationShelterTarget | null>(null);
  const [donationReturnBanner, setDonationReturnBanner] =
    useState<DonationReturnOutcome | null>(null);
  const [isAiModalOpen, setIsAiModalOpen] = useState<boolean>(false);
  const [aiSourceReport, setAiSourceReport] = useState<PetReport | null>(null);

  const [activeFilter, setActiveFilter] = useState<FilterKind>('Todos los reportes');
  const [searchLocation, setSearchLocation] = useState<string>('');
  const [searchSpecies, setSearchSpecies] = useState<string>('Todas las mascotas');

  const [selectedReport, setSelectedReport] = useState<PetReport | null>(null);
  const [reportModalMode, setReportModalMode] = useState<ReportKind | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [legalInfoTopic, setLegalInfoTopic] = useState<LegalInfoTopic | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [pendingScrollSection, setPendingScrollSection] = useState<string | null>(null);

  const navigateToView = useCallback((view: AppView) => {
    setPendingScrollSection(null);
    setCurrentView(view);
    if (typeof window !== 'undefined') {
      const targetPath = getPathnameFromView(view);
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ view }, '', targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const navigateToHomeSection = useCallback(
    (sectionId: string, filter?: FilterKind) => {
      if (filter) {
        setActiveFilter(filter);
        setSearchLocation('');
        setSearchSpecies('Todas las mascotas');
      }

      if (currentView !== 'home') {
        setCurrentView('home');
        if (typeof window !== 'undefined' && window.location.pathname !== '/') {
          window.history.pushState({ view: 'home' }, '', '/');
        }
        setPendingScrollSection(sectionId);
        return;
      }

      if (typeof window !== 'undefined') {
        const target = document.getElementById(sectionId);
        if (target && sectionId !== 'inicio') {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }
    },
    [currentView]
  );

  useEffect(() => {
    if (currentView !== 'home' || !pendingScrollSection) return;
    const sectionToScroll = pendingScrollSection;
    setPendingScrollSection(null);

    const frameId = window.requestAnimationFrame(() => {
      const target = document.getElementById(sectionToScroll);
      if (target && sectionToScroll !== 'inicio') {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [currentView, pendingScrollSection]);

  // Sincronización con los botones Atrás/Adelante del navegador y lectura de retorno de Mercado Pago (?donation=...)
  useEffect(() => {
    const consumeDonationReturn = () => {
      if (typeof window === 'undefined') return;
      const outcome = parseDonationReturnParam(window.location.search);
      if (outcome) {
        setDonationReturnBanner(outcome);
        window.history.replaceState(
          window.history.state,
          '',
          window.location.pathname
        );
      }
    };

    consumeDonationReturn();

    const handlePopState = () => {
      setCurrentView(getViewFromPathname(window.location.pathname));
      consumeDonationReturn();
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

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  }, []);

  // Avisar si la cuenta no pudo darse de alta en el backend o si la sesión fue desplazada por otro dispositivo
  const {
    hasRealSession,
    isConfigured,
    backendSyncError,
    sessionRevokedMessage,
    clearSessionRevokedMessage,
  } = useAuth();
  const [authModalNotice, setAuthModalNotice] = useState<string | null>(null);

  const handleOpenReportModal = useCallback(
    (initialKind: ReportKind = 'lost') => {
      if (isConfigured && !hasRealSession) {
        setAuthModalNotice(
          'Inicia sesión con tu cuenta de PETLINK para publicar una denuncia de mascota perdida o encontrada.'
        );
        setIsAuthModalOpen(true);
        return;
      }
      setReportModalMode(initialKind);
    },
    [hasRealSession, isConfigured]
  );

  const handleOpenAdoptionApplication = useCallback(
    (pet: AdoptionPet) => {
      setSelectedAdoptionPet(null);
      if (!hasRealSession) {
        setAuthModalNotice(
          `Inicia sesión con tu cuenta de PETLINK para enviar una solicitud de adopción para "${pet.name}".`
        );
        setIsAuthModalOpen(true);
        return;
      }
      setApplicationPet(pet);
    },
    [hasRealSession]
  );

  const handleOpenDonationModal = useCallback(
    (shelter?: DonationShelterTarget | null) => {
      setSelectedAdoptionPet(null);
      if (!hasRealSession) {
        setAuthModalNotice(
          shelter?.name
            ? `Inicia sesión con tu cuenta de PETLINK para donar a "${shelter.name}" vía Mercado Pago.`
            : 'Inicia sesión con tu cuenta de PETLINK para realizar una donación vía Mercado Pago.'
        );
        setIsAuthModalOpen(true);
        return;
      }
      setDonationTargetShelter(shelter ?? null);
      setIsDonationModalOpen(true);
    },
    [hasRealSession]
  );

  const handleOpenAiSuggestions = useCallback(
    (report?: PetReport | null) => {
      setSelectedReport(null);
      if (!hasRealSession) {
        setAuthModalNotice(
          'Inicia sesión con tu cuenta de PETLINK para consultar sugerencias orientativas de coincidencias con IA.'
        );
        setIsAuthModalOpen(true);
        return;
      }
      setAiSourceReport(report ?? null);
      setIsAiModalOpen(true);
    },
    [hasRealSession]
  );

  useEffect(() => {
    if (backendSyncError) showToast(backendSyncError);
  }, [backendSyncError, showToast]);

  useEffect(() => {
    if (!sessionRevokedMessage) return;
    showToast(sessionRevokedMessage);
    setAuthModalNotice(sessionRevokedMessage);
    setReportModalMode(null);
    setApplicationPet(null);
    setIsDonationModalOpen(false);
    setDonationTargetShelter(null);
    setIsAiModalOpen(false);
    setAiSourceReport(null);
    if (
      currentView === 'admin-panel' ||
      currentView === 'citizen-moderation' ||
      currentView === 'shelter-dashboard' ||
      currentView === 'rescuer-panel' ||
      currentView === 'my-reports' ||
      currentView === 'my-adoptions' ||
      currentView === 'my-donations'
    ) {
      navigateToView('home');
    }
    setIsAuthModalOpen(true);
    clearSessionRevokedMessage();
  }, [sessionRevokedMessage, currentView, navigateToView, clearSessionRevokedMessage, showToast]);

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
        onOpenReportModal={() => handleOpenReportModal('lost')}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
        currentView={currentView}
        onNavigate={navigateToView}
        onNavigateToSection={(sectionId) => navigateToHomeSection(sectionId)}
      />

      {/* Main Content */}
      <main className="flex-1">
        {/* Banner de retorno desde Mercado Pago (?donation=success|pending|failure) */}
        {donationReturnBanner && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
            <div
              role="status"
              className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm shadow-sm ${
                donationReturnBanner === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : donationReturnBanner === 'pending'
                  ? 'bg-amber-50 border-amber-200 text-amber-950'
                  : 'bg-rose-50 border-rose-200 text-rose-950'
              }`}
            >
              <div className="space-y-0.5">
                <p className="font-extrabold">
                  {donationReturnBanner === 'success'
                    ? 'Pago reportado como aprobado por Mercado Pago'
                    : donationReturnBanner === 'pending'
                    ? 'Tu donación quedó pendiente de acreditación'
                    : 'La donación no se completó o fue cancelada'}
                </p>
                <p className="text-xs opacity-90">
                  {donationReturnBanner === 'success'
                    ? 'El estado oficial se confirma automáticamente en el servidor de PETLINK mediante notificación verificada. Puedes consultar tu registro real en «Mis donaciones».'
                    : donationReturnBanner === 'pending'
                    ? 'Mercado Pago notificará automáticamente al servidor cuando el pago sea acreditado. Puedes revisar el estado actualizado en «Mis donaciones».'
                    : 'No se realizó el cargo o el proceso fue cancelado en Mercado Pago. Puedes intentarlo nuevamente cuando lo desees.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {donationReturnBanner === 'failure' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setDonationReturnBanner(null);
                      handleOpenDonationModal(null);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                  >
                    Reintentar donación
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setDonationReturnBanner(null);
                      navigateToView('my-donations');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold"
                  >
                    Ir a Mis donaciones
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDonationReturnBanner(null)}
                  className={`px-2.5 py-2 rounded-xl border text-xs font-semibold hover:bg-black/5 ${
                    donationReturnBanner === 'success'
                      ? 'border-emerald-300'
                      : donationReturnBanner === 'pending'
                      ? 'border-amber-300'
                      : 'border-rose-300'
                  }`}
                  aria-label="Cerrar aviso de donación"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        )}

        {currentView === 'adoptions' ? (
          <AdoptionsCatalog
            onBackToHome={() => navigateToView('home')}
            extraPets={sessionPublishedPets}
            onApplyForAdoption={handleOpenAdoptionApplication}
            onDonateToShelter={handleOpenDonationModal}
          />
        ) : currentView === 'my-adoptions' ? (
          <MyAdoptionApplicationsPanel
            onBackToHome={() => navigateToView('home')}
            onExploreAdoptions={() => navigateToView('adoptions')}
            onOpenAuthModal={() => setIsAuthModalOpen(true)}
          />
        ) : currentView === 'my-donations' ? (
          <MyDonationsPanel
            onBackToHome={() => navigateToView('home')}
            onOpenNewDonation={() => handleOpenDonationModal(null)}
            onOpenAuthModal={() => setIsAuthModalOpen(true)}
          />
        ) : currentView === 'shelters' ? (
          <PublicSheltersDirectory
            onBackToHome={() => navigateToView('home')}
            onOpenShelterDashboard={() => navigateToView('shelter-dashboard')}
            onDonateToShelter={handleOpenDonationModal}
          />
        ) : currentView === 'care' ? (
          <PetCareSection
            onBackToHome={() => navigateToView('home')}
            onExploreAdoptions={() => navigateToView('adoptions')}
            onExploreShelters={() => navigateToView('shelters')}
          />
        ) : currentView === 'rescuer-panel' ? (
          <RescuerPanel onBackToHome={() => navigateToView('home')} />
        ) : currentView === 'citizen-moderation' ? (
          <CitizenModerationPanel
            onBackToHome={() => navigateToView('home')}
            onOpenAuthModal={() => setIsAuthModalOpen(true)}
          />
        ) : currentView === 'admin-panel' ? (
          <AdminPanel onBackToHome={() => navigateToView('home')} />
        ) : currentView === 'my-reports' ? (
          <MyReportsPanel
            onBackToHome={() => navigateToView('home')}
            onOpenReportModal={() => handleOpenReportModal('lost')}
            onSelectReport={(r) => setSelectedReport(r)}
            onSearchAiMatches={ENABLE_AI_ASSISTANT_UI ? handleOpenAiSuggestions : undefined}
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
            <ActionCards onTriggerReport={(kind) => handleOpenReportModal(kind)} />

            {/* Quick Search */}
            <QuickSearch onSearch={handleQuickSearch} />

            {/* Recent Reports */}
            <RecentReports
              reports={filteredReports}
              activeFilter={activeFilter}
              hasActiveFilters={
                activeFilter !== 'Todos los reportes' ||
                Boolean(searchLocation.trim()) ||
                searchSpecies !== 'Todas las mascotas'
              }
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
              onOpenAiAssistant={
                ENABLE_AI_ASSISTANT_UI ? () => handleOpenAiSuggestions(null) : undefined
              }
            />

            {/* How It Works */}
            <HowItWorks />

            {/* Adoptions Section */}
            <AdoptionsSection
              adoptions={adoptions}
              onSelectPet={(pet: AdoptionPet) => setSelectedAdoptionPet(pet)}
              onApplyForAdoption={handleOpenAdoptionApplication}
              onViewAllAdoptions={() => navigateToView('adoptions')}
              onViewShelters={() => navigateToView('shelters')}
            />
          </>
        )}
      </main>

      {/* Footer */}
      <Footer
        onOpenReportModal={() => handleOpenReportModal('lost')}
        onNotice={(msg) => showToast(msg)}
        onNavigate={navigateToView}
        onNavigateToSection={navigateToHomeSection}
        onOpenInfoModal={(topic) => setLegalInfoTopic(topic)}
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
        onRequireAuth={() => {
          const reportName = selectedReport?.name;
          setSelectedReport(null);
          setAuthModalNotice(
            reportName
              ? `Inicia sesión con tu cuenta de PETLINK para reportar un avistamiento de "${reportName}".`
              : 'Inicia sesión con tu cuenta de PETLINK para reportar un avistamiento comunitario.'
          );
          setIsAuthModalOpen(true);
        }}
        onSightingCreated={() => {
          showToast(
            `¡Avistamiento registrado para ${selectedReport?.name || 'la mascota'}! Quedó en estado PENDIENTE de validación.`
          );
        }}
        onSearchAiMatches={ENABLE_AI_ASSISTANT_UI ? handleOpenAiSuggestions : undefined}
      />

      <AdoptionDetailModal
        pet={selectedAdoptionPet}
        isOpen={Boolean(selectedAdoptionPet)}
        onClose={() => setSelectedAdoptionPet(null)}
        onApplyForAdoption={handleOpenAdoptionApplication}
        onDonateToShelter={handleOpenDonationModal}
      />

      <AdoptionApplicationModal
        pet={applicationPet}
        isOpen={Boolean(applicationPet)}
        onClose={() => setApplicationPet(null)}
        onRequireAuth={() => {
          setAuthModalNotice(
            'Inicia sesión con tu cuenta de PETLINK para enviar tu solicitud de adopción.'
          );
          setIsAuthModalOpen(true);
        }}
        onApplicationSubmitted={(_created, pet) => {
          showToast(
            `Solicitud de adopción enviada para "${pet.name}". Puedes seguir su estado en «Mis adopciones».`
          );
        }}
        onGoToMyApplications={() => navigateToView('my-adoptions')}
      />

      <DonationModal
        isOpen={isDonationModalOpen}
        initialShelter={donationTargetShelter}
        onClose={() => {
          setIsDonationModalOpen(false);
          setDonationTargetShelter(null);
        }}
        onRequireAuth={() => {
          setAuthModalNotice(
            'Inicia sesión con tu cuenta de PETLINK para realizar una donación segura con Mercado Pago.'
          );
          setIsAuthModalOpen(true);
        }}
      />

      <AiMatchSuggestionsModal
        isOpen={ENABLE_AI_ASSISTANT_UI && isAiModalOpen}
        sourceReport={aiSourceReport}
        availableReports={reports}
        onClose={() => {
          setIsAiModalOpen(false);
          setAiSourceReport(null);
        }}
        onRequireAuth={() => {
          setAuthModalNotice(
            'Inicia sesión con tu cuenta de PETLINK para consultar sugerencias orientativas de coincidencias con IA.'
          );
          setIsAuthModalOpen(true);
        }}
        onSelectMatchedReport={(matched) => setSelectedReport(matched)}
      />

      <LegalInfoModal
        topic={legalInfoTopic}
        onClose={() => setLegalInfoTopic(null)}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => {
          setIsAuthModalOpen(false);
          setAuthModalNotice(null);
        }}
        onSuccess={(msg) => {
          setAuthModalNotice(null);
          showToast(msg);
        }}
        sessionNotice={authModalNotice}
      />

      {/* Ephemeral Toast Notification */}
      {toastMessage && (
        <aside
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 max-w-md bg-gray-900 text-white text-xs sm:text-sm px-4 py-3 rounded-2xl shadow-xl flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom duration-200"
        >
          <span>{toastMessage}</span>
          <button
            type="button"
            aria-label="Cerrar notificación"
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
