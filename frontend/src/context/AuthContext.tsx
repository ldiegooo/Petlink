import React, { createContext, useContext, useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../services/supabaseClient';
import { syncUserWithBackend } from '../services/authService';
import { describeApiError } from '../services/api';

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
  /** Error al dar de alta la cuenta en el backend de PETLINK (null si todo bien). */
  backendSyncError: string | null;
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
  const syncedUidRef = useRef<string | null>(null);

  const configured = useMemo(() => isSupabaseConfigured(), []);

  /**
   * Alta en public.users tras registrarse/iniciar sesión. Sin esto, la cuenta
   * existe en Supabase Auth pero el backend responde 403 "Usuario no registrado".
   * Se difiere con setTimeout para no llamar a Supabase dentro de onAuthStateChange.
   */
  const syncBackendUser = useCallback((currentSession: Session | null) => {
    if (!currentSession) {
      syncedUidRef.current = null;
      return;
    }
    if (syncedUidRef.current === currentSession.user.id) return;
    syncedUidRef.current = currentSession.user.id;

    setTimeout(() => {
      syncUserWithBackend(currentSession)
        .then((backendUser) => {
          setBackendSyncError(null);
          setProfile((prev) =>
            prev && prev.id === currentSession.user.id ? { ...prev, rol: backendUser.role } : prev
          );
        })
        .catch((err: unknown) => {
          syncedUidRef.current = null; // reintentar en el próximo evento de sesión
          const msg = describeApiError(
            err,
            'No se pudo completar el registro en el servidor de PETLINK. Intenta iniciar sesión de nuevo.'
          );
          console.warn('PETLINK: error al sincronizar el usuario con el backend:', msg);
          setBackendSyncError(`Registro incompleto en PETLINK: ${msg}`);
        });
    }, 0);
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

  useEffect(() => {
    // Nunca conservar tokens demo ficticios de versiones anteriores.
    localStorage.removeItem(LEGACY_DEMO_TOKEN_KEY);

    if (configured) {
      // 1. Obtener sesión activa al cargar
      supabase.auth.getSession().then(({ data: { session: currentSession } }) => {
        setSession(currentSession);
        setUser(currentSession?.user ?? null);
        setProfile((prev) => {
          const next = buildProfileFromUser(currentSession?.user ?? null);
          // Conservar el rol ya confirmado por el backend al refrescar el token.
          return next && prev?.id === next.id ? { ...next, rol: prev.rol } : next;
        });
        setLoading(false);
        syncBackendUser(currentSession);
      });

      // 2. Suscribirse a cambios de estado de autenticación
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, newSession) => {
        setSession(newSession);
        setUser(newSession?.user ?? null);
        setProfile((prev) => {
          const next = buildProfileFromUser(newSession?.user ?? null);
          // Conservar el rol ya confirmado por el backend al refrescar el token.
          return next && prev?.id === next.id ? { ...next, rol: prev.rol } : next;
        });
        setLoading(false);
        syncBackendUser(newSession);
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
  }, [configured, buildProfileFromUser, syncBackendUser]);

  const signIn = async (email: string, password: string): Promise<{ error?: string }> => {
    if (configured) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        return { error: error.message };
      }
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
        return { error: error.message };
      }

      if (data.user && !data.session) {
        return {
          message: 'Registro exitoso. Revisa tu correo electrónico para confirmar tu cuenta.',
        };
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
    if (configured) {
      await supabase.auth.signOut();
    } else {
      localStorage.removeItem(DEMO_PROFILE_KEY);
      localStorage.removeItem(LEGACY_DEMO_TOKEN_KEY);
      setProfile(null);
      setUser(null);
      setSession(null);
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
