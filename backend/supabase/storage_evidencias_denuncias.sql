-- ============================================================================
-- PETLINK — Supabase Storage privado para evidencias de denuncias (Sprint 4)
-- ============================================================================
-- Ejecutar UNA vez en Supabase → SQL Editor. No modifica ni elimina datos existentes.
-- Requiere que ya exista la tabla `public.users` (migraciones Prisma).
--
-- Bucket que espera el backend (`backend/src/reports/moderation-evidence.policy.ts`)
-- y el servicio frontend (`frontend/src/services/photoUploadService.ts`):
--   evidencias-denuncias  PRIVADO (`public = false`)
--   Evidencias confidenciales de denuncias de maltrato animal (`reportes_maltrato`)
--   y denuncias por retiro indebido (`denuncias_retiro_indebido`, RB-26).
--   Tipos permitidos: PDF, JPEG, PNG y WebP (límite de bucket: 10 MB; frontend limita imágenes a 5 MB).
--
-- Reglas de seguridad (RLS sobre `storage.objects`):
--   - Sin acceso anónimo ni URLs públicas (`/storage/v1/object/public/` deshabilitado).
--   - `INSERT`: usuario autenticado únicamente dentro de su carpeta `<auth.uid()>/<uuid>.<ext>`.
--   - `DELETE`: usuario autenticado únicamente sobre su propia carpeta `<auth.uid()>/...`
--     (limpieza ante fallo en el envío del formulario).
--   - `SELECT`: restringido exclusivamente al propietario del archivo (`<auth.uid()>`)
--     o a un usuario con rol global `ADMINISTRADOR` activo en `public.users`
--     mediante `public.petlink_is_admin()`, permitiendo generar URLs firmadas
--     de corta duración (60 s) para moderación administrativa.
--   - Sin política `UPDATE`: los objetos de evidencia son inmutables una vez cargados.
-- ============================================================================

begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'evidencias-denuncias',
  'evidencias-denuncias',
  false,
  10485760, -- 10 MB
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Función auxiliar idempotente: verifica rol ADMINISTRADOR activo en `public.users`
-- (misma definición y convención que `storage_refugios_rescatistas_adopciones.sql`).
create or replace function public.petlink_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.users u
    where u."supabaseUid" = auth.uid()
      and u.role = 'ADMINISTRADOR'
      and u."isActive"
  );
$$;
revoke all on function public.petlink_is_admin() from public;
grant execute on function public.petlink_is_admin() to authenticated;

-- Subir evidencias únicamente dentro de la carpeta propia `<auth.uid()>/...`
drop policy if exists "evidencias_denuncias_insert_propia_carpeta" on storage.objects;
create policy "evidencias_denuncias_insert_propia_carpeta"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'evidencias-denuncias'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Borrar evidencias únicamente de la carpeta propia (limpieza ante error de envío)
drop policy if exists "evidencias_denuncias_delete_propia_carpeta" on storage.objects;
create policy "evidencias_denuncias_delete_propia_carpeta"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'evidencias-denuncias'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Lectura privada (incluyendo generación de URLs firmadas): dueño del objeto o ADMINISTRADOR activo
drop policy if exists "evidencias_denuncias_select_privados" on storage.objects;
create policy "evidencias_denuncias_select_privados"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'evidencias-denuncias'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.petlink_is_admin())
    )
  );

commit;

-- Verificación manual posterior en Supabase (opcional, no ejecutar automáticamente):
-- select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'evidencias-denuncias';
-- select policyname, cmd from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like 'evidencias_denuncias%';
