import { useState, useEffect, useCallback } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Home,
  ShieldCheck,
  Plus,
  Users,
  PawPrint,
  Clock,
  CheckCircle2,
  XCircle,
  Building,
  MapPin,
  Phone,
  Mail,
  Globe,
  ClipboardList,
  Heart,
  Loader2,
  X,
} from 'lucide-react';
import { Shelter, ShelterAffiliation } from '../../types/shelter';
import { AdoptionPet, ShelterAdoptionApplication } from '../../types/adoption';
import type { ShelterDonation } from '../../types/donation';
import {
  fetchMyShelters,
  fetchShelterAffiliations,
  reviewShelterAffiliation,
  fetchShelterAdoptionPets,
} from '../../services/sheltersService';
import { fetchShelterApplications } from '../../services/adoptionsService';
import { fetchShelterDonations } from '../../services/donationsService';
import { PublishAdoptionModal } from './PublishAdoptionModal';
import { RegisterShelterModal } from './RegisterShelterModal';
import { ShelterAdoptionApplicationsTab } from './ShelterAdoptionApplicationsTab';
import { ShelterDonationsTab } from './ShelterDonationsTab';
import { useAuth } from '../../context/AuthContext';

interface ShelterDashboardProps {
  onBackToHome: () => void;
  onOpenAdoptionDetail?: (pet: AdoptionPet) => void;
  onPetPublishedExternal?: (pet: AdoptionPet) => void;
}

export const ShelterDashboard = ({
  onBackToHome,
  onOpenAdoptionDetail,
  onPetPublishedExternal,
}: ShelterDashboardProps) => {
  const [shelters, setShelters] = useState<Shelter[]>([]);
  const [activeShelter, setActiveShelter] = useState<Shelter | null>(null);
  const [affiliations, setAffiliations] = useState<ShelterAffiliation[]>([]);
  const [pets, setPets] = useState<AdoptionPet[]>([]);
  const [applications, setApplications] = useState<ShelterAdoptionApplication[]>([]);
  const [isLoadingApplications, setIsLoadingApplications] = useState(false);
  const [applicationsError, setApplicationsError] = useState<string | null>(null);
  const [donations, setDonations] = useState<ShelterDonation[]>([]);
  const [isLoadingDonations, setIsLoadingDonations] = useState(false);
  const [donationsError, setDonationsError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<
    'inventory' | 'applications' | 'donations' | 'affiliations' | 'profile'
  >('inventory');

  // Modales
  const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);

  // Modal controlado para rechazar o revocar afiliación (reemplaza window.prompt)
  const [pendingAffiliationDecision, setPendingAffiliationDecision] = useState<{
    affiliationId: string;
    rescuerName: string;
    action: 'RECHAZADA' | 'REVOCADA';
  } | null>(null);
  const [affiliationReason, setAffiliationReason] = useState('');
  const [affiliationModalError, setAffiliationModalError] = useState<string | null>(null);
  const [isSubmittingAffiliation, setIsSubmittingAffiliation] = useState(false);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const { hasRealSession, loading: authLoading } = useAuth();

  // Cargar refugios propios desde PostgreSQL (sin refugio predeterminado)
  useEffect(() => {
    if (authLoading) return;
    if (!hasRealSession) {
      setIsLoading(false);
      return;
    }
    const load = async () => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const myShelters = await fetchMyShelters();
        setShelters(myShelters);
        setActiveShelter(myShelters[0] ?? null);
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : 'No se pudieron consultar tus refugios.');
      } finally {
        setIsLoading(false);
      }
    };
    void load();
  }, [hasRealSession, authLoading]);

  // Cargar afiliaciones, inventario, solicitudes y donaciones del refugio activo
  const loadShelterData = useCallback(async () => {
    if (!activeShelter) return;
    setDataError(null);
    setApplicationsError(null);
    setDonationsError(null);
    setIsLoadingApplications(true);
    setIsLoadingDonations(true);

    const [affils, shelterPets, shelterApps, shelterDonations] =
      await Promise.allSettled([
        fetchShelterAffiliations(activeShelter.id),
        fetchShelterAdoptionPets(activeShelter.id),
        fetchShelterApplications(activeShelter.id),
        fetchShelterDonations(activeShelter.id),
      ]);

    setAffiliations(affils.status === 'fulfilled' ? affils.value : []);
    setPets(shelterPets.status === 'fulfilled' ? shelterPets.value : []);
    if (shelterApps.status === 'fulfilled') {
      setApplications(shelterApps.value);
    } else {
      setApplications([]);
      setApplicationsError(
        shelterApps.reason instanceof Error
          ? shelterApps.reason.message
          : String(shelterApps.reason)
      );
    }
    setIsLoadingApplications(false);

    if (shelterDonations.status === 'fulfilled') {
      setDonations(shelterDonations.value);
    } else {
      setDonations([]);
      setDonationsError(
        shelterDonations.reason instanceof Error
          ? shelterDonations.reason.message
          : String(shelterDonations.reason)
      );
    }
    setIsLoadingDonations(false);

    const failed = [affils, shelterPets].find((r) => r.status === 'rejected') as
      | PromiseRejectedResult
      | undefined;
    if (failed) {
      setDataError(
        failed.reason instanceof Error ? failed.reason.message : String(failed.reason)
      );
    }
  }, [activeShelter]);

  useEffect(() => {
    void loadShelterData();
  }, [loadShelterData]);

  const canPublish = activeShelter?.status === 'APROBADO';
  const openPublish = () => {
    if (!canPublish) {
      setStatusMessage('Solo los refugios APROBADOS por la Administración Central pueden publicar mascotas.');
      setTimeout(() => setStatusMessage(null), 5000);
      return;
    }
    setIsPublishModalOpen(true);
  };
  const lastVerification = activeShelter?.verifications?.[0];

  useEffect(() => {
    if (!pendingAffiliationDecision) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmittingAffiliation) {
        setPendingAffiliationDecision(null);
        setAffiliationReason('');
        setAffiliationModalError(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pendingAffiliationDecision, isSubmittingAffiliation]);

  const AFFILIATION_REASON_MIN = 10;
  const AFFILIATION_REASON_MAX = 1000;

  const openAffiliationDecisionModal = (
    affiliationId: string,
    rescuerName: string,
    action: 'RECHAZADA' | 'REVOCADA'
  ) => {
    setAffiliationModalError(null);
    setAffiliationReason('');
    setPendingAffiliationDecision({ affiliationId, rescuerName, action });
  };

  const handleApproveAffiliation = async (affiliationId: string) => {
    if (!activeShelter || isSubmittingAffiliation) return;
    setIsSubmittingAffiliation(true);
    try {
      const updated = await reviewShelterAffiliation(
        activeShelter.id,
        affiliationId,
        'APROBADA'
      );

      setAffiliations((prev) =>
        prev.map((a) => (a.id === affiliationId ? { ...a, status: updated.status } : a))
      );

      setStatusMessage('Rescatista afiliado exitosamente al refugio.');
      setTimeout(() => setStatusMessage(null), 4000);
    } catch (err: unknown) {
      setStatusMessage(err instanceof Error ? err.message : 'No se pudo actualizar la afiliación.');
      setTimeout(() => setStatusMessage(null), 6000);
    } finally {
      setIsSubmittingAffiliation(false);
    }
  };

  const handleConfirmAffiliationDecision = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeShelter || !pendingAffiliationDecision || isSubmittingAffiliation) return;

    const trimmedReason = affiliationReason.trim();
    if (trimmedReason.length < AFFILIATION_REASON_MIN) {
      setAffiliationModalError(
        `El motivo es obligatorio y debe tener al menos ${AFFILIATION_REASON_MIN} caracteres descriptivos.`
      );
      return;
    }
    if (trimmedReason.length > AFFILIATION_REASON_MAX) {
      setAffiliationModalError(
        `El motivo no debe exceder ${AFFILIATION_REASON_MAX} caracteres.`
      );
      return;
    }

    setIsSubmittingAffiliation(true);
    setAffiliationModalError(null);
    try {
      const updated = await reviewShelterAffiliation(
        activeShelter.id,
        pendingAffiliationDecision.affiliationId,
        pendingAffiliationDecision.action,
        trimmedReason
      );

      setAffiliations((prev) =>
        prev.map((a) =>
          a.id === pendingAffiliationDecision.affiliationId
            ? { ...a, status: updated.status }
            : a
        )
      );

      const actionDone = pendingAffiliationDecision.action;
      setPendingAffiliationDecision(null);
      setAffiliationReason('');
      setStatusMessage(
        actionDone === 'RECHAZADA'
          ? 'Solicitud de afiliación rechazada.'
          : 'Afiliación revocada.'
      );
      setTimeout(() => setStatusMessage(null), 4000);
    } catch (err: unknown) {
      setAffiliationModalError(
        err instanceof Error ? err.message : 'No se pudo actualizar la afiliación.'
      );
    } finally {
      setIsSubmittingAffiliation(false);
    }
  };

  const handlePetPublished = (newPet: AdoptionPet) => {
    setPets((prev) => [newPet, ...prev]);
    if (onPetPublishedExternal) {
      onPetPublishedExternal(newPet);
    }
    setStatusMessage(`¡"${newPet.name}" publicada exitosamente en el catálogo de adopciones!`);
    setTimeout(() => setStatusMessage(null), 5000);
  };

  const handleShelterRegistered = (newShelter: Shelter) => {
    setShelters((prev) => [newShelter, ...prev]);
    setActiveShelter(newShelter);
    setStatusMessage(`Solicitud de registro enviada para "${newShelter.name}".`);
    setTimeout(() => setStatusMessage(null), 5000);
  };

  return (
    <div className="min-h-screen bg-gray-50/50 py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Navigation & Actions */}
        <div className="space-y-4">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-gray-600 hover:text-petlink-green-700 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver a la página principal</span>
          </button>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-petlink-green-50 text-petlink-green-700 border border-petlink-green-200 mb-2">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Gestión de Refugio Autorizado (RF-02, RF-04, RB-02)</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">
                Panel del Responsable de Refugio
              </h1>
              <p className="text-sm sm:text-base text-gray-600 mt-1 max-w-2xl">
                Administra el inventario de adopciones con antecedentes médicos, aprueba solicitudes de rescatistas y gestiona el perfil público.
              </p>
            </div>

            {/* Acciones principales (solo con sesión; publicar solo si hay refugio) */}
            {hasRealSession && (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setIsRegisterModalOpen(true)}
                className="px-4 py-2.5 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 font-semibold text-xs transition-colors shadow-xs"
              >
                {shelters.length > 0 ? 'Registrar otro refugio' : 'Registrar mi refugio'}
              </button>

              {activeShelter && (
              <button
                type="button"
                onClick={openPublish}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white font-bold text-xs transition-colors shadow-sm"
              >
                <Plus className="w-4 h-4" />
                <span>Publicar mascota en adopción</span>
              </button>
              )}
            </div>
            )}
          </div>
        </div>

        {/* Notificación de estado */}
        {statusMessage && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-800 flex items-center justify-between shadow-xs animate-in fade-in">
            <span className="font-medium">{statusMessage}</span>
            <button onClick={() => setStatusMessage(null)} className="text-emerald-600 font-bold ml-2">✕</button>
          </div>
        )}

        {!authLoading && !hasRealSession && (
          <div className="bg-white rounded-3xl border border-gray-200 p-8 text-center text-sm text-gray-700">
            Inicia sesión para registrar tu refugio o administrar el que ya tienes.
          </div>
        )}
        {isLoading && hasRealSession && (
          <div className="bg-white rounded-3xl border border-gray-200 p-8 text-center text-sm text-gray-500">
            Cargando tus refugios…
          </div>
        )}
        {loadError && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-800" role="alert">
            {loadError}
          </div>
        )}
        {!isLoading && hasRealSession && !loadError && shelters.length === 0 && (
          <div className="bg-white rounded-3xl border border-gray-200 p-8 sm:p-10 text-center space-y-3">
            <Building className="w-10 h-10 text-petlink-green-600 mx-auto" />
            <h2 className="text-xl font-bold text-gray-900">¿Representas a un refugio?</h2>
            <p className="text-sm text-gray-600 max-w-xl mx-auto">
              Envía la solicitud con los datos del refugio y sus evidencias. La Administración Central la
              revisa; cuando quede <strong>APROBADO</strong> aparecerá en la plataforma y podrás publicar
              mascotas en adopción y gestionar a tus rescatistas.
            </p>
            <button
              type="button"
              onClick={() => setIsRegisterModalOpen(true)}
              className="px-5 py-2.5 bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-sm font-bold rounded-xl"
            >
              Soy un refugio: iniciar solicitud
            </button>
          </div>
        )}
        {dataError && (
          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900" role="alert">
            {dataError}
          </div>
        )}

        {/* Estado de verificación del refugio */}
        {activeShelter && activeShelter.status !== 'APROBADO' && (
          <div
            className={`p-4 rounded-2xl border text-sm ${
              activeShelter.status === 'PENDIENTE'
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            {activeShelter.status === 'PENDIENTE' && (
              <span>
                <strong>Solicitud en revisión.</strong> La Administración Central está verificando tus datos y
                evidencias. El refugio no es visible públicamente ni puede publicar mascotas hasta ser aprobado.
              </span>
            )}
            {activeShelter.status === 'RECHAZADO' && (
              <span>
                <strong>Solicitud rechazada.</strong> {lastVerification?.reason ?? ''}
              </span>
            )}
            {activeShelter.status === 'SUSPENDIDO' && (
              <span>
                <strong>Refugio suspendido.</strong> {lastVerification?.reason ?? ''}
              </span>
            )}
          </div>
        )}

        {/* Shelter Summary Header Card */}
        {activeShelter && (
          <div className="bg-white rounded-3xl border border-gray-200/90 p-6 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-petlink-green-50 text-petlink-green-700 flex items-center justify-center border border-petlink-green-200 shrink-0 shadow-xs">
                <Home className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-2xl font-bold text-gray-900">{activeShelter.name}</h2>
                  <span
                    className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                      activeShelter.status === 'APROBADO'
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        : activeShelter.status === 'PENDIENTE'
                        ? 'bg-amber-100 text-amber-800 border border-amber-200'
                        : 'bg-rose-100 text-rose-800 border border-rose-200'
                    }`}
                  >
                    {activeShelter.status === 'APROBADO' ? 'Refugio Verificado' : activeShelter.status}
                  </span>
                </div>
                <p className="text-xs text-gray-500 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-gray-400" />
                  <span>{activeShelter.address}, {activeShelter.city}, {activeShelter.state}</span>
                </p>
              </div>
            </div>

            {/* Selector de refugio si tiene más de uno */}
            {shelters.length > 1 && (
              <div className="self-end md:self-auto">
                <select
                  value={activeShelter.id}
                  onChange={(e) => {
                    const sel = shelters.find((s) => s.id === e.target.value);
                    if (sel) setActiveShelter(sel);
                  }}
                  className="text-xs px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-medium focus:outline-none"
                >
                  {shelters.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.status})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {activeShelter && (
          <>
        {/* Navigation Tabs */}
        <div className="border-b border-gray-200 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab('inventory')}
            className={`pb-3 transition-colors flex items-center gap-2 ${
              activeTab === 'inventory'
                ? 'text-petlink-green-700 border-b-2 border-petlink-green-600'
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            <PawPrint className="w-4 h-4" />
            <span>Mascotas en Adopción ({pets.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('applications')}
            className={`pb-3 transition-colors flex items-center gap-2 ${
              activeTab === 'applications'
                ? 'text-petlink-green-700 border-b-2 border-petlink-green-600'
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            <span>Solicitudes de Adopción ({applications.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('donations')}
            className={`pb-3 transition-colors flex items-center gap-2 ${
              activeTab === 'donations'
                ? 'text-petlink-green-700 border-b-2 border-petlink-green-600'
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            <Heart className="w-4 h-4" />
            <span>Donaciones ({donations.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('affiliations')}
            className={`pb-3 transition-colors flex items-center gap-2 ${
              activeTab === 'affiliations'
                ? 'text-petlink-green-700 border-b-2 border-petlink-green-600'
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Bandeja de Rescatistas ({affiliations.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`pb-3 transition-colors flex items-center gap-2 ${
              activeTab === 'profile'
                ? 'text-petlink-green-700 border-b-2 border-petlink-green-600'
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            <Building className="w-4 h-4" />
            <span>Perfil Público del Refugio</span>
          </button>
        </div>

        {/* Tab 1: Inventario de Mascotas en Adopción (RF-04) */}
        {activeTab === 'inventory' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-gray-900">
                  Inventario de Mascotas Publicadas
                </h3>
                <p className="text-xs text-gray-500">
                  Mascotas resguardadas con antecedentes médicos certificados para adopción pública (RF-04, RF-06).
                </p>
              </div>

              <button
                type="button"
                onClick={openPublish}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-petlink-green-600 hover:bg-petlink-green-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Agregar mascota</span>
              </button>
            </div>

            {pets.length === 0 ? (
              <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center space-y-3">
                <PawPrint className="w-10 h-10 text-gray-300 mx-auto" />
                <h4 className="font-bold text-gray-800 text-base">No hay mascotas publicadas todavía</h4>
                <p className="text-xs text-gray-500 max-w-sm mx-auto">
                  Comienza publicando los perfiles de animales rescatados listos para integrarse a una familia responsable.
                </p>
                <button
                  type="button"
                  onClick={openPublish}
                  className="px-5 py-2.5 bg-petlink-green-600 text-white text-xs font-bold rounded-xl shadow-xs"
                >
                  Publicar primera mascota
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {pets.map((pet) => (
                  <div
                    key={pet.id}
                    className="bg-white rounded-3xl border border-gray-200/90 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative aspect-[16/10] w-full bg-gray-100 overflow-hidden">
                        <img
                          src={pet.imageUrl || pet.photoPaths?.[0]}
                          alt={pet.name}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute top-3 left-3 text-[10px] font-extrabold px-2.5 py-0.5 rounded uppercase tracking-wider bg-emerald-600 text-white shadow-xs">
                          {pet.status}
                        </span>
                      </div>

                      <div className="p-5 space-y-2">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xl font-bold text-gray-900">{pet.name}</h4>
                          <span className="text-xs text-gray-500 font-medium">
                            {pet.sex} · {pet.ageDisplay || pet.age}
                          </span>
                        </div>

                        <p className="text-xs text-gray-500 font-medium">{pet.species} · {pet.breed}</p>

                        <p className="text-xs text-gray-600 line-clamp-2 leading-relaxed">
                          {pet.description}
                        </p>

                        {/* Medical Summary */}
                        <div className="flex flex-wrap gap-1.5 pt-2">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-100">
                            {pet.medicalRecord?.vaccinated ? '✓ Vacunado' : 'Vacunas pend.'}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-100">
                            {pet.medicalRecord?.sterilized ? '✓ Esterilizado' : 'Esterilización pend.'}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                            Energía {pet.energyLevel.toLowerCase()}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="p-5 pt-0">
                      <button
                        type="button"
                        onClick={() => onOpenAdoptionDetail && onOpenAdoptionDetail(pet)}
                        className="w-full py-2 bg-gray-50 hover:bg-petlink-green-50 text-petlink-green-700 hover:text-petlink-green-800 text-xs font-bold rounded-xl border border-gray-200 transition-colors text-center"
                      >
                        Ver ficha médica completa
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 1b: Bandeja de Solicitudes de Adopción y Seguimiento (S4-09: RF-09, RF-11, RF-12, RB-05, RB-22) */}
        {activeTab === 'applications' && activeShelter && (
          <ShelterAdoptionApplicationsTab
            shelterName={activeShelter.name}
            shelterStatus={activeShelter.status}
            applications={applications}
            isLoading={isLoadingApplications}
            error={applicationsError}
            onReloadAll={loadShelterData}
          />
        )}

        {/* Tab 1c: Donaciones recibidas vía Mercado Pago (S4-11: RF-16, RF-17) */}
        {activeTab === 'donations' && activeShelter && (
          <ShelterDonationsTab
            shelterName={activeShelter.name}
            donations={donations}
            isLoading={isLoadingDonations}
            error={donationsError}
            onReload={loadShelterData}
          />
        )}

        {/* Tab 2: Bandeja de Rescatistas Afiliados (RF-28, RB-02, RB-04) */}
        {activeTab === 'affiliations' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-bold text-gray-900">
                Bandeja de Solicitudes de Afiliación (RF-28, RB-02)
              </h3>
              <p className="text-xs text-gray-500">
                Gestiona a rescatistas independientes verificados que desean afiliarse a tu refugio para coordinar rescates y seguimientos.
              </p>
            </div>

            {affiliations.length === 0 ? (
              <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center space-y-2">
                <Users className="w-10 h-10 text-gray-300 mx-auto" />
                <h4 className="font-bold text-gray-800 text-base">No hay solicitudes de afiliación</h4>
                <p className="text-xs text-gray-500 max-w-sm mx-auto">
                  Cuando un usuario con rol global RESCATISTA solicite afiliarse a tu refugio, aparecerá en esta bandeja para su dictaminación.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {affiliations.map((affil) => {
                  const isPending = affil.status === 'PENDIENTE';
                  const isApproved = affil.status === 'APROBADA';
                  const rescuerDisplayName =
                    `${affil.rescuer?.profile?.firstName ?? ''} ${affil.rescuer?.profile?.lastName ?? ''}`.trim() ||
                    affil.rescuer?.email ||
                    'Rescatista';

                  return (
                    <div
                      key={affil.id}
                      className="bg-white rounded-2xl border border-gray-200/90 p-5 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-base font-bold text-gray-900">
                            {affil.rescuer?.profile?.firstName} {affil.rescuer?.profile?.lastName}
                          </h4>
                          <span
                            className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                              affil.status === 'APROBADA'
                                ? 'bg-emerald-100 text-emerald-800'
                                : affil.status === 'PENDIENTE'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {affil.status}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
                          <span className="flex items-center gap-1">
                            <Mail className="w-3.5 h-3.5" />
                            <span>{affil.rescuer?.email}</span>
                          </span>
                          {affil.rescuer?.profile?.phone && (
                            <span className="flex items-center gap-1">
                              <Phone className="w-3.5 h-3.5" />
                              <span>{affil.rescuer.profile.phone}</span>
                            </span>
                          )}
                          <span className="flex items-center gap-1 text-gray-400">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Recibida el {new Date(affil.createdAt).toLocaleDateString()}</span>
                          </span>
                        </div>

                        {affil.message && (
                          <p className="text-xs text-gray-600 bg-gray-50 p-2.5 rounded-xl border border-gray-100 mt-2 max-w-xl">
                            "{affil.message}"
                          </p>
                        )}
                      </div>

                      {/* Botones de acción del Responsable Principal (RB-02, RB-04) */}
                      <div className="flex items-center gap-2 self-end md:self-auto shrink-0">
                        {isPending && (
                          <>
                            <button
                              type="button"
                              disabled={isSubmittingAffiliation}
                              onClick={() => void handleApproveAffiliation(affil.id)}
                              className="px-4 py-2 bg-petlink-green-600 hover:bg-petlink-green-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-1.5 disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Aprobar</span>
                            </button>
                            <button
                              type="button"
                              disabled={isSubmittingAffiliation}
                              onClick={() =>
                                openAffiliationDecisionModal(
                                  affil.id,
                                  rescuerDisplayName,
                                  'RECHAZADA'
                                )
                              }
                              className="px-4 py-2 bg-gray-100 hover:bg-rose-50 text-rose-700 font-semibold text-xs rounded-xl border border-gray-200 transition-colors flex items-center gap-1.5 disabled:opacity-50"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Rechazar</span>
                            </button>
                          </>
                        )}

                        {isApproved && (
                          <button
                            type="button"
                            disabled={isSubmittingAffiliation}
                            onClick={() =>
                              openAffiliationDecisionModal(
                                affil.id,
                                rescuerDisplayName,
                                'REVOCADA'
                              )
                            }
                            className="px-3.5 py-1.5 text-xs text-rose-600 hover:text-rose-700 font-semibold border border-rose-200 hover:bg-rose-50 rounded-xl transition-colors disabled:opacity-50"
                          >
                            Revocar afiliación
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Perfil Público del Refugio */}
        {activeTab === 'profile' && activeShelter && (
          <div className="bg-white rounded-3xl border border-gray-200/90 p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-5">
              <div>
                <h3 className="text-xl font-bold text-gray-900">
                  Perfil Público de {activeShelter.name}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Esta información es pública y visible para la comunidad universitaria y donantes.
                </p>
              </div>

              <div className="flex items-center gap-2">
                {activeShelter.status === 'APROBADO' ? (
                  <span className="text-xs font-bold px-3 py-1 bg-emerald-50 text-emerald-800 rounded-full border border-emerald-200 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Refugio Verificado (APROBADO)</span>
                  </span>
                ) : activeShelter.status === 'PENDIENTE' ? (
                  <span className="text-xs font-bold px-3 py-1 bg-amber-50 text-amber-800 rounded-full border border-amber-200 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-amber-600" />
                    <span>Verificación Pendiente (PENDIENTE)</span>
                  </span>
                ) : activeShelter.status === 'SUSPENDIDO' ? (
                  <span className="text-xs font-bold px-3 py-1 bg-rose-50 text-rose-800 rounded-full border border-rose-200 flex items-center gap-1.5">
                    <XCircle className="w-4 h-4 text-rose-600" />
                    <span>Refugio Suspendido (SUSPENDIDO)</span>
                  </span>
                ) : (
                  <span className="text-xs font-bold px-3 py-1 bg-rose-50 text-rose-800 rounded-full border border-rose-200 flex items-center gap-1.5">
                    <XCircle className="w-4 h-4 text-rose-600" />
                    <span>Solicitud Rechazada (RECHAZADO)</span>
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Misión y Labor</h4>
                  <p className="text-sm text-gray-700 mt-1 leading-relaxed">{activeShelter.description}</p>
                </div>

                <div>
                  <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Instalaciones y Ubicación</h4>
                  <p className="text-sm text-gray-700 mt-1 flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-petlink-green-600 shrink-0" />
                    <span>{activeShelter.address}, {activeShelter.city}, {activeShelter.state}</span>
                  </p>
                </div>
              </div>

              <div className="space-y-4 bg-gray-50 p-5 rounded-2xl border border-gray-100">
                <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wider">Canales de Contacto Oficial</h4>

                <div className="space-y-2.5 text-xs text-gray-700">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-petlink-green-600 shrink-0" />
                    <span>{activeShelter.contactEmail}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-petlink-green-600 shrink-0" />
                    <span>{activeShelter.contactPhone}</span>
                  </div>
                  {activeShelter.websiteUrl && (
                    <div className="flex items-center gap-2">
                      <Globe className="w-4 h-4 text-petlink-green-600 shrink-0" />
                      <a
                        href={activeShelter.websiteUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-petlink-green-700 font-semibold hover:underline"
                      >
                        {activeShelter.websiteUrl}
                      </a>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-gray-200/80 text-[11px] text-gray-500">
                  <p>
                    <strong>Gobernanza (RB-02):</strong> El Responsable Principal cuenta con facultades exclusivas para dar de alta fichas de adopción, aceptar rescatistas y coordinar adopciones responsables.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
          </>
        )}
      </div>

      {/* Modal de Publicar Adopción */}
      {activeShelter && (
        <PublishAdoptionModal
          shelterId={activeShelter.id}
          shelterName={activeShelter.name}
          isOpen={isPublishModalOpen}
          onClose={() => setIsPublishModalOpen(false)}
          onPetPublished={handlePetPublished}
        />
      )}

      {/* Modal de Registro de Nuevo Refugio */}
      <RegisterShelterModal
        isOpen={isRegisterModalOpen}
        onClose={() => setIsRegisterModalOpen(false)}
        onShelterRegistered={handleShelterRegistered}
      />

      {/* Modal controlado para rechazar o revocar afiliación (reemplaza window.prompt) */}
      {pendingAffiliationDecision && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex p-4 overflow-y-auto"
          onClick={() => {
            if (!isSubmittingAffiliation) {
              setPendingAffiliationDecision(null);
              setAffiliationReason('');
              setAffiliationModalError(null);
            }
          }}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl m-auto space-y-4 relative"
            role="dialog"
            aria-modal="true"
            aria-labelledby="affiliation-decision-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              disabled={isSubmittingAffiliation}
              onClick={() => {
                setPendingAffiliationDecision(null);
                setAffiliationReason('');
                setAffiliationModalError(null);
              }}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-700 disabled:opacity-40"
              aria-label="Cerrar modal de motivo"
            >
              <X className="w-4 h-4" />
            </button>

            <div>
              <h2
                id="affiliation-decision-modal-title"
                className="text-lg font-extrabold text-gray-900 pr-8"
              >
                {pendingAffiliationDecision.action === 'RECHAZADA'
                  ? `Rechazar solicitud de ${pendingAffiliationDecision.rescuerName}`
                  : `Revocar afiliación de ${pendingAffiliationDecision.rescuerName}`}
              </h2>
              <p className="text-xs text-gray-600 mt-1">
                Registra un motivo claro ({AFFILIATION_REASON_MIN} a {AFFILIATION_REASON_MAX} caracteres) para el historial de afiliación (RF-28).
              </p>
            </div>

            {affiliationModalError && (
              <div
                className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2"
                role="alert"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{affiliationModalError}</span>
              </div>
            )}

            <form
              onSubmit={handleConfirmAffiliationDecision}
              className="space-y-4"
              noValidate
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="affiliation-decision-reason"
                    className="text-xs font-bold text-gray-800"
                  >
                    Motivo *
                  </label>
                  <span
                    className={`text-[11px] font-medium ${
                      affiliationReason.trim().length < AFFILIATION_REASON_MIN
                        ? 'text-amber-700'
                        : 'text-gray-500'
                    }`}
                  >
                    {affiliationReason.trim().length}/{AFFILIATION_REASON_MAX} (mín.{' '}
                    {AFFILIATION_REASON_MIN})
                  </span>
                </div>
                <textarea
                  id="affiliation-decision-reason"
                  rows={3}
                  required
                  minLength={AFFILIATION_REASON_MIN}
                  maxLength={AFFILIATION_REASON_MAX}
                  disabled={isSubmittingAffiliation}
                  value={affiliationReason}
                  onChange={(e) => setAffiliationReason(e.target.value)}
                  placeholder="Describe claramente el motivo de esta resolución..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none resize-y"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  disabled={isSubmittingAffiliation}
                  onClick={() => {
                    setPendingAffiliationDecision(null);
                    setAffiliationReason('');
                    setAffiliationModalError(null);
                  }}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={
                    isSubmittingAffiliation ||
                    affiliationReason.trim().length < AFFILIATION_REASON_MIN
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs disabled:opacity-50"
                >
                  {isSubmittingAffiliation ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <span>
                      {pendingAffiliationDecision.action === 'RECHAZADA'
                        ? 'Confirmar rechazo'
                        : 'Confirmar revocación'}
                    </span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
