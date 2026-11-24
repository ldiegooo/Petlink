# Corrección de roles, refugios, rescatistas y administración (Sprint 3)

## Auditoría: problema → causa → corrección

| Problema | Causa identificada | Archivos | Corrección |
|---|---|---|---|
| Los refugios no se registran | **Las tablas del Sprint 3 no existen en PostgreSQL.** `schema.prisma` define `shelters`, `rescuer_requests`, `shelter_affiliations`, `adoption_pets`, etc., pero solo hay migración de `init_users`. Además el modal enviaba una evidencia falsa (`evidencias/comprobante_registro_inicial.pdf`) que el backend rechaza (400), y el frontend convertía cualquier error en un "éxito" falso | `prisma/migrations`, `RegisterShelterModal.tsx`, `sheltersService.ts` | Migración aditiva `20261124120000_sprint3_shelters_rescuers_adoptions`; subida real de evidencias a `evidencias-refugios/<uid>/`; errores visibles |
| Refugio predeterminado | `sheltersService.ts` devolvía `DEMO_SHELTER` / `DEMO_AFFILIATIONS` (con datos de personas ficticias) cuando la API fallaba o el usuario no tenía refugios; la portada usaba `INITIAL_ADOPTIONS` | `sheltersService.ts`, `App.tsx`, `AdoptionsSection.tsx` | Se eliminaron los datos demo del flujo de refugios; la portada solo muestra adopciones reales |
| Usuarios comunes "validan" refugios/rescatistas | Con los datos demo, cualquiera veía botones de aprobar/rechazar afiliaciones de un refugio que no era suyo. El backend sí protegía (`RolesGuard`, `ShelterOwnerGuard`) | `ShelterDashboard.tsx`, `sheltersService.ts` | El panel solo carga refugios propios desde PostgreSQL; las acciones dependen del backend |
| No hay experiencia de administrador | El backend tenía `/admin/shelters` y `/admin/rescuers`, pero no existía ninguna vista | — | Nuevo `components/admin/AdminPanel.tsx` (`/admin`) |
| «Quiero ser un rescatista» no funciona | El enlace del pie solo mostraba "disponible en fases siguientes"; no había formulario ni servicio | `Footer.tsx` | Nuevo `components/rescuers/RescuerPanel.tsx` (`/rescatistas`) + `rescuersService.ts` |
| «Soy un refugio» no funciona | Igual: enlace sin destino | `Footer.tsx` | Lleva al panel de refugio con el flujo de solicitud |
| Panel propio para refugios | Existía, pero mostraba el refugio demo | `ShelterDashboard.tsx` | Estados reales: sin refugio → solicitud; PENDIENTE/RECHAZADO/SUSPENDIDO con motivo; solo APROBADO publica mascotas |
| Vista para rescatistas | No existía | — | `RescuerPanel`: solicitudes, afiliaciones y solicitud de afiliación a refugios aprobados |
| Fotos de adopción | El modal enviaba una URL de Unsplash o `blob:` local; el backend exige `adopciones-mascotas/<uid>/<uuid>.<ext>` | `PublishAdoptionModal.tsx` | Subida real al bucket `adopciones-mascotas` |

**Modelo de roles (se respeta el existente):** roles globales `USUARIO`, `RESCATISTA`, `ADMINISTRADOR` en `public.users.role`. "Refugio" **no** es un rol global: es la entidad `Shelter` con dueño (`ownerId`) y afiliaciones. Cualquier usuario puede tener refugios; su panel aparece como "Mi refugio".

## Cambios

**Backend**
- `prisma/migrations/20261124120000_sprint3_shelters_rescuers_adoptions/migration.sql`: generada con `prisma migrate diff`. Solo crea tipos, tablas, índices y FKs; no toca `users`/`profiles`. Incluye los índices únicos parciales que el código espera (`rescuer_requests_one_active_per_user_idx`, `shelter_affiliations_one_open_per_pair_idx`).
- `GET /api/v1/shelters`: listado público de refugios `APROBADO` (sin evidencias ni dueño).
- `GET /api/v1/admin/shelters?status=`: listado administrativo por estado (solo ADMINISTRADOR).
- Pruebas `SH-11` y `SH-12` en `test/shelters/shelters.e2e-spec.ts`.
- `supabase/storage_refugios_rescatistas_adopciones.sql`: buckets `evidencias-refugios` (privado), `rescuers-ine` (privado), `adopciones-mascotas` (público) y políticas: cada usuario sube solo a su carpeta; los privados los leen su dueño o un ADMINISTRADOR activo.
- `supabase/promover_administrador.sql`: promoción puntual de una cuenta por correo, con verificación previa.

**Frontend**
- Nuevos: `components/admin/AdminPanel.tsx`, `components/rescuers/RescuerPanel.tsx`, `services/adminService.ts`, `services/rescuersService.ts`.
- `Navbar.tsx`: accesos por rol (Mi refugio, Ser rescatista/Panel rescatista, Administración solo para ADMINISTRADOR). Rutas `/rescatistas` y `/admin`.
- `sheltersService.ts`, `RegisterShelterModal.tsx`, `ShelterDashboard.tsx`, `PublishAdoptionModal.tsx`, `photoUploadService.ts`, `types/shelter.ts`, `Footer.tsx`, `App.tsx`, `AdoptionsSection.tsx`.

Ocultar botones es solo comodidad: todos los endpoints administrativos siguen protegidos por `JwtAuthGuard + RolesGuard` y responden 403 a quien no es ADMINISTRADOR.

## Resultados
- Backend: Jest unitario 138/138; E2E 176 aprobadas, 3 omitidas (ya estaban marcadas como `skip`); ESLint sin errores en archivos tocados; `npm run build` OK.
- Frontend: `tsc` y `npm run build` OK. Verificado en navegador sin sesión: no aparecen accesos de refugio/admin, `/admin` muestra "Acceso restringido", «Quiero ser un rescatista» abre su sección.
- **No probado con cuentas reales**: requiere aplicar la migración y los buckets.

## Pasos manuales (en este orden)
1. **Migración** (desde `backend/`, crea las tablas del Sprint 3; no borra datos):
   `npx prisma migrate deploy`
2. **Storage**: ejecutar `backend/supabase/storage_refugios_rescatistas_adopciones.sql` en Supabase → SQL Editor.
3. **Administrador**: ejecutar `backend/supabase/promover_administrador.sql` (PASO 1, revisar; luego PASO 2). Cerrar sesión y volver a entrar.
4. **Ver INE en el panel de admin**: el backend firma la URL con `SUPABASE_SERVICE_ROLE_KEY`; en `backend/.env` debe ser la clave real (hoy es un valor de relleno). Las evidencias de refugio no la necesitan.

## Pendiente (fuera de alcance / Sprint 4)
- Solicitudes de adopción (`AdoptionApplication`): el modelo existe pero no hay endpoints; el botón "Solicitar adopción" sigue marcado como prototipo del Sprint 4.
- El catálogo `/adopciones` aún usa datos locales marcados como "Vista demo" si el backend no responde.
