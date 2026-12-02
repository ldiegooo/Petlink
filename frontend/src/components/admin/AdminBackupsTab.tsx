import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Database,
  Download,
  HardDrive,
  Layers,
  Loader2,
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import {
  AdminBackupRecord,
  AdminBackupScope,
  AdminBackupStatus,
  AdminBackupVerificationResult,
  createAdminBackup,
  downloadAdminBackup,
  fetchAdminBackups,
  verifyAdminBackup,
} from '../../services/adminService';

const SCOPE_META: Record<
  AdminBackupScope,
  {
    title: string;
    shortLabel: string;
    description: string;
    badgeClass: string;
  }
> = {
  POSTGRESQL: {
    title: 'Respaldo PostgreSQL',
    shortLabel: 'PostgreSQL',
    description:
      'Respalda las tablas operativas del esquema public (usuarios, perfiles, refugios, rescatistas, adopciones, auditoría y migraciones), incluyendo metadatos de enums, columnas, índices y claves foráneas.',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
  },
  MONGODB: {
    title: 'Respaldo MongoDB',
    shortLabel: 'MongoDB',
    description:
      'Respalda las 5 colecciones aprobadas de PETLINK (reportes_mascotas, avistamientos, reportes_maltrato, intervenciones_rescate y denuncias_retiro_indebido) en formato EJSON canónico con índices y validadores.',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  FULL: {
    title: 'Respaldo completo (FULL)',
    shortLabel: 'Completo (FULL)',
    description:
      'Genera un artefacto lógico unificado y comprimido con PostgreSQL y MongoDB. Si cualquiera de los dos motores falla, el respaldo se registra como FALLIDO y nunca como COMPLETADO.',
    badgeClass: 'bg-purple-100 text-purple-800 border-purple-200',
  },
};

const STATUS_BADGE: Record<AdminBackupStatus, string> = {
  COMPLETADO: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  EN_PROGRESO: 'bg-amber-100 text-amber-800 border-amber-200',
  FALLIDO: 'bg-rose-100 text-rose-800 border-rose-200',
};

function formatBytes(bytes: number | null): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes)) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function summarizeCounts(counts: Record<string, number> | null, label: string): string | null {
  if (!counts) return null;
  const entries = Object.entries(counts);
  if (entries.length === 0) return null;
  const totalRows = entries.reduce((acc, [, value]) => acc + value, 0);
  return `${entries.length} ${label} (${totalRows} registros)`;
}

export const AdminBackupsTab = () => {
  const [backups, setBackups] = useState<AdminBackupRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [confirmScope, setConfirmScope] = useState<AdminBackupScope | null>(null);
  const [runningScope, setRunningScope] = useState<AdminBackupScope | null>(null);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [verifications, setVerifications] = useState<
    Record<string, AdminBackupVerificationResult>
  >({});

  const loadBackups = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const list = await fetchAdminBackups();
      setBackups(list);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo consultar el historial de respaldos.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBackups();
  }, [loadBackups]);

  const handleConfirmCreate = async () => {
    if (!confirmScope) return;
    const scopeToRun = confirmScope;
    setConfirmScope(null);
    setRunningScope(scopeToRun);
    setError(null);
    setNotice(null);

    try {
      const created = await createAdminBackup(scopeToRun);
      setNotice(
        `Respaldo ${SCOPE_META[scopeToRun].shortLabel} completado correctamente (${created.fileName ?? created.id}).`
      );
      await loadBackups();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo completar la generación del respaldo.'
      );
      await loadBackups();
    } finally {
      setRunningScope(null);
    }
  };

  const handleVerify = async (backup: AdminBackupRecord) => {
    setVerifyingId(backup.id);
    setError(null);
    setNotice(null);
    try {
      const result = await verifyAdminBackup(backup.id);
      setVerifications((prev) => ({ ...prev, [backup.id]: result }));
      if (result.valid) {
        setNotice(`Integridad verificada correctamente para ${backup.fileName ?? backup.id}.`);
      } else {
        setError(
          result.reason ||
            `La verificación de integridad falló para el respaldo ${backup.fileName ?? backup.id}.`
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo verificar la integridad del respaldo.'
      );
    } finally {
      setVerifyingId(null);
    }
  };

  const handleDownload = async (backup: AdminBackupRecord) => {
    setDownloadingId(backup.id);
    setError(null);
    setNotice(null);
    try {
      const fileName = await downloadAdminBackup(backup.id, backup.fileName);
      setNotice(`Descarga iniciada para ${fileName}.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo descargar el archivo de respaldo.'
      );
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <section className="space-y-5 min-w-0">
      {/* Cabecera y acciones de generación */}
      <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <HardDrive className="w-5 h-5 text-petlink-green-700 shrink-0" />
              <span>Respaldos de Bases de Datos</span>
            </h2>
            <p className="text-xs sm:text-sm text-gray-600">
              Genera respaldos lógicos comprimidos (.json.gz) con verificación SHA-256 en almacenamiento privado.
              No se incluyen credenciales, variables de entorno ni tokens de sesión.
            </p>
          </div>
          <button
            type="button"
            disabled={isLoading || runningScope !== null}
            onClick={() => void loadBackups()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-gray-700 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Actualizar historial</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <button
            type="button"
            disabled={runningScope !== null}
            onClick={() => setConfirmScope('POSTGRESQL')}
            className="flex flex-col items-start gap-1.5 p-4 text-left bg-sky-50/70 hover:bg-sky-50 border border-sky-200 rounded-xl transition-colors disabled:opacity-50"
          >
            <span className="inline-flex items-center gap-2 text-sm font-bold text-sky-900">
              <Database className="w-4 h-4 shrink-0" />
              <span>Respaldar PostgreSQL</span>
            </span>
            <span className="text-xs text-sky-800/80">
              Tablas de dominio, esquema, enums, índices y claves foráneas.
            </span>
          </button>

          <button
            type="button"
            disabled={runningScope !== null}
            onClick={() => setConfirmScope('MONGODB')}
            className="flex flex-col items-start gap-1.5 p-4 text-left bg-emerald-50/70 hover:bg-emerald-50 border border-emerald-200 rounded-xl transition-colors disabled:opacity-50"
          >
            <span className="inline-flex items-center gap-2 text-sm font-bold text-emerald-900">
              <Layers className="w-4 h-4 shrink-0" />
              <span>Respaldar MongoDB</span>
            </span>
            <span className="text-xs text-emerald-800/80">
              Colecciones de reportes, avistamientos e intervenciones en EJSON.
            </span>
          </button>

          <button
            type="button"
            disabled={runningScope !== null}
            onClick={() => setConfirmScope('FULL')}
            className="flex flex-col items-start gap-1.5 p-4 text-left bg-purple-50/70 hover:bg-purple-50 border border-purple-200 rounded-xl transition-colors disabled:opacity-50"
          >
            <span className="inline-flex items-center gap-2 text-sm font-bold text-purple-900">
              <HardDrive className="w-4 h-4 shrink-0" />
              <span>Respaldo completo</span>
            </span>
            <span className="text-xs text-purple-800/80">
              Snapshot unificado de PostgreSQL + MongoDB con validación integral.
            </span>
          </button>
        </div>

        {runningScope && (
          <div className="flex items-center gap-2.5 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs sm:text-sm text-amber-900">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>
              Generando respaldo <strong>{SCOPE_META[runningScope].shortLabel}</strong> en el servidor...
              No cierres esta vista hasta recibir confirmación.
            </span>
          </div>
        )}

        <p className="text-[11px] text-gray-500">
          Política de retención: los respaldos completados se conservan en almacenamiento privado sin eliminación
          automática. La descarga está restringida a cuentas con rol ADMINISTRADOR y previa verificación de integridad.
        </p>
      </div>

      {/* Avisos y errores */}
      {notice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-800 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
          <span className="break-words min-w-0">{notice}</span>
        </div>
      )}

      {error && (
        <div
          className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-sm text-rose-800 flex items-start gap-2"
          role="alert"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span className="break-words min-w-0">{error}</span>
        </div>
      )}

      {/* Historial de respaldos */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-gray-800 uppercase tracking-wide">
            Historial de respaldos ({backups.length})
          </h3>
        </div>

        {isLoading ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-8 flex items-center justify-center gap-2 text-sm text-gray-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Cargando historial de respaldos...</span>
          </div>
        ) : backups.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-6 text-sm text-gray-500">
            Aún no hay respaldos registrados en el historial.
          </div>
        ) : (
          backups.map((b) => {
            const pgSummary = summarizeCounts(b.tableCounts, 'tablas');
            const mongoSummary = summarizeCounts(b.collectionCounts, 'colecciones');
            const verification = verifications[b.id];
            const adminDisplay = b.createdBy
              ? b.createdBy.profile
                ? `${b.createdBy.profile.firstName} ${b.createdBy.profile.lastName} (${b.createdBy.email})`
                : b.createdBy.email
              : '—';

            return (
              <article
                key={b.id}
                className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3 shadow-xs min-w-0"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border uppercase ${SCOPE_META[b.scope].badgeClass}`}
                      >
                        {SCOPE_META[b.scope].shortLabel}
                      </span>
                      <span
                        className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border uppercase ${STATUS_BADGE[b.status]}`}
                      >
                        {b.status}
                      </span>
                      {b.sizeBytes !== null && (
                        <span className="text-xs font-semibold text-gray-600">
                          {formatBytes(b.sizeBytes)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-mono text-gray-700 break-all">
                      {b.fileName ?? `ID: ${b.id}`}
                    </p>
                  </div>

                  <div className="text-xs text-gray-500 flex flex-col items-start sm:items-end gap-0.5">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      Iniciado: {new Date(b.createdAt).toLocaleString('es-MX')}
                    </span>
                    {b.completedAt && (
                      <span>Finalizado: {new Date(b.completedAt).toLocaleString('es-MX')}</span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-gray-600 bg-gray-50/80 border border-gray-100 rounded-xl p-3">
                  <p className="break-words min-w-0">
                    <strong className="text-gray-800">Administrador:</strong> {adminDisplay}
                  </p>
                  <p className="font-mono break-all min-w-0">
                    <strong className="font-sans text-gray-800">SHA-256:</strong>{' '}
                    {b.sha256 ? `${b.sha256.slice(0, 16)}…${b.sha256.slice(-8)}` : '—'}
                  </p>
                  {pgSummary && (
                    <p>
                      <strong className="text-gray-800">PostgreSQL:</strong> {pgSummary}
                    </p>
                  )}
                  {mongoSummary && (
                    <p>
                      <strong className="text-gray-800">MongoDB:</strong> {mongoSummary}
                    </p>
                  )}
                </div>

                {b.status === 'FALLIDO' && b.errorMessage && (
                  <div className="flex items-start gap-2 p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800">
                    <XCircle className="w-4 h-4 mt-0.5 shrink-0" />
                    <span className="break-words min-w-0">
                      <strong>Motivo del fallo:</strong> {b.errorMessage}
                    </span>
                  </div>
                )}

                {verification && (
                  <div
                    className={`flex items-start gap-2 p-2.5 rounded-xl border text-xs ${
                      verification.valid
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-rose-50 border-rose-200 text-rose-800'
                    }`}
                  >
                    {verification.valid ? (
                      <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0" />
                    ) : (
                      <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" />
                    )}
                    <div className="space-y-0.5 min-w-0 break-words">
                      <p className="font-semibold">
                        {verification.valid
                          ? 'Integridad confirmada: SHA-256, compresión gzip y estructura válidas.'
                          : 'Integridad comprometida.'}
                      </p>
                      {verification.reason && <p>{verification.reason}</p>}
                    </div>
                  </div>
                )}

                {/* Controles exclusivamente disponibles para respaldos COMPLETADOS */}
                {b.status === 'COMPLETADO' && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={downloadingId === b.id || verifyingId === b.id}
                      onClick={() => void handleDownload(b)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-xl bg-petlink-green-600 text-white hover:bg-petlink-green-700 disabled:opacity-50 transition-colors"
                    >
                      {downloadingId === b.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      <span>Descargar respaldo</span>
                    </button>

                    <button
                      type="button"
                      disabled={verifyingId === b.id || downloadingId === b.id}
                      onClick={() => void handleVerify(b)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-xl bg-white border border-gray-200 text-gray-800 hover:bg-gray-50 disabled:opacity-50 transition-colors"
                    >
                      {verifyingId === b.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ShieldCheck className="w-3.5 h-3.5 text-petlink-green-700" />
                      )}
                      <span>Verificar integridad</span>
                    </button>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>

      {/* Modal de confirmación antes de ejecutar un respaldo */}
      {confirmScope && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="backup-confirm-title"
        >
          <div className="bg-white rounded-2xl border border-gray-200 shadow-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h3 id="backup-confirm-title" className="text-lg font-bold text-gray-900">
                  Confirmar {SCOPE_META[confirmScope].title}
                </h3>
                <p className="text-xs text-gray-500">
                  Operación de solo lectura con registro en auditoría administrativa.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmScope(null)}
                className="p-1 text-gray-400 hover:text-gray-600 rounded-lg"
                aria-label="Cerrar confirmación"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-gray-700 leading-relaxed">
              {SCOPE_META[confirmScope].description}
            </p>

            <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-600 space-y-1">
              <p>
                <strong>Almacenamiento:</strong> directorio privado del backend (fuera de rutas públicas).
              </p>
              <p>
                <strong>Integridad:</strong> compresión gzip + checksum SHA-256 verificado antes de cada descarga.
              </p>
              <p>
                <strong>Seguridad:</strong> se excluyen secretos, variables de entorno y tokens activos.
              </p>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmScope(null)}
                className="px-4 py-2 text-xs sm:text-sm font-semibold text-gray-700 bg-white border border-gray-200 rounded-xl hover:bg-gray-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmCreate()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-bold text-white bg-petlink-green-600 rounded-xl hover:bg-petlink-green-700"
              >
                <HardDrive className="w-4 h-4" />
                <span>Generar respaldo</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
