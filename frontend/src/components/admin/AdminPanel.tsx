import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Building, FileText, Shield, UserCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type {
  AdminShelter,
  RescuerRequest,
  RescuerRequestStatus,
  ShelterStatus,
} from '../../types/shelter';
import {
  AdminRescuerDecision,
  AdminShelterDecision,
  fetchAdminRescuerRequests,
  fetchAdminShelters,
  fetchRescuerIneUrl,
  reviewRescuerRequest,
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

const askReason = (action: string): string | null | undefined => {
  if (!needsReason(action)) return undefined;
  const reason = window.prompt(`Motivo para "${ACTION_LABEL[action]}" (mínimo 10 caracteres):`);
  if (reason === null) return null; // cancelado
  return reason.trim();
};

/**
 * Panel de la Administración Central (RF-03, RF-25, RB-01, RB-20).
 * Solo se muestra a ADMINISTRADOR, pero la autorización real la aplica el
 * backend (RolesGuard): una cuenta sin el rol recibe 403 en cada endpoint.
 */
export const AdminPanel = ({ onBackToHome }: AdminPanelProps) => {
  const { profile } = useAuth();
  const isAdmin = profile?.rol === 'ADMINISTRADOR';

  const [tab, setTab] = useState<'shelters' | 'rescuers'>('shelters');
  const [shelterFilter, setShelterFilter] = useState<ShelterStatus | ''>('PENDIENTE');
  const [rescuerFilter, setRescuerFilter] = useState<RescuerRequestStatus | ''>('PENDIENTE');
  const [shelters, setShelters] = useState<AdminShelter[]>([]);
  const [requests, setRequests] = useState<RescuerRequest[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isAdmin) return;
    setError(null);
    try {
      if (tab === 'shelters') setShelters(await fetchAdminShelters(shelterFilter || undefined));
      else setRequests(await fetchAdminRescuerRequests(rescuerFilter || undefined));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar la información.');
    }
  }, [isAdmin, tab, shelterFilter, rescuerFilter]);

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

  if (!isAdmin) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-3">
        <Shield className="w-10 h-10 text-gray-400 mx-auto" />
        <h1 className="text-xl font-bold text-gray-900">Acceso restringido</h1>
        <p className="text-sm text-gray-600">Esta sección es exclusiva de la Administración Central de PETLINK.</p>
        <button type="button" onClick={onBackToHome} className="text-sm font-semibold text-petlink-green-700 hover:underline">
          Volver al inicio
        </button>
      </div>
    );
  }

  const tabBtn = (key: 'shelters' | 'rescuers', label: string, Icon: typeof Building) => (
    <button
      type="button"
      onClick={() => setTab(key)}
      className={`pb-3 flex items-center gap-2 ${
        tab === key ? 'text-petlink-green-700 border-b-2 border-petlink-green-600' : 'text-gray-500 hover:text-gray-800'
      }`}
    >
      <Icon className="w-4 h-4" />
      {label}
    </button>
  );

  return (
    <div className="min-h-screen bg-gray-50/50 py-8 sm:py-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <button
          type="button"
          onClick={onBackToHome}
          className="inline-flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-petlink-green-700"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver a la página principal</span>
        </button>

        <h1 className="text-3xl font-extrabold text-gray-900 flex items-center gap-2">
          <Shield className="w-8 h-8 text-purple-600" /> Administración Central
        </h1>

        <div className="border-b border-gray-200 flex items-center gap-6 text-sm font-semibold">
          {tabBtn('shelters', 'Refugios', Building)}
          {tabBtn('rescuers', 'Solicitudes de rescatista', UserCheck)}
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
            {shelters.length === 0 ? (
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
                          const reason = askReason(action);
                          if (reason === null) return;
                          void run(s.id, () => verifyShelter(s.id, action, reason), `Refugio "${s.name}": ${action}.`);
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
            {requests.length === 0 ? (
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
                          const reason = askReason(action);
                          if (reason === null) return;
                          void run(r.id, () => reviewRescuerRequest(r.id, action, reason), `Solicitud: ${action}.`);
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
      </div>
    </div>
  );
};
