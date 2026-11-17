import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../services/supabaseClient';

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
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (params: SignUpParams) => Promise<{ error?: string; message?: string }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const configured = useMemo(() => isSupabaseConfigured(), []);

  // Sincroniza el perfil derivado de user_metadata
  const buildProfileFromUser = useCallback((currentUser: User | null): UserProfile | null => {
    if (!currentUser) return null;
    const meta = currentUser.user_metadata || {};
    return {
      id: currentUser.id,
      email: currentUser.email || '',
      nombre: meta.nombre || meta.full_name || currentUser.email?.split('@')[0] || 'Usuario PETLINK',
      telefono: meta.telefono || '',
      rol: (meta.rol as RolUsuario) || 'USUARIO',
    };
  }, []);

  useEffect(() => {
    if (configured) {
      // 1. Obtener sesión activa al cargar
      supabase.auth.getSession().then(({ data: { session: currentSession } }) => {
        setSession(currentSession);
        setUser(currentSession?.user ?? null);
        setProfile(buildProfileFromUser(currentSession?.user ?? null));
        setLoading(false);
      });

      // 2. Suscribirse a cambios de estado de autenticación
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, newSession) => {
        setSession(newSession);
        setUser(newSession?.user ?? null);
        setProfile(buildProfileFromUser(newSession?.user ?? null));
        setLoading(false);
      });

      return () => {
        subscription.unsubscribe();
      };
    } else {
      // Modo demostrativo / local cuando no hay claves de Supabase en .env
      try {
        const storedProfile = localStorage.getItem('petlink_demo_profile');
        if (storedProfile) {
          const parsed: UserProfile = JSON.parse(storedProfile);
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
  }, [configured, buildProfileFromUser]);

  const signIn = async (email: string, password: string): Promise<{ error?: string }> => {
    if (configured) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        return { error: error.message };
      }
      return {};
    } else {
      // Demo login
      if (!email || !password) {
        return { error: 'Por favor ingresa correo y contraseña.' };
      }
      const demoProfile: UserProfile = {
        id: 'demo-usr-' + Math.random().toString(36).substring(2, 9),
        email,
        nombre: email.split('@')[0],
        rol: email.includes('admin') ? 'ADMINISTRADOR' : email.includes('rescatista') ? 'RESCATISTA' : 'USUARIO',
      };
      localStorage.setItem('petlink_demo_profile', JSON.stringify(demoProfile));
      localStorage.setItem('petlink_demo_token', 'demo-jwt-token-petlink-' + Date.now());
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
            rol,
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
        rol,
      };
      localStorage.setItem('petlink_demo_profile', JSON.stringify(demoProfile));
      localStorage.setItem('petlink_demo_token', 'demo-jwt-token-petlink-' + Date.now());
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
      localStorage.removeItem('petlink_demo_profile');
      localStorage.removeItem('petlink_demo_token');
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
