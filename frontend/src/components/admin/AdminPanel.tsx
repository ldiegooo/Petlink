import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Building,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  HardDrive,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Shield,
  ShieldAlert,
  UserCheck,
  UserX,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { AdminBackupsTab } from './AdminBackupsTab';
import { AdminUsersTab } from './AdminUsersTab';
import { AdminAbuseReportsTab } from './AdminAbuseReportsTab';
import { AdminUnlawfulRemovalsTab } from './AdminUnlawfulRemovalsTab';
import { useAuth } from '../../context/AuthContext';
import { BrandLoader, BrandLogo } from '../common/BrandLogo';
import type {
  AdminShelter,
  RescuerRequest,
  RescuerRequestStatus,
  ShelterStatus,
} from '../../types/shelter';
import type { AdminSighting, SightingStatus } from '../../types/sighting';
import {
  AdminRescuerDecision,
  AdminShelterDecision,
  AdminSightingDecision,
  fetchAdminRescuerRequests,
  fetchAdminShelters,
  fetchAdminSightings,
  fetchRescuerIneUrl,
  reviewRescuerRequest,
  reviewSighting,
  verifyShelter,
} from '../../services/adminService';
import { getPrivateFileUrl } from '../../services/photoUploadService';

interface AdminPanelProps {
  onBackToHome: () => void;
}

/** Transiciones permitidas por el backend (ALLOWED_SHELTER_TRANSITIONS). */
const SHELTER_ACTIONS: Record<ShelterStatus, AdminShelterDecision[]> = {
  PENDIENTE: ['APROBADO', 'RECHAZADO', 'SUSPENDIDO'],
  APROBADO: ['SUSPENDIDO', 'RECHAZADO'],
  SUSPENDIDO: ['APROBADO', 'RECHAZADO'],
  RECHAZADO: ['APROBADO'],
};

/** Transiciones permitidas por el backend (ALLOWED_RESCUER_REQUEST_TRANSITIONS). */
const RESCUER_ACTIONS: Record<RescuerRequestStatus, AdminRescuerDecision[]> = {
  PENDIENTE: ['APROBADA', 'RECHAZADA'],
  APROBADA: ['SUSPENDIDA', 'REVOCADA'],
  SUSPENDIDA: ['APROBADA', 'REVOCADA'],
  RECHAZADA: [],
  REVOCADA: [],
};

const ACTION_LABEL: Record<string, string> = {
  APROBADO: 'Aprobar',
  RECHAZADO: 'Rechazar',
  SUSPENDIDO: 'Suspender',
  APROBADA: 'Aprobar',
  RECHAZADA: 'Rechazar',
  SUSPENDIDA: 'Suspender',
  REVOCADA: 'Revocar',
};

const needsReason = (status: string) => status !== 'APROBADO' && status !== 'APROBADA';

type AdminTabKey =
  | 'shelters'
  | 'rescuers'
  | 'sightings'
  | 'abuse'
  | 'unlawful'
  | 'users'
  | 'backups';

type PendingDecisionModalState =
  | { kind: 'shelter'; id: string; subjectName: string; action: AdminShelterDecision }
  | { kind: 'rescuer'; id: string; subjectName: string; action: AdminRescuerDecision };

const ADMIN_REASON_MIN = 10;
const ADMIN_REASON_MAX = 1000;

/**
 * Panel de la Administración Central (RF-03, RF-23, RF-25, RF-30, RB-01, RB-20, RB-26).
 * Solo se muestra a ADMINISTRADOR, pero la autorización real la aplica el
 * backend (RolesGuard): una cuenta sin el rol recibe 403 en cada endpoint.
 */
export const AdminPanel = ({ onBackToHome }: AdminPanelProps) => {
  const { profile, loading: authLoading, hasRealSession } = useAuth();
  const isAdmin = hasRealSession && profile?.rol === 'ADMINISTRADOR';

  const [tab, setTab] = useState<AdminTabKey>('shelters');
  const [shelterFilter, setShelterFilter] = useState<ShelterStatus | ''>('PENDIENTE');
  const [rescuerFilter, setRescuerFilter] = useState<RescuerRequestStatus | ''>('PENDIENTE');
  const [sightingFilter, setSightingFilter] = useState<SightingStatus | ''>('PENDIENTE');
  const [shelters, setShelters] = useState<AdminShelter[]>([]);
  const [requests, setRequests] = useState<RescuerRequest[]>([]);
  const [sightings, setSightings] = useState<AdminSighting[]>([]);
  const [sightingNotes, setSightingNotes] = useState<Record<string, string>>({});
  // Inicia en true para no mostrar «No hay registros...» antes de la primera petición HTTP.
  const [isLoadingTab, setIsLoadingTab] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Modal controlado que reemplaza window.prompt() en acciones de refugios y rescatistas
  const [pendingDecision, setPendingDecision] =
    useState<PendingDecisionModalState | null>(null);
  const [decisionReason, setDecisionReason] = useState('');
  const [decisionModalError, setDecisionModalError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (
      !isAdmin ||
      tab === 'users' ||
      tab === 'backups' ||
      tab === 'abuse' ||
      tab === 'unlawful'
    ) {
      return;
    }
    setIsLoadingTab(true);
    setError(null);
    try {
      if (tab === 'shelters') {
        setShelters(await fetchAdminShelters(shelterFilter || undefined));
      } else if (tab === 'rescuers') {
        setRequests(await fetchAdminRescuerRequests(rescuerFilter || undefined));
      } else {
        setSightings(await fetchAdminSightings(sightingFilter || undefined));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar la información.');
    } finally {
      setIsLoadingTab(false);
    }
  }, [isAdmin, tab, shelterFilter, rescuerFilter, sightingFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (id: string, action: () => Promise<unknown>, ok: string) => {
    setBusyId(id);
    setError(null);
    try {
      await action();
      setNotice(ok);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'La operación no se pudo completar.');
    } finally {
      setBusyId(null);
    }
  };

  const openFile = async (getUrl: () => Promise<string>) => {
    setError(null);
    try {
      window.open(await getUrl(), '_blank', 'noopener,noreferrer');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo abrir el archivo.');
    }
  };

  const openDecisionModal = (state: PendingDecisionModalState) => {
    setPendingDecision(state);
    setDecisionReason('');
    setDecisionModalError(null);
  };

  const handleConfirmDecisionModal = async (e: FormEvent) => {
    e.preventDefault();
    if (!pendingDecision || busyId) return;

    const trimmed = decisionReason.trim();
    const requiresReason = needsReason(pendingDecision.action);

    if (requiresReason && trimmed.length < ADMIN_REASON_MIN) {
      setDecisionModalError(
        `El motivo es obligatorio y debe tener al menos ${ADMIN_REASON_MIN} caracteres descriptivos.`
      );
      return;
    }
    if (trimmed.length > ADMIN_REASON_MAX) {
      setDecisionModalError(
        `El motivo no puede exceder ${ADMIN_REASON_MAX} caracteres.`
      );
      return;
    }

    setBusyId(pendingDecision.id);
    setDecisionModalError(null);
    setError(null);
    try {
      if (pendingDecision.kind === 'shelter') {
        await verifyShelter(
          pendingDecision.id,
          pendingDecision.action,
          trimmed || undefined
        );
        setNotice(
          `Refugio "${pendingDecision.subjectName}": ${pendingDecision.action}.`
        );
      } else {
        await reviewRescuerRequest(
          pendingDecision.id,
          pendingDecision.action,
          trimmed || undefined
        );
        setNotice(
          `Solicitud de ${pendingDecision.subjectName}: ${pendingDecision.action}.`
        );
      }
      setPendingDecision(null);
      setDecisionReason('');
      await load();
    } catch (err) {
      setDecisionModalError(
        err instanceof Error ? err.message : 'La operación no se pudo completar.'
      );
    } finally {
      setBusyId(null);
    }
  };

  if (authLoading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <BrandLoader label="Verificando permisos de administrador..." />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-3">
        <BrandLogo variant="icon" decorative className="h-12 w-auto mx-auto opacity-85" />
        <h1 className="text-xl font-bold text-gray-900">Acceso restringido</h1>
        <p className="text-sm text-gray-600">Esta sección es exclusiva de la Administración Central de PETLINK.</p>
        <button type="button" onClick={onBackToHome} className="text-sm font-semibold text-petlink-green-700 hover:underline">
          Volver al inicio
        </button>
      </div>
    );
  }

  const tabBtn = (
    key: AdminTabKey,
    label: string,
    Icon: typeof Building
  ) => (
    <button
      type="button"
      onClick={() => {
        if (key !== tab && (key === 'shelters' || key === 'rescuers' || key === 'sightings')) {
          setIsLoadingTab(true);
        }
        setTab(key);
      }}
      className={`pb-3 flex items-center gap-2 whitespace-nowrap ${
        tab === key ? 'text-petlink-green-700 border-b-2 border-petlink-green-600' : 'text-gray-500 hover:text-gray-800'
      }`}
    >
      <Icon className="w-4 h-4 shrink-0" />
      <span>{label}</span>
    </button>
  );

  const handleReviewSighting = async (sighting: AdminSighting, decision: AdminSightingDecision) => {
    const notes = (sightingNotes[sighting.id] ?? sighting.observacionesRevision ?? '').trim() || undefined;
    await run(
      sighting.id,
      () => reviewSighting(sighting.id, decision, notes),
      decision === 'VALIDADO'
        ? 'Avistamiento validado correctamente. El estado ya es visible en la ficha del reporte.'
        : 'Avistamiento descartado y registrado en el historial de revisión.'
    );
  };

  return (
    <div className="min-h-screen bg-gray-50/50 py-8 sm:py-12 overflow-x-hidden">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 min-w-0">
        <div className="space-y-3">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-gray-600 hover:text-petlink-green-700"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Volver a la página principal</span>
          </button>

          <div className="flex flex-wrap items-center justify-between gap-4 min-w-0 bg-white border border-gray-200/80 rounded-2xl px-5 py-4 shadow-xs">
            <div className="flex items-center gap-3.5 min-w-0">
              <BrandLogo variant="default" alt="PETLINK" className="h-12 sm:h-14 w-auto" />
              <div className="border-l border-gray-200 pl-3.5 min-w-0">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-petlink-green-700">
                  <Shield className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                  <span>Gobernanza Institucional</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900 break-words">
                  Administración Central
                </h1>
              </div>
            </div>
          </div>
        </div>

        <div className="border-b border-gray-200 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm font-semibold">
          {tabBtn('shelters', 'Refugios', Building)}
          {tabBtn('rescuers', 'Solicitudes de rescatista', UserCheck)}
          {tabBtn('sightings', 'Avistamientos', Eye)}
          {tabBtn('abuse', 'Maltrato', ShieldAlert)}
          {tabBtn('unlawful', 'Retiros indebidos', UserX)}
          {tabBtn('users', 'Usuarios', Users)}
          {tabBtn('backups', 'Respaldos', HardDrive)}
        </div>

        {notice && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-800">{notice}</div>
        )}
        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-sm text-rose-800" role="alert">
            {error}
          </div>
        )}

        {tab === 'shelters' && (
          <section className="space-y-3">
            <label className="text-sm text-gray-700">
              Estado:{' '}
              <select
                value={shelterFilter}
                onChange={(e) => setShelterFilter(e.target.value as ShelterStatus | '')}
                className="ml-1 px-2 py-1 border border-gray-200 rounded-lg text-sm"
              >
                <option value="PENDIENTE">Pendientes</option>
                <option value="APROBADO">Aprobados</option>
                <option value="RECHAZADO">Rechazados</option>
                <option value="SUSPENDIDO">Suspendidos</option>
                <option value="">Todos</option>
              </select>
            </label>
            {isLoadingTab ? (
              <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center">
                <BrandLoader size="sm" label="Cargando refugios..." />
              </div>
            ) : shelters.length === 0 ? (
              <p className="text-sm text-gray-500 bg-white border border-gray-200 rounded-2xl p-6">No hay refugios en este estado.</p>
            ) : (
              shelters.map((s) => (
                <article key={s.id} className="bg-white border border-gray-200 rounded-2xl p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-gray-900">{s.name}</h3>
                    <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full border uppercase">{s.status}</span>
                  </div>
                  <p className="text-sm text-gray-700">{s.description}</p>
                  <p className="text-xs text-gray-600">
                    {s.address}, {s.city}, {s.state} · {s.contactEmail} · {s.contactPhone}
                    {s.websiteUrl ? ` · ${s.websiteUrl}` : ''}
                  </p>
                  <p className="text-xs text-gray-600">
                    Responsable:{' '}
                    {s.owner?.profile ? `${s.owner.profile.firstName} ${s.owner.profile.lastName} · ` : ''}
                    {s.owner?.email ?? '—'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {s.evidencePaths.length === 0 && <span className="text-xs text-amber-700">Sin evidencias adjuntas</span>}
                    {s.evidencePaths.map((path, i) => (
                      <button
                        key={path}
                        type="button"
                        onClick={() => openFile(() => getPrivateFileUrl(path))}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-petlink-green-700 border border-petlink-green-200 rounded-lg px-2 py-1 hover:bg-petlink-green-50"
                      >
                        <FileText className="w-3.5 h-3.5" /> Evidencia {i + 1}
                      </button>
                    ))}
                  </div>
                  {s.verifications?.[0] && (
                    <p className="text-xs text-gray-500">
                      Última revisión: {s.verifications[0].previousStatus} → {s.verifications[0].newStatus}
                      {s.verifications[0].reason ? ` (${s.verifications[0].reason})` : ''}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {SHELTER_ACTIONS[s.status].map((action) => (
                      <button
                        key={action}
                        type="button"
                        disabled={busyId === s.id}
                        onClick={() => {
                          if (needsReason(action)) {
                            openDecisionModal({
                              kind: 'shelter',
                              id: s.id,
                              subjectName: s.name,
                              action,
                            });
                            return;
                          }
                          void run(s.id, () => verifyShelter(s.id, action), `Refugio "${s.name}": ${action}.`);
                        }}
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg disabled:opacity-50 ${
                          action === 'APROBADO'
                            ? 'bg-petlink-green-600 text-white hover:bg-petlink-green-700'
                            : 'bg-white border border-rose-200 text-rose-700 hover:bg-rose-50'
                        }`}
                      >
                        {ACTION_LABEL[action]}
                      </button>
                    ))}
                  </div>
                </article>
              ))
            )}
          </section>
        )}

        {tab === 'rescuers' && (
          <section className="space-y-3">
            <label className="text-sm text-gray-700">
              Estado:{' '}
              <select
                value={rescuerFilter}
                onChange={(e) => setRescuerFilter(e.target.value as RescuerRequestStatus | '')}
                className="ml-1 px-2 py-1 border border-gray-200 rounded-lg text-sm"
              >
                <option value="PENDIENTE">Pendientes</option>
                <option value="APROBADA">Aprobadas</option>
                <option value="SUSPENDIDA">Suspendidas</option>
                <option value="RECHAZADA">Rechazadas</option>
                <option value="REVOCADA">Revocadas</option>
                <option value="">Todas</option>
              </select>
            </label>
            {isLoadingTab ? (
              <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center">
                <BrandLoader size="sm" label="Cargando solicitudes de rescatista..." />
              </div>
            ) : requests.length === 0 ? (
              <p className="text-sm text-gray-500 bg-white border border-gray-200 rounded-2xl p-6">No hay solicitudes en este estado.</p>
            ) : (
              requests.map((r) => (
                <article key={r.id} className="bg-white border border-gray-200 rounded-2xl p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-gray-900">
                      {r.user?.profile ? `${r.user.profile.firstName} ${r.user.profile.lastName}` : r.user?.email}
                    </h3>
                    <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full border uppercase">{r.status}</span>
                  </div>
                  <p className="text-xs text-gray-600">
                    {r.user?.email} · Tel. {r.phone} · Rol actual: {r.user?.role} · Enviada el{' '}
                    {new Date(r.createdAt).toLocaleDateString('es-MX')}
                  </p>
                  <p className="text-sm text-gray-700">
                    <strong>Motivo:</strong> {r.motivation}
                  </p>
                  {r.experience && (
                    <p className="text-sm text-gray-700">
                      <strong>Experiencia:</strong> {r.experience}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => openFile(() => fetchRescuerIneUrl(r.id))}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-petlink-green-700 border border-petlink-green-200 rounded-lg px-2 py-1 hover:bg-petlink-green-50"
                  >
                    <FileText className="w-3.5 h-3.5" /> Ver INE
                  </button>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {RESCUER_ACTIONS[r.status].map((action) => (
                      <button
                        key={action}
                        type="button"
                        disabled={busyId === r.id}
                        onClick={() => {
                          const applicantName = r.user?.profile
                            ? `${r.user.profile.firstName} ${r.user.profile.lastName}`
                            : r.user?.email ?? 'solicitante';
                          if (needsReason(action)) {
                            openDecisionModal({
                              kind: 'rescuer',
                              id: r.id,
                              subjectName: applicantName,
                              action,
                            });
                            return;
                          }
                          void run(r.id, () => reviewRescuerRequest(r.id, action), `Solicitud: ${action}.`);
                        }}
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg disabled:opacity-50 ${
                          action === 'APROBADA'
                            ? 'bg-petlink-green-600 text-white hover:bg-petlink-green-700'
                            : 'bg-white border border-rose-200 text-rose-700 hover:bg-rose-50'
                        }`}
                      >
                        {ACTION_LABEL[action]}
                      </button>
                    ))}
                  </div>
                </article>
              ))
            )}
          </section>
        )}

        {tab === 'sightings' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="text-sm text-gray-700 font-medium">
                Estado de revisión:{' '}
                <select
                  value={sightingFilter}
                  onChange={(e) => setSightingFilter(e.target.value as SightingStatus | '')}
                  className="ml-1 px-2.5 py-1.5 border border-gray-200 rounded-xl text-sm bg-white"
                >
                  <option value="PENDIENTE">Pendientes</option>
                  <option value="VALIDADO">Validados</option>
                  <option value="DESCARTADO">Descartados</option>
                  <option value="">Todos</option>
                </select>
              </label>
              <span className="text-xs text-gray-500">
                La validación de un avistamiento no modifica automáticamente el estado del reporte.
              </span>
            </div>

            {isLoadingTab ? (
              <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center">
                <BrandLoader size="sm" label="Cargando avistamientos..." />
              </div>
            ) : sightings.length === 0 ? (
              <p className="text-sm text-gray-500 bg-white border border-gray-200 rounded-2xl p-6">
                No hay avistamientos registrados en este estado.
              </p>
            ) : (
              sightings.map((s) => {
                const coords = s.ubicacion?.coordinates;
                const lng = Array.isArray(coords) ? coords[0] : undefined;
                const lat = Array.isArray(coords) ? coords[1] : undefined;
                const statusBadgeStyle =
                  s.estadoRevision === 'VALIDADO'
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                    : s.estadoRevision === 'DESCARTADO'
                    ? 'bg-rose-100 text-rose-800 border-rose-200'
                    : 'bg-amber-100 text-amber-800 border-amber-200';

                return (
                  <article
                    key={s.id}
                    className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3 shadow-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-gray-900 text-base">
                            {s.reporte?.nombreMascota
                              ? `Reporte: ${s.reporte.nombreMascota}`
                              : `Reporte ID: ${s.reporteId}`}
                          </h3>
                          {s.reporte?.especie && (
                            <span className="text-xs font-semibold px-2 py-0.5 bg-gray-100 text-gray-700 rounded-full">
                              {s.reporte.especie}
                            </span>
                          )}
                          {s.reporte?.tipoReporte && (
                            <span className="text-[11px] font-bold px-2 py-0.5 bg-petlink-green-50 text-petlink-green-700 border border-petlink-green-200 rounded-full">
                              {s.reporte.tipoReporte}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5 flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-gray-400" />
                            Avistado: {new Date(s.eventDate).toLocaleString('es-MX')}
                          </span>
                          {s.capturedAt && (
                            <span>
                              · Recibido: {new Date(s.capturedAt).toLocaleString('es-MX')}
                            </span>
                          )}
                          {s.usuarioId && <span>· Informante UID: {s.usuarioId}</span>}
                        </p>
                      </div>

                      <span
                        className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border uppercase ${statusBadgeStyle}`}
                      >
                        {s.estadoRevision}
                      </span>
                    </div>

                    <div className="space-y-1.5 text-sm text-gray-800 bg-gray-50/80 border border-gray-100 rounded-xl p-3">
                      <p>
                        <strong className="text-gray-900">Observación:</strong> {s.observacion}
                      </p>
                      {s.caracteristicasObservadas && (
                        <p className="text-xs text-gray-700">
                          <strong className="text-gray-900">Características observadas:</strong>{' '}
                          {s.caracteristicasObservadas}
                        </p>
                      )}
                    </div>

                    {/* Ubicación precisa (exclusiva para ADMINISTRADOR) */}
                    <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600">
                      <span className="inline-flex items-center gap-1 font-medium text-gray-800">
                        <MapPin className="w-3.5 h-3.5 text-petlink-green-600" />
                        {typeof lat === 'number' && typeof lng === 'number'
                          ? `Coordenadas exactas: ${lat.toFixed(6)}, ${lng.toFixed(6)}`
                          : 'Ubicación registrada'}
                      </span>
                      {s.ubicacion?.referencia && (
                        <span>· Referencia: {s.ubicacion.referencia}</span>
                      )}
                      {typeof lat === 'number' && typeof lng === 'number' && (
                        <a
                          href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-petlink-green-700 font-semibold hover:underline"
                        >
                          Ver punto en OpenStreetMap ↗
                        </a>
                      )}
                    </div>

                    {/* Evidencias fotográficas (exclusivas para ADMINISTRADOR) */}
                    <div className="space-y-1.5">
                      <p className="text-xs font-bold text-gray-700">Evidencia adjunta:</p>
                      {(!s.evidencia || s.evidencia.length === 0) ? (
                        <span className="text-xs text-amber-700">Sin archivos de evidencia</span>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2.5">
                          {s.evidencia.map((ev, i) => {
                            const isDirectUrl = /^(https?:|data:|blob:)/i.test(ev);
                            return (
                              <div key={`${ev}-${i}`} className="flex items-center gap-2">
                                {isDirectUrl && (
                                  <img
                                    src={ev}
                                    alt={`Evidencia ${i + 1}`}
                                    className="w-16 h-12 object-cover rounded-lg border border-gray-200"
                                  />
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    openFile(() =>
                                      isDirectUrl ? Promise.resolve(ev) : getPrivateFileUrl(ev)
                                    )
                                  }
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-petlink-green-700 border border-petlink-green-200 rounded-lg px-2.5 py-1.5 hover:bg-petlink-green-50"
                                >
                                  <ImageIcon className="w-3.5 h-3.5" /> Abrir evidencia {i + 1}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Historial de revisión previa si existe */}
                    {s.fechaRevision && (
                      <p className="text-xs text-gray-500 bg-gray-50 px-3 py-1.5 rounded-lg border border-gray-100">
                        Última revisión: {new Date(s.fechaRevision).toLocaleString('es-MX')}
                        {s.revisadoPor ? ` · Revisor: ${s.revisadoPor}` : ''}
                        {s.observacionesRevision ? ` · Nota: "${s.observacionesRevision}"` : ''}
                      </p>
                    )}

                    {/* Controles de dictaminación administrativa */}
                    <div className="pt-2 border-t border-gray-100 space-y-2.5">
                      <input
                        type="text"
                        maxLength={500}
                        value={sightingNotes[s.id] ?? s.observacionesRevision ?? ''}
                        onChange={(e) =>
                          setSightingNotes((prev) => ({ ...prev, [s.id]: e.target.value }))
                        }
                        placeholder="Observaciones de revisión (opcional, ej. Evidencia consistente con los rasgos del reporte)..."
                        className="w-full text-xs px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        {s.estadoRevision !== 'VALIDADO' && (
                          <button
                            type="button"
                            disabled={busyId === s.id}
                            onClick={() => void handleReviewSighting(s, 'VALIDADO')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-xl bg-petlink-green-600 text-white hover:bg-petlink-green-700 disabled:opacity-50 transition-colors shadow-xs"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Validar avistamiento</span>
                          </button>
                        )}
                        {s.estadoRevision !== 'DESCARTADO' && (
                          <button
                            type="button"
                            disabled={busyId === s.id}
                            onClick={() => void handleReviewSighting(s, 'DESCARTADO')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-xl bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-50 transition-colors"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Descartar avistamiento</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </section>
        )}

        {tab === 'abuse' && <AdminAbuseReportsTab />}
        {tab === 'unlawful' && <AdminUnlawfulRemovalsTab />}
        {tab === 'users' && <AdminUsersTab />}
        {tab === 'backups' && <AdminBackupsTab />}
      </div>

      {/* Modal controlado de motivo administrativo (reemplaza window.prompt) */}
      {pendingDecision && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex p-4 overflow-y-auto"
          onClick={() => {
            if (!busyId) setPendingDecision(null);
          }}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl m-auto space-y-4 relative"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-decision-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              disabled={Boolean(busyId)}
              onClick={() => setPendingDecision(null)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-700"
              aria-label="Cerrar confirmación administrativa"
            >
              <X className="w-4 h-4" />
            </button>

            <div>
              <h2
                id="admin-decision-modal-title"
                className="text-lg font-extrabold text-gray-900 pr-8"
              >
                {ACTION_LABEL[pendingDecision.action]}:{' '}
                {pendingDecision.subjectName}
              </h2>
              <p className="text-xs text-gray-600 mt-1">
                Registra un motivo descriptivo (mínimo {ADMIN_REASON_MIN} caracteres, máximo {ADMIN_REASON_MAX}) para conservar trazabilidad administrativa.
              </p>
            </div>

            {decisionModalError && (
              <div
                className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2"
                role="alert"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{decisionModalError}</span>
              </div>
            )}

            <form onSubmit={handleConfirmDecisionModal} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="admin-decision-reason"
                    className="text-xs font-bold text-gray-800"
                  >
                    Motivo de la resolución *
                  </label>
                  <span
                    className={`text-[11px] font-medium ${
                      decisionReason.trim().length < ADMIN_REASON_MIN
                        ? 'text-amber-700'
                        : 'text-gray-500'
                    }`}
                  >
                    {decisionReason.trim().length}/{ADMIN_REASON_MAX} (mín. {ADMIN_REASON_MIN})
                  </span>
                </div>
                <textarea
                  id="admin-decision-reason"
                  rows={3}
                  required
                  minLength={ADMIN_REASON_MIN}
                  maxLength={ADMIN_REASON_MAX}
                  disabled={Boolean(busyId)}
                  value={decisionReason}
                  onChange={(e) => setDecisionReason(e.target.value)}
                  placeholder="Describe claramente el motivo de esta decisión administrativa..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none resize-y"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  disabled={Boolean(busyId)}
                  onClick={() => setPendingDecision(null)}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={
                    Boolean(busyId) ||
                    decisionReason.trim().length < ADMIN_REASON_MIN
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs disabled:opacity-50"
                >
                  {busyId ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <span>Confirmar {ACTION_LABEL[pendingDecision.action].toLowerCase()}</span>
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
