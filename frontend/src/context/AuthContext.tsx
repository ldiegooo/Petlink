import React, { createContext, useContext, useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../services/supabaseClient';
import { logoutFromBackend, syncUserWithBackend } from '../services/authService';
import { describeApiError, registerSessionRevokedHandler } from '../services/api';
import {
  buildSafeDeviceLabel,
  SingleSessionCoordinator,
} from '../services/sessionManager';

export type RolUsuario = 'USUARIO' | 'RESCATISTA' | 'ADMINISTRADOR';

export interface UserProfile {
  id: string;
  email: string;
  nombre: string;
  telefono?: string;
  rol: RolUsuario;
}

interface SignUpParams {
  email: string;
  password: string;
  nombre: string;
  telefono?: string;
  rol?: RolUsuario;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  loading: boolean;
  isConfigured: boolean;
  /** true solo cuando existe una sesión real de Supabase (con access token verificable). */
  hasRealSession: boolean;
  /** Error al dar de alta o validar la cuenta en el backend de PETLINK (null si todo bien). */
  backendSyncError: string | null;
  /** Aviso de expulsión cuando otra sesión desplazó a este dispositivo (`401 SESSION_REVOKED`). */
  sessionRevokedMessage: string | null;
  clearSessionRevokedMessage: () => void;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (params: SignUpParams) => Promise<{ error?: string; message?: string }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Clave heredada: versiones anteriores guardaban aquí un token demo ficticio.
const LEGACY_DEMO_TOKEN_KEY = 'petlink_demo_token';
const DEMO_PROFILE_KEY = 'petlink_demo_profile';

/**
 * El rol mostrado en el cliente es solo informativo. La autoridad de permisos
 * es el backend (tabla public.users en PostgreSQL). `user_metadata` es editable
 * por el propio usuario, por lo que nunca se usa para mostrar roles privilegiados.
 */
const DISPLAY_ROLE: RolUsuario = 'USUARIO';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const [backendSyncError, setBackendSyncError] = useState<string | null>(null);
  const [sessionRevokedMessage, setSessionRevokedMessage] = useState<string | null>(null);

  const sessionRef = useRef<Session | null>(null);
  const configured = useMemo(() => isSupabaseConfigured(), []);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const clearSessionRevokedMessage = useCallback(() => {
    setSessionRevokedMessage(null);
  }, []);

  // Sincroniza el perfil derivado de user_metadata
  const buildProfileFromUser = useCallback((currentUser: User | null): UserProfile | null => {
    if (!currentUser) return null;
    const meta = currentUser.user_metadata || {};
    return {
      id: currentUser.id,
      email: currentUser.email || '',
      nombre: meta.nombre || meta.full_name || currentUser.email?.split('@')[0] || 'Usuario PETLINK',
      telefono: meta.telefono || '',
      rol: DISPLAY_ROLE,
    };
  }, []);

  const clearLocalAuthState = useCallback(() => {
    sessionRef.current = null;
    setSession(null);
    setUser(null);
    setProfile(null);
  }, []);

  const coordinator = useMemo(
    () =>
      new SingleSessionCoordinator({
        syncBackend: (activeSession, options) => syncUserWithBackend(activeSession, options),
        logoutBackend: (accessToken) => logoutFromBackend(accessToken),
        signOutOthers: async () => {
          await supabase.auth.signOut({ scope: 'others' });
        },
        signOutLocal: async () => {
          await supabase.auth.signOut({ scope: 'local' });
        },
        describeError: (err, fallback) => describeApiError(err, fallback),
        getDeviceLabel: () => buildSafeDeviceLabel(),
        onUserSynced: (backendUser, uid) => {
          setBackendSyncError(null);
          setProfile((prev) =>
            prev && prev.id === uid ? { ...prev, rol: backendUser.role } : prev
          );
        },
        onSessionRevoked: (message) => {
          setBackendSyncError(null);
          setSessionRevokedMessage(message);
        },
        onSyncError: (message) => {
          console.warn('PETLINK: error al sincronizar la sesión con el backend:', message);
          setBackendSyncError(message);
        },
        onSignedOut: () => {
          clearLocalAuthState();
        },
      }),
    [clearLocalAuthState]
  );

  // Registro del manejador global del interceptor Axios para `401 SESSION_REVOKED`
  useEffect(() => {
    if (!configured) return;
    return registerSessionRevokedHandler((message) => {
      void coordinator.handleSessionRevoked(message);
    });
  }, [configured, coordinator]);

  useEffect(() => {
    // Nunca conservar tokens demo ficticios de versiones anteriores.
    localStorage.removeItem(LEGACY_DEMO_TOKEN_KEY);

    if (configured) {
      // En Supabase JS v2, `onAuthStateChange` emite `INITIAL_SESSION` al suscribirse,
      // evitando solicitudes duplicadas que ocurrían al combinarlo con `getSession()`.
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((event, newSession) => {
        sessionRef.current = newSession;
        setSession(newSession);
        setUser(newSession?.user ?? null);
        setProfile((prev) => {
          const next = buildProfileFromUser(newSession?.user ?? null);
          // Conservar el rol ya confirmado por el backend al refrescar el token.
          return next && prev?.id === next.id ? { ...next, rol: prev.rol } : next;
        });
        setLoading(false);

        // Diferir fuera del callback síncrono de Supabase para evitar bloqueos internos del SDK.
        setTimeout(() => {
          void coordinator.handleAuthStateEvent(event, newSession);
        }, 0);
      });

      return () => {
        subscription.unsubscribe();
      };
    } else {
      // Modo demostrativo / local cuando no hay claves de Supabase en .env
      try {
        const storedProfile = localStorage.getItem(DEMO_PROFILE_KEY);
        if (storedProfile) {
          // El modo demo nunca concede roles privilegiados, aunque se edite localStorage.
          const parsed: UserProfile = { ...JSON.parse(storedProfile), rol: DISPLAY_ROLE };
          setProfile(parsed);
          setUser({
            id: parsed.id,
            email: parsed.email,
            user_metadata: { nombre: parsed.nombre, rol: parsed.rol, telefono: parsed.telefono },
            app_metadata: {},
            aud: 'authenticated',
            created_at: new Date().toISOString(),
          } as User);
        }
      } catch (e) {
        console.error('Error al restaurar sesión demo local:', e);
      } finally {
        setLoading(false);
      }
    }
  }, [configured, buildProfileFromUser, coordinator]);

  const signIn = async (email: string, password: string): Promise<{ error?: string }> => {
    if (configured) {
      setSessionRevokedMessage(null);
      setBackendSyncError(null);
      coordinator.beginExplicitLogin();

      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error || !data.session) {
        coordinator.cancelExplicitLogin();
        return { error: error?.message || 'No se pudo iniciar sesión.' };
      }

      // Actualizar estado local antes de sincronizar para que `onUserSynced` aplique el rol del backend.
      sessionRef.current = data.session;
      setSession(data.session);
      setUser(data.session.user);
      setProfile(buildProfileFromUser(data.session.user));

      const claimResult = await coordinator.handleExplicitLogin(data.session);
      if (!claimResult.ok) {
        return { error: claimResult.error };
      }

      setProfile((prev) =>
        prev && prev.id === data.session.user.id
          ? { ...prev, rol: claimResult.user.role }
          : prev
      );
      return {};
    } else {
      // Demo login: sesión simulada solo en el cliente. No genera ni envía tokens;
      // los endpoints protegidos del backend seguirán requiriendo una sesión real.
      if (!email || !password) {
        return { error: 'Por favor ingresa correo y contraseña.' };
      }
      const demoProfile: UserProfile = {
        id: 'demo-usr-' + Math.random().toString(36).substring(2, 9),
        email,
        nombre: email.split('@')[0],
        rol: DISPLAY_ROLE,
      };
      localStorage.setItem(DEMO_PROFILE_KEY, JSON.stringify(demoProfile));
      setProfile(demoProfile);
      setUser({
        id: demoProfile.id,
        email: demoProfile.email,
        user_metadata: { nombre: demoProfile.nombre, rol: demoProfile.rol },
        app_metadata: {},
        aud: 'authenticated',
        created_at: new Date().toISOString(),
      } as User);
      return {};
    }
  };

  const signUp = async (params: SignUpParams): Promise<{ error?: string; message?: string }> => {
    const { email, password, nombre, telefono, rol = 'USUARIO' } = params;

    if (configured) {
      setSessionRevokedMessage(null);
      setBackendSyncError(null);
      coordinator.beginExplicitLogin();

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            nombre,
            telefono: telefono || '',
            // Solo una solicitud informativa: el backend asigna el rol real
            // (por defecto USUARIO) y nunca confía en este valor.
            rol_solicitado: rol,
          },
        },
      });

      if (error) {
        coordinator.cancelExplicitLogin();
        return { error: error.message };
      }

      if (data.user && !data.session) {
        coordinator.cancelExplicitLogin();
        return {
          message: 'Registro exitoso. Revisa tu correo electrónico para confirmar tu cuenta.',
        };
      }

      if (data.session) {
        sessionRef.current = data.session;
        setSession(data.session);
        setUser(data.session.user);
        setProfile(buildProfileFromUser(data.session.user));

        const claimResult = await coordinator.handleExplicitLogin(data.session);
        if (!claimResult.ok) {
          return { error: claimResult.error };
        }
        setProfile((prev) =>
          prev && prev.id === data.session!.user.id
            ? { ...prev, rol: claimResult.user.role }
            : prev
        );
      } else {
        coordinator.cancelExplicitLogin();
      }

      return { message: 'Cuenta creada e inicio de sesión exitoso.' };
    } else {
      // Demo register
      const demoProfile: UserProfile = {
        id: 'demo-usr-' + Math.random().toString(36).substring(2, 9),
        email,
        nombre,
        telefono,
        rol: DISPLAY_ROLE,
      };
      localStorage.setItem(DEMO_PROFILE_KEY, JSON.stringify(demoProfile));
      setProfile(demoProfile);
      setUser({
        id: demoProfile.id,
        email: demoProfile.email,
        user_metadata: { nombre: demoProfile.nombre, rol: demoProfile.rol, telefono: demoProfile.telefono },
        app_metadata: {},
        aud: 'authenticated',
        created_at: new Date().toISOString(),
      } as User);
      return { message: 'Registro demo exitoso en entorno local.' };
    }
  };

  const signOut = async (): Promise<void> => {
    setBackendSyncError(null);
    setSessionRevokedMessage(null);
    if (configured) {
      await coordinator.handleNormalLogout(sessionRef.current);
    } else {
      localStorage.removeItem(DEMO_PROFILE_KEY);
      localStorage.removeItem(LEGACY_DEMO_TOKEN_KEY);
      clearLocalAuthState();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        loading,
        isConfigured: configured,
        hasRealSession: configured && Boolean(session?.access_token),
        backendSyncError,
        sessionRevokedMessage,
        clearSessionRevokedMessage,
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe utilizarse dentro de un AuthProvider');
  }
  return context;
};
