import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, BadgeCheck, Building, Clock, FileText, HeartHandshake, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { RescuerRequest, Shelter, ShelterAffiliation } from '../../types/shelter';
import { createRescuerRequest, fetchMyRescuerRequests } from '../../services/rescuersService';
import {
  fetchMyAffiliations,
  fetchPublicShelters,
  requestAffiliation,
  withdrawMyAffiliation,
} from '../../services/sheltersService';
import {
  RESCUERS_INE_BUCKET,
  removeOwnObjects,
  uploadToOwnFolder,
  validateDocument,
} from '../../services/photoUploadService';

interface RescuerPanelProps {
  onBackToHome: () => void;
}

const REQUEST_STATUS_STYLE: Record<string, string> = {
  PENDIENTE: 'bg-amber-100 text-amber-800 border-amber-200',
  APROBADA: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  RECHAZADA: 'bg-rose-100 text-rose-800 border-rose-200',
  SUSPENDIDA: 'bg-orange-100 text-orange-800 border-orange-200',
  REVOCADA: 'bg-gray-200 text-gray-800 border-gray-300',
  RETIRADA: 'bg-gray-100 text-gray-700 border-gray-200',
};

const StatusPill = ({ status }: { status: string }) => (
  <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border uppercase ${REQUEST_STATUS_STYLE[status] ?? ''}`}>
    {status}
  </span>
);

/**
 * Sección de rescatista (RF-25, RF-28).
 * - USUARIO: solicita el rol RESCATISTA (con INE privado) y consulta su estado.
 * - RESCATISTA: consulta y solicita afiliaciones a refugios aprobados.
 * El rol se toma del backend; el servidor valida cada operación.
 */
export const RescuerPanel = ({ onBackToHome }: RescuerPanelProps) => {
  const { profile, hasRealSession, loading: authLoading } = useAuth();
  const isRescuer = profile?.rol === 'RESCATISTA';

  const [requests, setRequests] = useState<RescuerRequest[]>([]);
  const [affiliations, setAffiliations] = useState<ShelterAffiliation[]>([]);
  const [shelters, setShelters] = useState<Shelter[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Formulario de solicitud
  const [phone, setPhone] = useState('');
  const [motivation, setMotivation] = useState('');
  const [experience, setExperience] = useState('');
  const [ineFile, setIneFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!hasRealSession) return;
    setError(null);
    try {
      setRequests(await fetchMyRescuerRequests());
      if (isRescuer) {
        const [mine, publicShelters] = await Promise.all([fetchMyAffiliations(), fetchPublicShelters()]);
        setAffiliations(mine);
        setShelters(publicShelters);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar tu información.');
    }
  }, [hasRealSession, isRescuer]);

  useEffect(() => {
    void load();
  }, [load]);

  const latest = requests[0];
  const canRequest =
    !isRescuer &&
    (!latest || latest.status === 'RECHAZADA') &&
    !requests.some((r) => r.status === 'REVOCADA' || r.status === 'SUSPENDIDA');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!ineFile) {
      setError('Adjunta tu INE (PDF o imagen).');
      return;
    }
    if (motivation.trim().length < 20) {
      setError('Cuéntanos tu motivo con al menos 20 caracteres.');
      return;
    }
    setSubmitting(true);
    let inePath: string | null = null;
    try {
      // INE al bucket PRIVADO rescuers-ine/<uid>/ (solo tú y ADMINISTRADOR pueden verlo)
      inePath = await uploadToOwnFolder(RESCUERS_INE_BUCKET, ineFile);
      await createRescuerRequest({
        phone: phone.trim(),
        inePath,
        motivation: motivation.trim(),
        experience: experience.trim() || undefined,
      });
      setNotice('Solicitud enviada. La Administración Central la revisará.');
      setPhone('');
      setMotivation('');
      setExperience('');
      setIneFile(null);
      await load();
    } catch (err) {
      if (inePath) await removeOwnObjects([inePath]);
      setError(err instanceof Error ? err.message : 'No se pudo enviar la solicitud.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAffiliate = async (shelterId: string) => {
    setError(null);
    try {
      const message = window.prompt('Mensaje para el refugio (opcional):') ?? undefined;
      await requestAffiliation(shelterId, message);
      setNotice('Solicitud de afiliación enviada al refugio.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo solicitar la afiliación.');
    }
  };

  const handleWithdraw = async (shelterId: string) => {
    if (!window.confirm('¿Retirar tu afiliación a este refugio?')) return;
    setError(null);
    try {
      await withdrawMyAffiliation(shelterId);
      setNotice('Afiliación retirada.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo retirar la afiliación.');
    }
  };

  const openAffiliationShelterIds = new Set(
    affiliations.filter((a) => a.status === 'PENDIENTE' || a.status === 'APROBADA').map((a) => a.shelterId)
  );

  return (
    <div className="min-h-screen bg-gray-50/50 py-8 sm:py-12">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <button
          type="button"
          onClick={onBackToHome}
          className="inline-flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-petlink-green-700"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver a la página principal</span>
        </button>

        <div>
          <h1 className="text-3xl font-extrabold text-gray-900 flex items-center gap-2">
            <HeartHandshake className="w-8 h-8 text-petlink-green-600" />
            {isRescuer ? 'Panel de rescatista' : 'Quiero ser rescatista'}
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            {isRescuer
              ? 'Consulta tus afiliaciones a refugios y el estado de tus solicitudes.'
              : 'Los rescatistas verificados pueden afiliarse a refugios y registrar intervenciones de rescate.'}
          </p>
        </div>

        {notice && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-800">{notice}</div>
        )}
        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-sm text-rose-800" role="alert">
            {error}
          </div>
        )}

        {!authLoading && !hasRealSession && (
          <div className="bg-white rounded-2xl border border-gray-200 p-6 text-sm text-gray-700">
            Inicia sesión para solicitar el rol de rescatista o consultar tus afiliaciones.
          </div>
        )}

        {hasRealSession && (
          <>
            {/* Estado de solicitudes */}
            <section className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3">
              <h2 className="font-bold text-gray-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-gray-500" /> Mis solicitudes de rescatista
              </h2>
              {requests.length === 0 ? (
                <p className="text-sm text-gray-500">Aún no has enviado ninguna solicitud.</p>
              ) : (
                <ul className="divide-y divide-gray-100">
                  {requests.map((r) => (
                    <li key={r.id} className="py-2.5 text-sm flex flex-col gap-1">
                      <div className="flex items-center gap-2">
                        <StatusPill status={r.status} />
                        <span className="text-gray-500 text-xs">
                          Enviada el {new Date(r.createdAt).toLocaleDateString('es-MX')}
                        </span>
                      </div>
                      {r.reviews?.[0]?.reason && (
                        <p className="text-xs text-gray-600">Motivo de la revisión: {r.reviews[0].reason}</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {requests.some((r) => r.status === 'SUSPENDIDA') && (
                <p className="text-xs text-orange-700 flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5" /> Tu rol de rescatista está suspendido temporalmente.
                </p>
              )}
            </section>

            {/* Formulario de solicitud (solo USUARIO sin solicitud vigente) */}
            {canRequest && (
              <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
                <h2 className="font-bold text-gray-900 flex items-center gap-2">
                  <BadgeCheck className="w-4 h-4 text-petlink-green-600" /> Solicitar el rol de rescatista
                </h2>
                <label className="block text-sm">
                  <span className="font-semibold text-gray-800">Teléfono de contacto *</span>
                  <input
                    required
                    maxLength={20}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="443-123-4567"
                    className="mt-1 w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-semibold text-gray-800">¿Por qué quieres ser rescatista? * (mín. 20 caracteres)</span>
                  <textarea
                    required
                    minLength={20}
                    maxLength={2000}
                    rows={3}
                    value={motivation}
                    onChange={(e) => setMotivation(e.target.value)}
                    className="mt-1 w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-semibold text-gray-800">Experiencia previa (opcional)</span>
                  <textarea
                    maxLength={2000}
                    rows={2}
                    value={experience}
                    onChange={(e) => setExperience(e.target.value)}
                    className="mt-1 w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-semibold text-gray-800 flex items-center gap-1">
                    <FileText className="w-4 h-4" /> INE (PDF o imagen, máx. 10 MB) *
                  </span>
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      const invalid = file ? validateDocument(file) : null;
                      setError(invalid);
                      setIneFile(invalid ? null : file);
                    }}
                    className="mt-1 block text-sm"
                  />
                  <span className="text-xs text-gray-500">
                    Se guarda en un almacenamiento privado: solo tú y la Administración Central pueden verlo.
                  </span>
                </label>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-sm font-bold rounded-xl disabled:opacity-60"
                >
                  {submitting ? 'Enviando…' : 'Enviar solicitud'}
                </button>
              </form>
            )}

            {/* Sección exclusiva de RESCATISTA */}
            {isRescuer && (
              <>
                <section className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3">
                  <h2 className="font-bold text-gray-900 flex items-center gap-2">
                    <Building className="w-4 h-4 text-petlink-green-600" /> Mis afiliaciones
                  </h2>
                  {affiliations.length === 0 ? (
                    <p className="text-sm text-gray-500">No tienes afiliaciones todavía.</p>
                  ) : (
                    <ul className="divide-y divide-gray-100">
                      {affiliations.map((a) => (
                        <li key={a.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                          <div>
                            <p className="font-semibold text-gray-900">{a.shelter?.name ?? 'Refugio'}</p>
                            <p className="text-xs text-gray-500">
                              {a.shelter ? `${a.shelter.city}, ${a.shelter.state}` : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <StatusPill status={a.status} />
                            {(a.status === 'PENDIENTE' || a.status === 'APROBADA') && (
                              <button
                                type="button"
                                onClick={() => handleWithdraw(a.shelterId)}
                                className="text-xs font-semibold text-rose-700 hover:underline"
                              >
                                Retirar
                              </button>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3">
                  <h2 className="font-bold text-gray-900">Refugios verificados</h2>
                  {shelters.length === 0 ? (
                    <p className="text-sm text-gray-500">Todavía no hay refugios aprobados.</p>
                  ) : (
                    <ul className="divide-y divide-gray-100">
                      {shelters.map((s) => (
                        <li key={s.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                          <div>
                            <p className="font-semibold text-gray-900">{s.name}</p>
                            <p className="text-xs text-gray-500">
                              {s.city}, {s.state}
                            </p>
                          </div>
                          {openAffiliationShelterIds.has(s.id) ? (
                            <span className="text-xs text-gray-500">Solicitud enviada</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleAffiliate(s.id)}
                              className="px-3 py-1.5 text-xs font-bold rounded-lg bg-petlink-green-600 text-white hover:bg-petlink-green-700"
                            >
                              Solicitar afiliación
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
};
