-- ============================================================================
-- PETLINK — Promover UNA cuenta existente a ADMINISTRADOR
-- ============================================================================
-- Uso: Supabase → SQL Editor. Ejecutar el PASO 1, revisar el resultado y
-- después ejecutar el PASO 2. Cambia solo la fila de ese correo.
--
-- Por qué así:
--   - La identidad vive en auth.users (Supabase Auth); el rol vive en
--     public.users.role y es lo único que el backend usa para autorizar
--     (JwtAuthGuard + RolesGuard). user_metadata nunca otorga permisos.
--   - Es una promoción puntual y auditable: no hay ninguna regla en el código
--     que otorgue privilegios por correo, ni crea ni duplica usuarios.
-- ============================================================================

-- PASO 1 — Verificar (solo lectura). Debe devolver EXACTAMENTE una fila con
-- vinculada_auth = true y correo_confirmado = true.
select u.id,
       u.email,
       u.role,
       u."isActive",
       (a.id is not null)                  as vinculada_auth,
       (a.email_confirmed_at is not null)  as correo_confirmado
from public.users u
left join auth.users a on a.id = u."supabaseUid"
where lower(u.email) = lower('guzdiego2005@gmail.com');

-- PASO 2 — Promover. Falla y no cambia nada si no hay exactamente una cuenta
-- activa, vinculada a Supabase Auth y con correo confirmado.
do $$
declare
  v_target_email constant text := 'guzdiego2005@gmail.com';
  v_count int;
  v_updated int;
begin
  select count(*) into v_count
  from public.users u
  join auth.users a on a.id = u."supabaseUid"
  where lower(u.email) = lower(v_target_email)
    and lower(a.email) = lower(v_target_email)
    and a.email_confirmed_at is not null
    and u."isActive";

  if v_count <> 1 then
    raise exception 'Se esperaba exactamente 1 cuenta activa y verificada para %, se encontraron %', v_target_email, v_count;
  end if;

  update public.users u
     set role = 'ADMINISTRADOR',
         "updatedAt" = now()
   where lower(u.email) = lower(v_target_email)
     and u.role <> 'ADMINISTRADOR';

  get diagnostics v_updated = row_count;
  raise notice 'Filas actualizadas: % (0 = ya era ADMINISTRADOR)', v_updated;
end $$;

-- PASO 3 — Comprobar
-- select email, role, "isActive" from public.users where lower(email) = lower('guzdiego2005@gmail.com');
--
-- Después: cerrar sesión en PETLINK y volver a entrar para que el frontend
-- reciba el rol nuevo (POST /auth/sync devuelve el rol desde PostgreSQL).
-- Para revertir: cambiar 'ADMINISTRADOR' por 'USUARIO' en el PASO 2.
