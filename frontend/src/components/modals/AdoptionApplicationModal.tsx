import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Heart,
  Home,
  Loader2,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { AdoptionApplication, AdoptionPet } from '../../types/adoption';
import {
  ADOPTION_APPLICATION_LIMITS,
  AdoptionApiError,
  applyForAdoption,
} from '../../services/adoptionsService';

interface AdoptionApplicationModalProps {
  pet: AdoptionPet | null;
  isOpen: boolean;
  onClose: () => void;
  onRequireAuth: () => void;
  onApplicationSubmitted?: (application: AdoptionApplication, pet: AdoptionPet) => void;
  onGoToMyApplications?: () => void;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const HOUSING_PRESETS = [
  'Casa propia con patio',
  'Casa rentada (permite mascotas)',
  'Departamento propio',
  'Departamento rentado (permite mascotas)',
];

export const AdoptionApplicationModal = ({
  pet,
  isOpen,
  onClose,
  onRequireAuth,
  onApplicationSubmitted,
  onGoToMyApplications,
}: AdoptionApplicationModalProps) => {
  const { hasRealSession, loading: authLoading } = useAuth();
  const modalScrollRef = useRef<HTMLDivElement>(null);

  const [housingType, setHousingType] = useState('');
  const [hasYard, setHasYard] = useState<boolean>(false);
  const [householdConditions, setHouseholdConditions] = useState('');
  const [petExperience, setPetExperience] = useState('');
  const [commitmentStatement, setCommitmentStatement] = useState('');
  const [acceptedCommitment, setAcceptedCommitment] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | undefined>(undefined);
  const [submittedApplication, setSubmittedApplication] =
    useState<AdoptionApplication | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setHousingType('');
    setHasYard(Boolean(pet?.yardRequired));
    setHouseholdConditions('');
    setPetExperience('');
    setCommitmentStatement('');
    setAcceptedCommitment(false);
    setIsSubmitting(false);
    setErrorMessage(null);
    setErrorStatus(undefined);
    setSubmittedApplication(null);
  }, [isOpen, pet?.id, pet?.yardRequired]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen || !pet) return null;

  const isRealPetId = UUID_REGEX.test(pet.id);
  const isAvailable = pet.status === 'DISPONIBLE';
  const canSubmitForPet = isRealPetId && isAvailable;

  const housingLen = housingType.trim().length;
  const conditionsLen = householdConditions.trim().length;
  const experienceLen = petExperience.trim().length;
  const commitmentLen = commitmentStatement.trim().length;

  const validateClientForm = (): string | null => {
    if (
      housingLen < ADOPTION_APPLICATION_LIMITS.housingTypeMin ||
      housingLen > ADOPTION_APPLICATION_LIMITS.housingTypeMax
    ) {
      return `El tipo de vivienda debe tener entre ${ADOPTION_APPLICATION_LIMITS.housingTypeMin} y ${ADOPTION_APPLICATION_LIMITS.housingTypeMax} caracteres.`;
    }
    if (
      conditionsLen < ADOPTION_APPLICATION_LIMITS.householdConditionsMin ||
      conditionsLen > ADOPTION_APPLICATION_LIMITS.householdConditionsMax
    ) {
      return `Describe las condiciones del hogar con al menos ${ADOPTION_APPLICATION_LIMITS.householdConditionsMin} caracteres (máximo ${ADOPTION_APPLICATION_LIMITS.householdConditionsMax}).`;
    }
    if (
      experienceLen < ADOPTION_APPLICATION_LIMITS.petExperienceMin ||
      experienceLen > ADOPTION_APPLICATION_LIMITS.petExperienceMax
    ) {
      return `Describe tu experiencia y antecedentes de tenencia responsable con al menos ${ADOPTION_APPLICATION_LIMITS.petExperienceMin} caracteres (máximo ${ADOPTION_APPLICATION_LIMITS.petExperienceMax}).`;
    }
    if (
      commitmentLen < ADOPTION_APPLICATION_LIMITS.commitmentStatementMin ||
      commitmentLen > ADOPTION_APPLICATION_LIMITS.commitmentStatementMax
    ) {
      return `Redacta tu declaración de compromiso responsable con al menos ${ADOPTION_APPLICATION_LIMITS.commitmentStatementMin} caracteres (máximo ${ADOPTION_APPLICATION_LIMITS.commitmentStatementMax}).`;
    }
    if (!acceptedCommitment) {
      return 'Debes confirmar expresamente tu compromiso de tenencia responsable antes de enviar la solicitud.';
    }
    return null;
  };

  const scrollToAlert = () => {
    modalScrollRef.current?.scrollTo?.({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorMessage(null);
    setErrorStatus(undefined);

    if (!hasRealSession) {
      onClose();
      onRequireAuth();
      return;
    }

    if (!canSubmitForPet) {
      setErrorMessage(
        !isRealPetId
          ? 'Esta ficha corresponde a una vista demostrativa sin registro activo en el servidor.'
          : `Esta mascota no acepta nuevas solicitudes en este momento (estado actual: ${pet.status}).`
      );
      scrollToAlert();
      return;
    }

    const validationError = validateClientForm();
    if (validationError) {
      setErrorMessage(validationError);
      setErrorStatus(400);
      scrollToAlert();
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await applyForAdoption(pet.id, {
        housingType: housingType.trim(),
        hasYard,
        householdConditions: householdConditions.trim(),
        petExperience: petExperience.trim(),
        commitmentStatement: commitmentStatement.trim(),
      });
      setSubmittedApplication(created);
      onApplicationSubmitted?.(created, pet);
    } catch (err) {
      if (err instanceof AdoptionApiError) {
        setErrorMessage(err.message);
        setErrorStatus(err.status);
      } else {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'No se pudo enviar tu solicitud de adopción.'
        );
      }
      scrollToAlert();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex p-3 sm:p-6 overflow-y-auto overscroll-contain animate-in fade-in"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        ref={modalScrollRef}
        className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl relative m-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="adoption-application-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onClose}
          className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center transition-colors disabled:opacity-40"
          aria-label="Cerrar solicitud de adopción"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Encabezado */}
        <div className="px-6 sm:px-7 pt-6 pb-4 border-b border-gray-100 bg-petlink-green-50/40">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-petlink-green-100 text-petlink-green-800 border border-petlink-green-200 mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Solicitud Privada de Adopción Responsable</span>
          </div>
          <h2
            id="adoption-application-modal-title"
            className="text-xl sm:text-2xl font-extrabold text-gray-900 pr-10"
          >
            Solicitar adopción de {pet.name}
          </h2>
          <p className="text-xs sm:text-sm text-gray-600 mt-1">
            Refugio responsable: <strong>{pet.shelter?.name || pet.shelterName}</strong> · Tus datos se comparten de forma privada únicamente con el Responsable Principal del refugio.
          </p>
        </div>

        <div className="p-6 sm:p-7">
          {authLoading ? (
            <div className="py-12 text-center text-sm text-gray-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-petlink-green-600" />
              <span>Verificando sesión...</span>
            </div>
          ) : !hasRealSession ? (
            <div className="py-6 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center mx-auto">
                <Lock className="w-7 h-7" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <h3 className="text-lg font-bold text-gray-900">
                  Inicia sesión para solicitar la adopción
                </h3>
                <p className="text-sm text-gray-600">
                  Para proteger a las mascotas y dar seguimiento a tu solicitud privada, necesitas una cuenta autenticada en PETLINK.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequireAuth();
                  }}
                  className="px-5 py-2.5 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold shadow-sm"
                >
                  Iniciar sesión o registrarme
                </button>
              </div>
            </div>
          ) : submittedApplication ? (
            <div className="py-4 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 border-2 border-emerald-200 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-xl font-extrabold text-gray-900">
                  ¡Solicitud enviada correctamente!
                </h3>
                <p className="text-sm text-gray-600 max-w-md mx-auto">
                  Tu solicitud para adoptar a <strong>{pet.name}</strong> fue registrada en estado{' '}
                  <span className="font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full text-xs">
                    {submittedApplication.status}
                  </span>
                  . El refugio <strong>{pet.shelter?.name || pet.shelterName}</strong> revisará tus respuestas.
                </p>
                <p className="text-[11px] text-gray-500">
                  Folio de solicitud: <code className="font-mono">{submittedApplication.id}</code>
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Seguir explorando
                </button>
                {onGoToMyApplications && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onGoToMyApplications();
                    }}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold shadow-sm"
                  >
                    <ClipboardList className="w-4 h-4" />
                    <span>Ver mis solicitudes</span>
                  </button>
                )}
              </div>
            </div>
          ) : !canSubmitForPet ? (
            <div className="py-4 space-y-4">
              <div
                className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-sm text-amber-900 flex items-start gap-3"
                role="alert"
              >
                <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold">
                    No es posible registrar una solicitud para {pet.name}
                  </p>
                  <p className="text-xs leading-relaxed">
                    {!isRealPetId
                      ? 'Esta mascota pertenece al catálogo demostrativo local y no está registrada en PostgreSQL. Conecta con el backend para enviar solicitudes reales.'
                      : `Solo se aceptan nuevas solicitudes para mascotas en estado DISPONIBLE. Estado actual: ${pet.status}.`}
                  </p>
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Entendido
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              {pet.yardRequired && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                  <Home className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>
                    El refugio indicó que <strong>{pet.name}</strong> requiere patio o espacio exterior seguro. Describe claramente tu vivienda.
                  </span>
                </div>
              )}

              {errorMessage && (
                <div
                  className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-2"
                  role="alert"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                  {errorStatus === 409 && onGoToMyApplications && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onGoToMyApplications();
                      }}
                      className="text-xs font-bold text-rose-900 underline hover:text-rose-700"
                    >
                      Ir a «Mis solicitudes de adopción»
                    </button>
                  )}
                </div>
              )}

              {/* 1. Tipo de vivienda */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="adoption-housing-type"
                    className="text-xs font-bold text-gray-800"
                  >
                    Tipo de vivienda *
                  </label>
                  <span className="text-[11px] text-gray-500">
                    {housingLen}/{ADOPTION_APPLICATION_LIMITS.housingTypeMax} (mín.{' '}
                    {ADOPTION_APPLICATION_LIMITS.housingTypeMin})
                  </span>
                </div>
                <input
                  id="adoption-housing-type"
                  type="text"
                  required
                  minLength={ADOPTION_APPLICATION_LIMITS.housingTypeMin}
                  maxLength={ADOPTION_APPLICATION_LIMITS.housingTypeMax}
                  value={housingType}
                  onChange={(e) => setHousingType(e.target.value)}
                  placeholder="Ej. Casa propia con barda perimetral, Departamento pet-friendly..."
                  className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-gray-50 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
                />
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {HOUSING_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setHousingType(preset)}
                      className="text-[11px] px-2.5 py-1 rounded-full bg-gray-100 hover:bg-petlink-green-50 hover:text-petlink-green-800 text-gray-600 font-medium transition-colors"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. ¿Cuenta con patio? */}
              <div className="space-y-1.5">
                <span className="block text-xs font-bold text-gray-800">
                  ¿Tu vivienda cuenta con patio o espacio exterior cercado? *
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    aria-pressed={hasYard}
                    onClick={() => setHasYard(true)}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-all ${
                      hasYard
                        ? 'bg-petlink-green-600 text-white border-petlink-green-600 shadow-sm'
                        : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    Sí, cuento con patio
                  </button>
                  <button
                    type="button"
                    aria-pressed={!hasYard}
                    onClick={() => setHasYard(false)}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-all ${
                      !hasYard
                        ? 'bg-petlink-green-600 text-white border-petlink-green-600 shadow-sm'
                        : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    No cuento con patio
                  </button>
                </div>
              </div>

              {/* 3. Condiciones del hogar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="adoption-household-conditions"
                    className="text-xs font-bold text-gray-800"
                  >
                    Condiciones del hogar y convivencia *
                  </label>
                  <span
                    className={`text-[11px] font-medium ${
                      conditionsLen > 0 &&
                      conditionsLen < ADOPTION_APPLICATION_LIMITS.householdConditionsMin
                        ? 'text-amber-700'
                        : 'text-gray-500'
                    }`}
                  >
                    {conditionsLen}/{ADOPTION_APPLICATION_LIMITS.householdConditionsMax} (mín.{' '}
                    {ADOPTION_APPLICATION_LIMITS.householdConditionsMin})
                  </span>
                </div>
                <textarea
                  id="adoption-household-conditions"
                  required
                  rows={3}
                  minLength={ADOPTION_APPLICATION_LIMITS.householdConditionsMin}
                  maxLength={ADOPTION_APPLICATION_LIMITS.householdConditionsMax}
                  value={householdConditions}
                  onChange={(e) => setHouseholdConditions(e.target.value)}
                  placeholder="Describe quiénes viven en casa, si hay niños u otras mascotas, tiempo diario disponible y seguridad de accesos/ventanas."
                  className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-gray-50 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none resize-y"
                />
              </div>

              {/* 4. Experiencia previa */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="adoption-pet-experience"
                    className="text-xs font-bold text-gray-800"
                  >
                    Experiencia previa con mascotas *
                  </label>
                  <span
                    className={`text-[11px] font-medium ${
                      experienceLen > 0 &&
                      experienceLen < ADOPTION_APPLICATION_LIMITS.petExperienceMin
                        ? 'text-amber-700'
                        : 'text-gray-500'
                    }`}
                  >
                    {experienceLen}/{ADOPTION_APPLICATION_LIMITS.petExperienceMax} (mín.{' '}
                    {ADOPTION_APPLICATION_LIMITS.petExperienceMin})
                  </span>
                </div>
                <textarea
                  id="adoption-pet-experience"
                  required
                  rows={3}
                  minLength={ADOPTION_APPLICATION_LIMITS.petExperienceMin}
                  maxLength={ADOPTION_APPLICATION_LIMITS.petExperienceMax}
                  value={petExperience}
                  onChange={(e) => setPetExperience(e.target.value)}
                  placeholder="Cuéntanos sobre mascotas que hayas cuidado antes, atención veterinaria, paseos y cómo planeas integrar a la nueva mascota."
                  className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-gray-50 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none resize-y"
                />
              </div>

              {/* 5. Declaración de compromiso responsable */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="adoption-commitment-statement"
                    className="text-xs font-bold text-gray-800"
                  >
                    Declaración de compromiso de tenencia responsable *
                  </label>
                  <span
                    className={`text-[11px] font-medium ${
                      commitmentLen > 0 &&
                      commitmentLen < ADOPTION_APPLICATION_LIMITS.commitmentStatementMin
                        ? 'text-amber-700'
                        : 'text-gray-500'
                    }`}
                  >
                    {commitmentLen}/{ADOPTION_APPLICATION_LIMITS.commitmentStatementMax} (mín.{' '}
                    {ADOPTION_APPLICATION_LIMITS.commitmentStatementMin})
                  </span>
                </div>
                <textarea
                  id="adoption-commitment-statement"
                  required
                  rows={3}
                  minLength={ADOPTION_APPLICATION_LIMITS.commitmentStatementMin}
                  maxLength={ADOPTION_APPLICATION_LIMITS.commitmentStatementMax}
                  value={commitmentStatement}
                  onChange={(e) => setCommitmentStatement(e.target.value)}
                  placeholder="Expresa tu compromiso con la alimentación, vacunación, esterilización, cuidado veterinario de por vida y seguimiento postadopción con el refugio."
                  className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-gray-50 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none resize-y"
                />
              </div>

              {/* Checkbox explícito de compromiso */}
              <label className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptedCommitment}
                  onChange={(e) => setAcceptedCommitment(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-emerald-400 text-petlink-green-600 focus:ring-petlink-green-500"
                />
                <span className="text-xs text-emerald-950 leading-relaxed">
                  Acepto el <strong>compromiso de tenencia responsable</strong>: proporcionar alimento, resguardo digno, atención veterinaria oportuna, no abandonar ni transferir a la mascota sin aviso al refugio y colaborar con el seguimiento postadopción.
                </span>
              </label>

              {/* Acciones fijas en la parte inferior */}
              <div className="sticky bottom-0 z-10 -mx-6 sm:-mx-7 px-6 sm:px-7 py-4 mt-4 flex flex-col-reverse sm:flex-row items-center justify-end gap-3 border-t border-gray-100 bg-white/95 backdrop-blur-sm">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={onClose}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white font-bold text-xs shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Enviando solicitud...</span>
                    </>
                  ) : (
                    <>
                      <Heart className="w-4 h-4 fill-white text-white" />
                      <span>Enviar solicitud de adopción</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
