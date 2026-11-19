-- ============================================================================
-- PETLINK — Corrección del error "Database error saving new user" al registrarse
-- ============================================================================
-- Causa: el trigger heredado `trg_crear_perfil_usuario` (sobre auth.users)
-- llama a public.crear_perfil_usuario(), que inserta en `public.usuarios`.
-- Esa tabla ya no existe: la migración Prisma `init_users` creó `public.users`
-- y `public.profiles`. Cada INSERT en auth.users (registro) falla y Supabase
-- Auth responde "Database error saving new user".
--
-- Solución: eliminar el trigger y la función obsoletos. El alta en
-- public.users + public.profiles ahora la hace el backend (POST /api/v1/auth/sync)
-- al iniciar sesión, con rol USUARIO y sin confiar en datos del cliente.
--
-- Ejecutar UNA vez en Supabase → SQL Editor. No borra datos.
-- ============================================================================

-- 1) (Opcional) Confirmar el diagnóstico antes de corregir:
--    debe listar trg_crear_perfil_usuario y devolver NULL para public.usuarios.
-- select tgname from pg_trigger where tgrelid = 'auth.users'::regclass and not tgisinternal;
-- select to_regclass('public.usuarios');

-- 2) Corrección
begin;
drop trigger if exists trg_crear_perfil_usuario on auth.users;
drop function if exists public.crear_perfil_usuario();
commit;
