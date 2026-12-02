import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Eye,
  Home,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import type {
  AdoptionApplicationStatus,
  ReviewableApplicationStatus,
  ShelterAdoptionApplication,
} from '../../types/adoption';
import type { ShelterStatus } from '../../types/shelter';
import {
  ADOPTION_APPLICATION_LIMITS,
  ALLOWED_APPLICATION_TRANSITIONS,
  reviewAdoptionApplication,
} from '../../services/adoptionsService';
import { AdoptionFollowUpsModal } from '../adoptions/AdoptionFollowUpsModal';

interface ShelterAdoptionApplicationsTabProps {
  shelterName: string;
  shelterStatus: ShelterStatus;
  applications: ShelterAdoptionApplication[];
  isLoading: boolean;
  error: string | null;
  onReloadAll: () => Promise<void>;
}

type ShelterReviewDecision = Exclude<ReviewableApplicationStatus, 'CANCELADA'>;

const STATUS_BADGE: Record<
  AdoptionApplicationStatus,
  { label: string; className: string }
> = {
  PENDIENTE: {
    label: 'Pendiente',
    className: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  EN_REVISION: {
    label: 'En revisión',
    className: 'bg-sky-100 text-sky-800 border-sky-200',
  },
  APROBADA: {
    label: 'Aprobada',
    className: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  RECHAZADA: {
    label: 'Rechazada',
    className: 'bg-rose-100 text-rose-800 border-rose-200',
  },
  CANCELADA: {
    label: 'Cancelada',
    className: 'bg-gray-100 text-gray-700 border-gray-200',
  },
};

const DECISION_META: Record<
  ShelterReviewDecision,
  { label: string; confirmLabel: string; buttonClass: string }
> = {
  EN_REVISION: {
    label: 'Pasar a revisión',
    confirmLabel: 'Confirmar paso a EN_REVISION',
    buttonClass: 'bg-sky-600 hover:bg-sky-700 text-white',
  },
  APROBADA: {
    label: 'Aprobar adopción',
    confirmLabel: 'Confirmar aprobación definitiva',
    buttonClass: 'bg-petlink-green-600 hover:bg-petlink-green-700 text-white',
  },
  RECHAZADA: {
    label: 'Rechazar solicitud',
    confirmLabel: 'Confirmar rechazo',
    buttonClass: 'bg-rose-600 hover:bg-rose-700 text-white',
  },
};

export const ShelterAdoptionApplicationsTab = ({
  shelterName,
  shelterStatus,
  applications,
  isLoading,
  error,
  onReloadAll,
}: ShelterAdoptionApplicationsTabProps) => {
  const [statusFilter, setStatusFilter] = useState<'TODAS' | AdoptionApplicationStatus>('TODAS');
  const [pendingDecision, setPendingDecision] = useState<{
    applicationId: string;
    decision: ShelterReviewDecision;
  } | null>(null);
  const [reviewerNotes, setReviewerNotes] = useState('');
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [followUpApp, setFollowUpApp] = useState<ShelterAdoptionApplication | null>(null);

  const filteredApplications = useMemo(() => {
    if (statusFilter === 'TODAS') return applications;
    return applications.filter((a) => a.status === statusFilter);
  }, [applications, statusFilter]);

  const countCompetingActive = (app: ShelterAdoptionApplication): number =>
    applications.filter(
      (other) =>
        other.petId === app.petId &&
        other.id !== app.id &&
        (other.status === 'PENDIENTE' || other.status === 'EN_REVISION')
    ).length;

  const openDecisionPanel = (
    app: ShelterAdoptionApplication,
    decision: ShelterReviewDecision
  ) => {
    setActionError(null);
    setActionNotice(null);
    setPendingDecision({ applicationId: app.id, decision });
    setReviewerNotes(app.reviewerNotes ?? '');
  };

  const handleConfirmDecision = async (app: ShelterAdoptionApplication) => {
    if (!pendingDecision || pendingDecision.applicationId !== app.id || submittingId) {
      return;
    }

    const trimmedNotes = reviewerNotes.trim();
    if (trimmedNotes.length > ADOPTION_APPLICATION_LIMITS.reviewerNotesMax) {
      setActionError(
        `Las notas de revisión no pueden exceder ${ADOPTION_APPLICATION_LIMITS.reviewerNotesMax} caracteres.`
      );
      return;
    }

    setSubmittingId(app.id);
    setActionError(null);
    setActionNotice(null);

    try {
      await reviewAdoptionApplication(app.id, {
        status: pendingDecision.decision,
        reviewerNotes: trimmedNotes || undefined,
      });

      const decisionLabel =
        pendingDecision.decision === 'APROBADA'
          ? `Solicitud aprobada para "${app.pet.name}". La mascota quedó en estado ADOPTADO y se sincronizó el inventario.`
          : pendingDecision.decision === 'EN_REVISION'
          ? `Solicitud de "${app.pet.name}" marcada EN_REVISION.`
          : `Solicitud de "${app.pet.name}" rechazada.`;

      setPendingDecision(null);
      setReviewerNotes('');
      setActionNotice(decisionLabel);
      await onReloadAll();
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'No se pudo actualizar la solicitud de adopción.'
      );
    } finally {
      setSubmittingId(null);
    }
  };

  const getApplicantDisplayName = (app: ShelterAdoptionApplication): string => {
    const profile = app.applicant.profile;
    if (profile && (profile.firstName || profile.lastName)) {
      return `${profile.firstName} ${profile.lastName}`.trim();
    }
    return app.applicant.email;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-gray-900">
            Solicitudes de Adopción Recibidas (RF-09, RF-11, RB-05)
          </h3>
          <p className="text-xs text-gray-500">
            Evalúa los cuestionarios de hogar y compromiso enviados por postulantes y da seguimiento postadopción a las adopciones aprobadas.
          </p>
        </div>

        <button
          type="button"
          disabled={isLoading}
          onClick={() => void onReloadAll()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Actualizar bandeja</span>
        </button>
      </div>

      {shelterStatus !== 'APROBADO' && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <span>
            <strong>Restricción operativa (RB-22):</strong> mientras el refugio permanezca en estado{' '}
            <strong>{shelterStatus}</strong>, no es posible pasar solicitudes a{' '}
            <strong>EN_REVISION</strong> ni aprobar adopciones.
          </span>
        </div>
      )}

      {actionNotice && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{actionNotice}</span>
          </span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="text-emerald-700 font-bold px-1"
            aria-label="Cerrar aviso"
          >
            ✕
          </button>
        </div>
      )}

      {(error || actionError) && (
        <div
          className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start justify-between gap-3"
          role="alert"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{actionError || error}</span>
          </div>
          {error && (
            <button
              type="button"
              onClick={() => void onReloadAll()}
              className="font-bold underline text-rose-900 shrink-0"
            >
              Reintentar
            </button>
          )}
        </div>
      )}

      {/* Filtros por estado */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            'TODAS',
            'PENDIENTE',
            'EN_REVISION',
            'APROBADA',
            'RECHAZADA',
            'CANCELADA',
          ] as const
        ).map((status) => {
          const count =
            status === 'TODAS'
              ? applications.length
              : applications.filter((a) => a.status === status).length;
          return (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                statusFilter === status
                  ? 'bg-petlink-green-600 text-white border-petlink-green-600'
                  : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
              }`}
            >
              {status === 'TODAS'
                ? `Todas (${count})`
                : `${STATUS_BADGE[status].label} (${count})`}
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center text-sm text-gray-500 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-petlink-green-600" />
          <span>Cargando solicitudes de adopción...</span>
        </div>
      ) : filteredApplications.length === 0 ? (
        <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center space-y-2">
          <ClipboardList className="w-10 h-10 text-gray-300 mx-auto" />
          <h4 className="font-bold text-gray-800 text-base">
            No hay solicitudes en este estado
          </h4>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            Cuando usuarios autenticados envíen solicitudes para las mascotas de {shelterName}, aparecerán aquí para su dictaminación privada.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredApplications.map((app) => {
            const badge = STATUS_BADGE[app.status];
            const allowedTransitions = ALLOWED_APPLICATION_TRANSITIONS[app.status];
            const canMoveToReview =
              allowedTransitions.includes('EN_REVISION') &&
              shelterStatus === 'APROBADO';
            const canApprove =
              allowedTransitions.includes('APROBADA') &&
              shelterStatus === 'APROBADO' &&
              app.pet.status !== 'ADOPTADO';
            const canReject = allowedTransitions.includes('RECHAZADA');
            const isDecisionOpen = pendingDecision?.applicationId === app.id;
            const competingCount = countCompetingActive(app);
            const applicantName = getApplicantDisplayName(app);

            return (
              <article
                key={app.id}
                className="bg-white rounded-3xl border border-gray-200/90 p-5 sm:p-6 shadow-xs space-y-4"
              >
                {/* Cabecera */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-base sm:text-lg font-extrabold text-gray-900">
                        Mascota: {app.pet.name}
                      </h4>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                        {app.pet.species} · Estado mascota: {app.pet.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-600">
                      <span className="font-bold text-gray-900">{applicantName}</span>
                      <span className="inline-flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5 text-gray-400" />
                        {app.applicant.email}
                      </span>
                      {app.applicant.profile?.phone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5 text-gray-400" />
                          {app.applicant.profile.phone}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-gray-500">
                        <Calendar className="w-3.5 h-3.5 text-gray-400" />
                        Recibida el {new Date(app.createdAt).toLocaleDateString('es-MX')}
                      </span>
                      {app.reviewedAt && (
                        <span className="inline-flex items-center gap-1 text-gray-500">
                          <Clock className="w-3.5 h-3.5 text-gray-400" />
                          Revisada el {new Date(app.reviewedAt).toLocaleDateString('es-MX')}
                        </span>
                      )}
                    </div>
                  </div>

                  <span
                    className={`text-[11px] font-extrabold px-3 py-1 rounded-full border uppercase tracking-wide ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                </div>

                {/* Cuestionario completo del solicitante */}
                <div className="p-4 rounded-2xl bg-gray-50/90 border border-gray-100 space-y-2.5 text-xs text-gray-700">
                  <div className="flex flex-wrap items-center gap-3 text-gray-900">
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <Home className="w-3.5 h-3.5 text-petlink-green-600" />
                      Vivienda: {app.housingType}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-white border border-gray-200 font-semibold">
                      {app.hasYard ? 'Cuenta con patio' : 'Sin patio'}
                    </span>
                  </div>

                  <div>
                    <p className="font-bold text-gray-900">Condiciones del hogar:</p>
                    <p className="whitespace-pre-line leading-relaxed mt-0.5">
                      {app.householdConditions}
                    </p>
                  </div>

                  <div>
                    <p className="font-bold text-gray-900">Experiencia con mascotas:</p>
                    <p className="whitespace-pre-line leading-relaxed mt-0.5">
                      {app.petExperience}
                    </p>
                  </div>

                  <div>
                    <p className="font-bold text-gray-900">
                      Compromiso de tenencia responsable:
                    </p>
                    <p className="whitespace-pre-line leading-relaxed mt-0.5">
                      {app.commitmentStatement}
                    </p>
                  </div>
                </div>

                {/* Notas previas */}
                {app.reviewerNotes && !isDecisionOpen && (
                  <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-100 text-xs text-emerald-950">
                    <strong>Notas registradas:</strong> {app.reviewerNotes}
                  </div>
                )}

                {/* Panel controlado de dictamen */}
                {isDecisionOpen && pendingDecision && (
                  <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-extrabold text-gray-900">
                        Dictamen seleccionado: {DECISION_META[pendingDecision.decision].label}
                      </p>
                      <span className="text-[11px] text-gray-500">
                        {reviewerNotes.trim().length}/
                        {ADOPTION_APPLICATION_LIMITS.reviewerNotesMax}
                      </span>
                    </div>

                    {pendingDecision.decision === 'APROBADA' && (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                        <span>
                          <strong>Advertencia importante (RB-05 / RB-22):</strong> al aprobar esta solicitud,{' '}
                          <strong>{app.pet.name}</strong> pasará automáticamente a estado{' '}
                          <strong>ADOPTADO</strong> y{' '}
                          {competingCount > 0
                            ? `las otras ${competingCount} ${
                                competingCount === 1
                                  ? 'solicitud competidora activa'
                                  : 'solicitudes competidoras activas'
                              } para esta mascota se rechazarán automáticamente.`
                            : 'cualquier otra solicitud competidora activa para esta mascota se rechazará automáticamente.'}
                        </span>
                      </div>
                    )}

                    <textarea
                      rows={3}
                      maxLength={ADOPTION_APPLICATION_LIMITS.reviewerNotesMax}
                      value={reviewerNotes}
                      onChange={(e) => setReviewerNotes(e.target.value)}
                      placeholder="Notas de revisión para el solicitante (opcional, máx. 1500 caracteres)..."
                      className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
                    />

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={submittingId === app.id}
                        onClick={() => {
                          setPendingDecision(null);
                          setReviewerNotes('');
                        }}
                        className="px-3.5 py-1.5 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={submittingId === app.id}
                        onClick={() => void handleConfirmDecision(app)}
                        className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-bold shadow-xs disabled:opacity-50 ${
                          DECISION_META[pendingDecision.decision].buttonClass
                        }`}
                      >
                        {submittingId === app.id ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Guardando...</span>
                          </>
                        ) : (
                          <span>
                            {DECISION_META[pendingDecision.decision].confirmLabel}
                          </span>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {/* Botones de acción */}
                <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="text-[11px] text-gray-500">
                    {app.status === 'APROBADA'
                      ? `${app.followUps.length} ${
                          app.followUps.length === 1
                            ? 'seguimiento registrado'
                            : 'seguimientos registrados'
                        }`
                      : `Folio #${app.id.slice(0, 8)}`}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {app.status === 'APROBADA' && (
                      <button
                        type="button"
                        onClick={() => setFollowUpApp(app)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold shadow-xs"
                      >
                        <ClipboardCheck className="w-4 h-4" />
                        <span>
                          Seguimiento postadopción ({app.followUps.length})
                        </span>
                      </button>
                    )}

                    {!isDecisionOpen && allowedTransitions.includes('EN_REVISION') && (
                      <button
                        type="button"
                        disabled={!canMoveToReview || submittingId === app.id}
                        title={
                          !canMoveToReview
                            ? `Disponible solo cuando el refugio esté APROBADO (actual: ${shelterStatus}).`
                            : undefined
                        }
                        onClick={() => openDecisionPanel(app, 'EN_REVISION')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Marcar en revisión</span>
                      </button>
                    )}

                    {!isDecisionOpen && allowedTransitions.includes('APROBADA') && (
                      <button
                        type="button"
                        disabled={!canApprove || submittingId === app.id}
                        title={
                          !canApprove
                            ? app.pet.status === 'ADOPTADO'
                              ? 'Esta mascota ya fue adoptada.'
                              : `Disponible solo cuando el refugio esté APROBADO (actual: ${shelterStatus}).`
                            : undefined
                        }
                        onClick={() => openDecisionPanel(app, 'APROBADA')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold shadow-xs disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Aprobar</span>
                      </button>
                    )}

                    {!isDecisionOpen && canReject && (
                      <button
                        type="button"
                        disabled={submittingId === app.id}
                        onClick={() => openDecisionPanel(app, 'RECHAZADA')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-xs font-semibold disabled:opacity-40"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Rechazar</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal de seguimiento postadopción desde el panel del refugio */}
      <AdoptionFollowUpsModal
        isOpen={Boolean(followUpApp)}
        applicationId={followUpApp?.id ?? null}
        petName={followUpApp?.pet.name ?? ''}
        petSpecies={followUpApp?.pet.species}
        shelterName={shelterName}
        applicantLabel={followUpApp ? getApplicantDisplayName(followUpApp) : undefined}
        applicationStatus={followUpApp?.status ?? 'PENDIENTE'}
        canCreateFollowUp={true}
        onClose={() => setFollowUpApp(null)}
        onFollowUpCreated={() => {
          void onReloadAll();
        }}
      />
    </div>
  );
};
