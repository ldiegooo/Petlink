-- ============================================================================
-- PETLINK — Supabase Storage para fotografías de reportes de mascotas
-- ============================================================================
-- Ejecutar UNA vez en Supabase → SQL Editor. No modifica datos existentes.
--
-- Bucket `reportes-mascotas`:
--   - Público para LECTURA (las fotos se muestran en las fichas sin sesión).
--   - Solo imágenes JPEG/PNG/WebP de hasta 5 MB.
--   - Cada usuario autenticado solo puede subir/borrar dentro de su carpeta
--     `<auth.uid()>/...`. No puede escribir en carpetas de otros.
-- El backend además rechaza reportes cuyas fotos no estén en
-- `<SUPABASE_URL>/storage/v1/object/public/reportes-mascotas/<su uid>/`.
-- ============================================================================

begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'reportes-mascotas',
  'reportes-mascotas',
  true,
  5242880, -- 5 MB
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "reportes_mascotas_insert_propia_carpeta" on storage.objects;
create policy "reportes_mascotas_insert_propia_carpeta"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'reportes-mascotas'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "reportes_mascotas_delete_propia_carpeta" on storage.objects;
create policy "reportes_mascotas_delete_propia_carpeta"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'reportes-mascotas'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

commit;

-- Verificación (opcional):
-- select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'reportes-mascotas';
-- select policyname, cmd from pg_policies where tablename = 'objects' and policyname like 'reportes_mascotas%';
