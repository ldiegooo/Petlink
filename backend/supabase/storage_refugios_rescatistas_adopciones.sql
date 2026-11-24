-- ============================================================================
-- PETLINK — Supabase Storage para refugios, rescatistas y adopciones (Sprint 3)
-- ============================================================================
-- Ejecutar UNA vez en Supabase → SQL Editor. No modifica datos existentes.
-- Requiere que ya exista la migración Prisma del Sprint 3 (tabla public.users).
--
-- Buckets que espera el backend (ver *.policy.ts):
--   evidencias-refugios  PRIVADO  evidencias del registro de refugio (pdf/jpg/png/webp, 10 MB)
--   rescuers-ine         PRIVADO  INE de la solicitud de rescatista  (pdf/jpg/png/webp, 10 MB)
--   adopciones-mascotas  PÚBLICO  fotos de mascotas en adopción     (jpg/png/webp, 5 MB)
--
-- Reglas:
--   - Cada usuario solo sube/borra dentro de su carpeta `<auth.uid()>/...`.
--   - Los archivos privados solo los puede leer su dueño o un ADMINISTRADOR
--     activo (rol tomado de public.users, nunca del cliente).
-- ============================================================================

begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('evidencias-refugios', 'evidencias-refugios', false, 10485760,
   array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
  ('rescuers-ine', 'rescuers-ine', false, 10485760,
   array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
  ('adopciones-mascotas', 'adopciones-mascotas', true, 5242880,
   array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ¿El usuario autenticado es ADMINISTRADOR activo en PETLINK?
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

-- Subir a la carpeta propia (los tres buckets)
drop policy if exists "petlink_s3_insert_propia_carpeta" on storage.objects;
create policy "petlink_s3_insert_propia_carpeta"
  on storage.objects for insert to authenticated
  with check (
    bucket_id in ('evidencias-refugios', 'rescuers-ine', 'adopciones-mascotas')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Borrar de la carpeta propia (limpieza si el envío falla)
drop policy if exists "petlink_s3_delete_propia_carpeta" on storage.objects;
create policy "petlink_s3_delete_propia_carpeta"
  on storage.objects for delete to authenticated
  using (
    bucket_id in ('evidencias-refugios', 'rescuers-ine', 'adopciones-mascotas')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Leer archivos privados: su dueño o un ADMINISTRADOR (para revisar solicitudes)
drop policy if exists "petlink_s3_select_privados" on storage.objects;
create policy "petlink_s3_select_privados"
  on storage.objects for select to authenticated
  using (
    bucket_id in ('evidencias-refugios', 'rescuers-ine')
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.petlink_is_admin())
    )
  );

commit;

-- Verificación (opcional):
-- select id, public, file_size_limit, allowed_mime_types from storage.buckets order by id;
-- select policyname, cmd from pg_policies where schemaname = 'storage' and policyname like 'petlink_s3%';
