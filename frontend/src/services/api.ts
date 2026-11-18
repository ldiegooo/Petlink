import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { supabase, isSupabaseConfigured } from './supabaseClient';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1';

export const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

// Interceptor de peticiones: inyecta automáticamente el token Bearer JWT
api.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    try {
      if (isSupabaseConfigured()) {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (token && config.headers) {
          config.headers.Authorization = `Bearer ${token}`;
        }
      } else {
        // Modo demo/fallback local si Supabase aún no está conectado en el entorno
        const localToken = localStorage.getItem('petlink_demo_token');
        if (localToken && config.headers) {
          config.headers.Authorization = `Bearer ${localToken}`;
        }
      }
    } catch (err) {
      console.warn('PETLINK API Client: no se pudo recuperar el token de autorización:', err);
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Interceptor de respuestas: captura centralizada de errores HTTP
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      const { status } = error.response;
      if (status === 401) {
        console.warn('PETLINK API Client: Petición no autorizada (401). El token puede haber expirado.');
      } else if (status === 403) {
        console.warn('PETLINK API Client: Acceso prohibido (403). Permisos insuficientes.');
      }
    }
    return Promise.reject(error);
  }
);

export default api;
