# Corrección de autenticación Supabase JWT y modo demo

## Problema
- El guard buscaba `JWT_SECRET` (no existe) y usaba un secreto de prueba como respaldo; solo verificaba HS256.
- El proyecto Supabase firma los tokens con **ES256 (claves asimétricas, JWKS)**, no con el secreto HS256 heredado. Por eso los tokens reales eran rechazados (401).
- Los roles se leían del token y la validación de usuario aceptaba cualquier UUID o IDs `usr-`/`test-` sin consultar PostgreSQL.
- El modo demo enviaba `demo-jwt-token-petlink-*` al backend y asignaba ADMINISTRADOR/RESCATISTA según el correo.

## Cambios
**Backend (`backend/src/auth/`, nuevo)**
- `supabase-jwt.verifier.ts`: verifica firma ES256/RS256 con el JWKS de `<SUPABASE_URL>/auth/v1/.well-known/jwks.json` (caché y rotación de claves), `exp`, `iss`, `aud = authenticated`, `role = authenticated`, `sub` UUID. Rechaza HS256 y `alg:none`. Sin secretos de respaldo: si `SUPABASE_URL` falta o es inválida → 503.
- `jwt-auth.guard.ts`: tras verificar el token busca el usuario en `public.users` por `supabaseUid`. No registrado o inactivo → 403. El rol sale **solo** de PostgreSQL.
- `roles.guard.ts`: decorador `@Roles(...)` + `RolesGuard`.
- `auth.controller.ts`: `GET /api/v1/auth/me` (solo lectura) para comprobar un token.
- **Registro (alta en `public.users`)**: `POST /api/v1/auth/sync` + `auth.service.ts` + `supabase-token.guard.ts`. Antes no existía ningún alta: la cuenta se creaba en Supabase Auth pero nunca en `public.users`, así que todo usuario nuevo recibía 403 "Usuario no registrado en PETLINK". Ahora el alta es idempotente, crea `users` + `profiles` en una sola transacción, el rol siempre es USUARIO al crear (nunca se toma del cliente), no sobrescribe el rol de cuentas existentes, y responde 409 si el correo ya pertenece a otra cuenta.
- `reports/guards/jwt-auth.guard.ts` ahora reexporta el guard nuevo; `user-cross-validation.service.ts` consulta Prisma.
- Dependencia nueva: `jose@5.10.0` (verificación JWKS; v5 compatible con CommonJS).

**Frontend**
- `AuthContext.tsx`: el modo demo ya no genera tokens ni roles privilegiados; el rol de registro se guarda como `rol_solicitado` (informativo).
- `api.ts`: solo envía el `access_token` de una sesión real de Supabase.
- `authService.ts` (nuevo) y `AuthContext.tsx`: al haber sesión real (registro con sesión o primer inicio de sesión tras confirmar el correo) se llama a `/auth/sync` y se muestra el rol que devuelve el backend. Si falla, `App.tsx` muestra el aviso.
- `reportsService.ts` / `ReportModal.tsx`: sin sesión real no se llama al endpoint protegido.

**Pruebas**: helpers firman tokens ES256 con un JWKS local; las suites usan los guards reales. Nuevas suites `test/auth/supabase-jwt.e2e-spec.ts` y `test/auth/register-sync.e2e-spec.ts` (registro).

## Resultados
- Jest unitario: 46/46. E2E: 89/90 (`test/app.e2e-spec.ts` ya fallaba antes: usa `PORT=0` y la validación exige ≥ 1).
- `tsc`, ESLint en archivos nuevos y builds de backend y frontend: OK.

## Error "Database error saving new user" (registro)
En Supabase existe un trigger heredado `trg_crear_perfil_usuario` sobre `auth.users` que inserta en `public.usuarios`, tabla que ya no existe (la migración Prisma creó `users` y `profiles`). Por eso **todo registro falla** dentro de la base de datos. No se modificó la base: la corrección está en `backend/supabase/fix_registro_trigger.sql` y hay que ejecutarla manualmente (paso 0).

## Interfaz
- `ReportModal.tsx`, `DetailModal.tsx` y `AuthModal.tsx`: en pantallas bajas (laptop) el encabezado del modal quedaba cortado arriba y no se podía alcanzar con scroll (centrado con `items-center` + `overflow`). Ahora el modal se centra con `m-auto`: si cabe queda centrado y si no, empieza arriba y hace scroll completo. Verificado en 1366×680 y en móvil.
- **Fotos de reportes (Supabase Storage):** antes el selector solo guardaba el nombre del archivo y se enviaba `fotos: []`. Ahora:
  - `frontend/src/services/photoUploadService.ts` (nuevo): valida JPG/PNG/WebP ≤ 5 MB y sube la foto al bucket `reportes-mascotas` en `<uid>/<uuid>.<ext>` con la sesión del usuario.
  - `ReportModal.tsx`: vista previa, mensajes de error, sube la foto al publicar y la borra si el reporte no se guarda.
  - Backend `src/reports/report-photos.policy.ts` + `reports.controller.ts`: solo acepta URLs de ese bucket dentro de la carpeta del propio usuario (rechaza enlaces externos, fotos de otros usuarios, otras extensiones); máximo 5 fotos.
  - SQL del bucket y políticas: `backend/supabase/storage_fotos_reportes.sql` (paso 0b).
  - Pruebas: `test/reports/report-photos.e2e-spec.ts`.

## Pasos pendientes
0b. **Ejecutar `backend/supabase/storage_fotos_reportes.sql` en Supabase → SQL Editor** (crea el bucket público `reportes-mascotas` y sus políticas). Sin esto, al publicar con foto aparece "El almacenamiento de fotos no está configurado".
0. **Ejecutar `backend/supabase/fix_registro_trigger.sql` en Supabase → SQL Editor** (elimina el trigger y la función obsoletos; no borra datos). Sin esto el registro sigue fallando.
1. `npm install` en `backend/` y `frontend/` (no se incluyen `node_modules` ni `dist`).
2. En `backend/.env`, `SUPABASE_URL` todavía tiene `[PROJECT_REF]`: poner `https://<ref>.supabase.co` (el mismo que `VITE_SUPABASE_URL`).
3. El alta en `public.users` ya es automática al iniciar sesión (`POST /auth/sync`), sin migraciones. Para dar rol RESCATISTA o ADMINISTRADOR hay que cambiarlo directamente en la BD; el cliente no puede asignárselo. Si Supabase exige confirmar el correo, el alta ocurre en el primer inicio de sesión después de confirmarlo.
4. Probar con un token real: iniciar sesión en el frontend, copiar el `access_token` y ejecutar
   `curl -H "Authorization: Bearer <token>" http://localhost:3000/api/v1/auth/me` → 200 con el rol de la BD; si se altera el token → 401.
5. `backend/.env.example` tenía una URI real de MongoDB con contraseña (sin commit); se restauró el marcador. Se recomienda rotar esa contraseña.
