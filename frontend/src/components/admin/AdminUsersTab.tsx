import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  KeyRound,
  Loader2,
  LogOut,
  RotateCcw,
  Search,
  Shield,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  AdminUserAuditAction,
  AdminUserDetail,
  AdminUserRole,
  AdminUserSummary,
  fetchAdminUserDetail,
  fetchAdminUsers,
  revokeAdminUserSession,
  updateAdminUserRole,
  updateAdminUserStatus,
} from '../../services/adminService';

type SensitiveAction =
  | { type: 'role'; user: AdminUserSummary }
  | { type: 'deactivate'; user: AdminUserSummary }
  | { type: 'activate'; user: AdminUserSummary }
  | { type: 'revoke-session'; user: AdminUserSummary };

const ROLE_BADGE: Record<AdminUserRole, string> = {
  ADMINISTRADOR: 'bg-purple-100 text-purple-800 border-purple-200',
  RESCATISTA: 'bg-blue-100 text-blue-800 border-blue-200',
  USUARIO: 'bg-gray-100 text-gray-800 border-gray-200',
};

const AUDIT_ACTION_LABEL: Record<AdminUserAuditAction, string> = {
  ROLE_CHANGED: 'Cambio de rol',
  ACTIVATED: 'Cuenta activada',
  DEACTIVATED: 'Cuenta desactivada',
  SESSION_REVOKED: 'Sesión revocada',
};

export const AdminUsersTab = () => {
  const { profile } = useAuth();

  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<AdminUserRole | ''>('');
  const [statusFilter, setStatusFilter] = useState<'' | 'true' | 'false'>('');
  const [page, setPage] = useState(1);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Modal de confirmación para acciones sensibles
  const [pendingAction, setPendingAction] = useState<SensitiveAction | null>(null);
  const [selectedRole, setSelectedRole] = useState<AdminUserRole>('USUARIO');
  const [reason, setReason] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modal de detalle y auditoría del usuario
  const [detailUser, setDetailUser] = useState<AdminUserDetail | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await fetchAdminUsers({
        search: appliedSearch,
        role: roleFilter,
        isActive: statusFilter,
        page,
        limit: 10,
      });
      setUsers(result.items);
      setMeta(result.meta);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron consultar los usuarios.');
    } finally {
      setIsLoading(false);
    }
  }, [appliedSearch, roleFilter, statusFilter, page]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setAppliedSearch('');
    setRoleFilter('');
    setStatusFilter('');
    setPage(1);
  };

  const openActionModal = (action: SensitiveAction) => {
    setModalError(null);
    setReason('');
    if (action.type === 'role') {
      const fallbackRole: AdminUserRole =
        action.user.role === 'USUARIO' ? 'RESCATISTA' : 'USUARIO';
      setSelectedRole(fallbackRole);
    }
    setPendingAction(action);
  };

  const closeActionModal = () => {
    if (isSubmitting) return;
    setPendingAction(null);
    setReason('');
    setModalError(null);
  };

  const handleOpenDetail = async (userId: string) => {
    setIsLoadingDetail(true);
    setError(null);
    try {
      setDetailUser(await fetchAdminUserDetail(userId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar el detalle del usuario.');
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const requiresReason =
    pendingAction?.type === 'role' ||
    pendingAction?.type === 'deactivate' ||
    pendingAction?.type === 'revoke-session';

  const handleConfirmAction = async (e: FormEvent) => {
    e.preventDefault();
    if (!pendingAction) return;
    setModalError(null);

    const trimmedReason = reason.trim();
    if (requiresReason && trimmedReason.length < 10) {
      setModalError('Escribe un motivo claro de al menos 10 caracteres para el registro de auditoría.');
      return;
    }

    if (pendingAction.type === 'role' && selectedRole === pendingAction.user.role) {
      setModalError(`El usuario ya cuenta con el rol ${selectedRole}. Selecciona un rol distinto.`);
      return;
    }

    setIsSubmitting(true);
    try {
      if (pendingAction.type === 'role') {
        await updateAdminUserRole(pendingAction.user.id, selectedRole, trimmedReason);
        setNotice(
          `Rol de ${pendingAction.user.email} actualizado a ${selectedRole} y registrado en auditoría.`
        );
      } else if (pendingAction.type === 'deactivate') {
        await updateAdminUserStatus(pendingAction.user.id, false, trimmedReason);
        setNotice(
          `Cuenta de ${pendingAction.user.email} desactivada y su sesión activa fue revocada.`
        );
      } else if (pendingAction.type === 'activate') {
        await updateAdminUserStatus(
          pendingAction.user.id,
          true,
          trimmedReason || undefined
        );
        setNotice(`Cuenta de ${pendingAction.user.email} reactivada correctamente.`);
      } else {
        const res = await revokeAdminUserSession(pendingAction.user.id, trimmedReason);
        setNotice(
          res.hadActiveSession
            ? `Sesión activa de ${pendingAction.user.email} revocada sin desactivar la cuenta.`
            : `Revocación registrada para ${pendingAction.user.email} (no tenía sesión activa).`
        );
      }

      setPendingAction(null);
      setReason('');
      await loadUsers();
      if (detailUser && detailUser.id === pendingAction.user.id) {
        setDetailUser(await fetchAdminUserDetail(pendingAction.user.id));
      }
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : 'No se pudo completar la operación.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasActiveFilters = Boolean(appliedSearch || roleFilter || statusFilter);

  return (
    <section className="space-y-4">
      {/* Barra de búsqueda y filtros */}
      <form
        onSubmit={handleSearchSubmit}
        className="bg-white border border-gray-200 rounded-2xl p-4 space-y-3 shadow-xs"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Buscar por correo, nombre o ID UUID..."
              aria-label="Buscar usuarios por correo, nombre o ID"
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value as AdminUserRole | '');
                setPage(1);
              }}
              aria-label="Filtrar por rol"
              className="w-full px-3 py-2 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
            >
              <option value="">Todos los roles</option>
              <option value="USUARIO">USUARIO</option>
              <option value="RESCATISTA">RESCATISTA</option>
              <option value="ADMINISTRADOR">ADMINISTRADOR</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as '' | 'true' | 'false');
                setPage(1);
              }}
              aria-label="Filtrar por estado"
              className="w-full px-3 py-2 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
            >
              <option value="">Todos los estados</option>
              <option value="true">Activos</option>
              <option value="false">Inactivos</option>
            </select>
          </div>

          <div className="md:col-span-2 flex items-center gap-2">
            <button
              type="submit"
              className="flex-1 px-3 py-2 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold transition-colors"
            >
              Buscar
            </button>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                title="Limpiar filtros"
                className="p-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-600"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
          <span>
            {isLoading
              ? 'Consultando usuarios...'
              : `${meta.total} ${meta.total === 1 ? 'usuario encontrado' : 'usuarios encontrados'}`}
          </span>
          <span>
            Las cuentas nunca se eliminan físicamente; cada cambio registra auditoría inmutable.
          </span>
        </div>
      </form>

      {notice && (
        <div
          role="status"
          className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs sm:text-sm text-emerald-900 flex items-center justify-between gap-2"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-emerald-700 hover:text-emerald-900 p-1"
            aria-label="Cerrar aviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs sm:text-sm text-rose-800 flex items-center justify-between gap-2"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-rose-700 hover:text-rose-900 p-1"
            aria-label="Cerrar error"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Listado de usuarios */}
      {isLoading ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-8 flex items-center justify-center gap-2 text-sm text-gray-500">
          <Loader2 className="w-4 h-4 animate-spin text-petlink-green-600" />
          <span>Cargando usuarios...</span>
        </div>
      ) : users.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-sm text-gray-500">
          No se encontraron usuarios con los criterios seleccionados.
        </div>
      ) : (
        <div className="space-y-3">
          {users.map((u) => {
            const fullName = u.profile
              ? `${u.profile.firstName} ${u.profile.lastName}`.trim()
              : '';
            const isSelf = Boolean(
              profile?.email &&
                u.email.toLowerCase() === profile.email.toLowerCase()
            );

            return (
              <article
                key={u.id}
                className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-gray-900 text-sm sm:text-base break-all">
                        {fullName || u.email}
                      </h3>
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border uppercase ${ROLE_BADGE[u.role]}`}
                      >
                        {u.role}
                      </span>
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border uppercase ${
                          u.isActive
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-rose-50 text-rose-800 border-rose-200'
                        }`}
                      >
                        {u.isActive ? 'Activo' : 'Inactivo'}
                      </span>
                      {isSelf && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                          Tu cuenta
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-gray-600 break-all">
                      {u.email} · ID: <span className="font-mono text-[11px]">{u.id}</span>
                    </p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-gray-500">
                      {u.createdAt && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-gray-400" />
                          Registro: {new Date(u.createdAt).toLocaleDateString('es-MX')}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <KeyRound className="w-3 h-3 text-gray-400" />
                        {u.hasActiveSession
                          ? `Sesión activa${u.activeDeviceLabel ? ` (${u.activeDeviceLabel})` : ''}`
                          : 'Sin sesión activa'}
                      </span>
                      <span>
                        Refugios: {u.counts.ownedShelters} · Solicitudes rescatista: {u.counts.rescuerRequests}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Acciones administrativas */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => void handleOpenDetail(u.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-700 text-xs font-semibold transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Detalle y auditoría</span>
                  </button>

                  <button
                    type="button"
                    disabled={isSelf}
                    title={isSelf ? 'No puedes modificar tu propio rol' : 'Cambiar rol global'}
                    onClick={() => openActionModal({ type: 'role', user: u })}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-800 text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>Cambiar rol</span>
                  </button>

                  {u.isActive ? (
                    <button
                      type="button"
                      disabled={isSelf}
                      title={isSelf ? 'No puedes desactivar tu propia cuenta' : 'Desactivar cuenta'}
                      onClick={() => openActionModal({ type: 'deactivate', user: u })}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <UserX className="w-3.5 h-3.5" />
                      <span>Desactivar</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openActionModal({ type: 'activate', user: u })}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-petlink-green-600 hover:bg-petlink-green-700 text-white text-xs font-bold transition-colors"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Activar cuenta</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openActionModal({ type: 'revoke-session', user: u })}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Revocar sesión</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Paginación */}
      {meta.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            disabled={page <= 1 || isLoading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Anterior</span>
          </button>
          <span className="text-xs font-semibold text-gray-600">
            Página {meta.page} de {meta.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= meta.totalPages || isLoading}
            onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <span>Siguiente</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Modal de confirmación para acciones sensibles */}
      {pendingAction && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={closeActionModal}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-gray-200 overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between gap-2">
              <h3 className="text-base sm:text-lg font-bold text-gray-900">
                {pendingAction.type === 'role' && 'Cambiar rol de usuario'}
                {pendingAction.type === 'deactivate' && 'Desactivar cuenta de usuario'}
                {pendingAction.type === 'activate' && 'Reactivar cuenta de usuario'}
                {pendingAction.type === 'revoke-session' && 'Revocar sesión activa'}
              </h3>
              <button
                type="button"
                onClick={closeActionModal}
                disabled={isSubmitting}
                className="p-1.5 rounded-full text-gray-500 hover:bg-gray-100"
                aria-label="Cerrar modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmAction} className="p-6 space-y-4">
              <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-700 space-y-1">
                <p className="font-bold text-gray-900 break-all">{pendingAction.user.email}</p>
                <p>
                  Rol actual: <strong>{pendingAction.user.role}</strong> · Estado:{' '}
                  <strong>{pendingAction.user.isActive ? 'Activo' : 'Inactivo'}</strong>
                </p>
              </div>

              {pendingAction.type === 'deactivate' && (
                <p className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl p-3">
                  La cuenta se conservará con sus registros y relaciones, pero perderá el acceso y su sesión activa será revocada de inmediato.
                </p>
              )}

              {pendingAction.type === 'revoke-session' && (
                <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3">
                  Esta acción cerrará la sesión activa del usuario en su dispositivo actual sin desactivar su cuenta.
                </p>
              )}

              {pendingAction.type === 'role' && (
                <div>
                  <label className="block text-xs font-bold text-gray-800 mb-1">
                    Nuevo rol global *
                  </label>
                  <select
                    value={selectedRole}
                    onChange={(e) => setSelectedRole(e.target.value as AdminUserRole)}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
                  >
                    <option value="USUARIO">USUARIO</option>
                    <option value="RESCATISTA">RESCATISTA</option>
                    <option value="ADMINISTRADOR">ADMINISTRADOR</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-gray-800 mb-1">
                  Motivo para auditoría {requiresReason ? '* (mín. 10 caracteres)' : '(opcional)'}
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  required={requiresReason}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Describe brevemente la razón administrativa de esta acción..."
                  className="w-full text-xs sm:text-sm p-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-petlink-green-500 focus:outline-none resize-none"
                />
              </div>

              {modalError && (
                <div
                  role="alert"
                  className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{modalError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={closeActionModal}
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`px-4 py-2 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5 disabled:opacity-60 ${
                    pendingAction.type === 'deactivate'
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : 'bg-petlink-green-600 hover:bg-petlink-green-700'
                  }`}
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Confirmar operación</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de detalle y trazabilidad (auditoría) */}
      {(detailUser || isLoadingDetail) && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => !isLoadingDetail && setDetailUser(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="bg-white rounded-3xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-2xl border border-gray-200 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between gap-2 shrink-0">
              <h3 className="text-base sm:text-lg font-bold text-gray-900">
                Detalle de cuenta y auditoría administrativa
              </h3>
              <button
                type="button"
                onClick={() => setDetailUser(null)}
                className="p-1.5 rounded-full text-gray-500 hover:bg-gray-100"
                aria-label="Cerrar detalle"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {isLoadingDetail ? (
                <div className="py-8 flex items-center justify-center gap-2 text-sm text-gray-500">
                  <Loader2 className="w-4 h-4 animate-spin text-petlink-green-600" />
                  <span>Cargando detalle...</span>
                </div>
              ) : (
                detailUser && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-gray-50 border border-gray-200 rounded-2xl p-4">
                      <div>
                        <span className="text-gray-500 block">Correo</span>
                        <span className="font-bold text-gray-900 break-all">{detailUser.email}</span>
                      </div>
                      <div>
                        <span className="text-gray-500 block">ID</span>
                        <span className="font-mono text-gray-800 break-all">{detailUser.id}</span>
                      </div>
                      <div>
                        <span className="text-gray-500 block">Rol / Estado</span>
                        <span className="font-bold text-gray-900">
                          {detailUser.role} · {detailUser.isActive ? 'Activo' : 'Inactivo'}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-500 block">Sesión</span>
                        <span className="font-semibold text-gray-800">
                          {detailUser.hasActiveSession
                            ? `Activa (${detailUser.activeDeviceLabel || 'Dispositivo sin etiqueta'})`
                            : 'Sin sesión activa'}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-gray-600">
                        Historial de auditoría ({detailUser.auditLogs.length})
                      </h4>
                      {detailUser.auditLogs.length === 0 ? (
                        <p className="text-xs text-gray-500 bg-gray-50 border border-gray-100 rounded-xl p-4">
                          No hay acciones administrativas registradas para esta cuenta.
                        </p>
                      ) : (
                        <ul className="space-y-2">
                          {detailUser.auditLogs.map((log) => (
                            <li
                              key={log.id}
                              className="p-3 rounded-xl border border-gray-200 bg-white text-xs space-y-1"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-bold text-gray-900">
                                  {AUDIT_ACTION_LABEL[log.action] || log.action}
                                </span>
                                <span className="text-[11px] text-gray-500">
                                  {new Date(log.createdAt).toLocaleString('es-MX')}
                                </span>
                              </div>
                              {log.action === 'ROLE_CHANGED' && (
                                <p className="text-gray-700">
                                  Rol: {log.previousRole} → <strong>{log.newRole}</strong>
                                </p>
                              )}
                              {(log.action === 'ACTIVATED' || log.action === 'DEACTIVATED') && (
                                <p className="text-gray-700">
                                  Estado: {log.previousIsActive ? 'Activo' : 'Inactivo'} →{' '}
                                  <strong>{log.newIsActive ? 'Activo' : 'Inactivo'}</strong>
                                </p>
                              )}
                              {log.reason && (
                                <p className="text-gray-600">Motivo: {log.reason}</p>
                              )}
                              {log.actor?.email && (
                                <p className="text-[11px] text-gray-400">
                                  Ejecutado por: {log.actor.email}
                                </p>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </>
                )
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
