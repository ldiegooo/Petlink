# BACKLOG ATÓMICO — ETAPA 1: VACACIONES (SEMANAS 1–8 · PLAN A)

**Alcance:** Fases **F0, F1, F2 y F3** (15 tareas atómicas diseñadas para 1 capa / 1 módulo por enviada, equipo de 1–2 personas).  
**Documentos rectores:** [`AGENTS.md`](../AGENTS.md), [`PLAN.md`](../PLAN.md) y ERS Consolidado v2.2 (`docs/PETLINK_ERS_Final.docx`).  
**Regla de ejecución:** Ejecutar **un solo ID de tarea por sesión**, respetar todas las pruebas existentes (`backend/` 229 unitarias y `frontend/` 40 unitarias), registrar el cierre en [`docs/BITACORA_INVESTIGACION.md`](./BITACORA_INVESTIGACION.md) y entregar el comando `git commit -m "<Commit exacto>"`.

---

## FASE 0 — Cierre Portal Web y Despliegue Base (Semanas 1–2)

### `F0-01` — Corrección quirúrgica de estilos Tailwind v3, navegación y modales en Portal Web
- **Estado:** `[x] Completada`
- **Responsable / Nivel Antigravity:** `Antigravity MEDIUM`
- **Depende de:** Línea base Sprint 4
- **Commit exacto:** `fix(frontend): [F0-01] corregir estilos tailwind v3, navegacion y modales`
- **Siguiente ID:** `F0-02`
- **Trazabilidad ERS:** `RNF-04`, `RNF-08` (usabilidad, claridad de interfaz y compatibilidad escritorio/móvil)
- **Objetivo en español simple:** Eliminar clases incompatibles con Tailwind CSS v3.4, retirar botones sin funcionalidad real y garantizar navegación limpia y scroll correcto en todos los modales del portal web.
- **Archivos / Carpetas reales a tocar:**
  - `frontend/tailwind.config.js` *(nota verificada: ya define `petlink.green.300` y `petlink.green.400`; confirmar integridad y ausencia de tokens faltantes)*
  - `frontend/src/components/layout/Navbar.tsx`
  - `frontend/src/components/layout/Footer.tsx`
  - `frontend/src/components/modals/` (`ReportModal.tsx`, `DetailModal.tsx`, `AuthModal.tsx`, `AdoptionApplicationModal.tsx`, `AdoptionDetailModal.tsx`, `DonationModal.tsx`, `SightingModal.tsx`, `LegalInfoModal.tsx`)
  - `frontend/src/components/` (búsqueda puntual de clases incompatibles con Tailwind v3)
- **Subtareas paso a paso:**
  1. Buscar en `frontend/src/` todas las ocurrencias de utilidades incompatibles con Tailwind v3.4 (`shadow-xs`, `backdrop-blur-xs`, `border-current/20`, `w-13`, `h-13`) y sustituirlas por equivalentes válidos de Tailwind v3.4.
  2. Verificar en `frontend/tailwind.config.js` que la escala `petlink.green` (`50`..`950`, incluyendo `300` y `400`) se mantenga consistente con las clases usadas en componentes.
  3. Auditar `Navbar.tsx` y `Footer.tsx` para corregir enlaces rotos y retirar botones o accesos *placeholder* que no ejecuten acciones reales (sin usar `window.alert`/`prompt`/`confirm`).
  4. Revisar todos los modales en `frontend/src/components/modals/` para garantizar scroll vertical completo en pantallas bajas (ej. 1366×680 y móvil) y botones de cierre/acción siempre visibles y accesibles.
- **Criterio de aceptación (Definición de Hecho):**
  - Cero clases inválidas de Tailwind v4 en `frontend/src/`.
  - Cero botones *placeholder* o enlaces muertos en `Navbar.tsx` y `Footer.tsx`.
  - Todos los modales muestran su encabezado y botones de acción con scroll correcto.
  - Compilación TypeScript/Vite y las 40 pruebas unitarias de `frontend/` pasan en verde.
- **Comandos de verificación obligatorios:**
  ```powershell
  npm --prefix frontend run build
  npm --prefix frontend test
  ```

---

### `F0-02` — Migraciones Prisma en Supabase, auditoría de Storage, índices MongoDB y build Docker
- **Estado:** `[x] Completada`
- **Responsable / Nivel Antigravity:** `Manual` (con apoyo de verificación en solo lectura)
- **Depende de:** `F0-01`
- **Commit exacto:** `docs(plan): [F0-02] validar migraciones prisma, storage, mongo y docker`
- **Siguiente ID:** `F0-03`
- **Trazabilidad ERS:** `RNF-01`, `RNF-10`, `RNF-11`, `AGENTS.md` Sec. 6 y 7
- **Objetivo en español simple:** Aplicar las migraciones pendientes de PostgreSQL en Supabase, comprobar los buckets de archivos y los 22 índices existentes en MongoDB Atlas sin alterar colecciones, y validar la imagen Docker del backend.
- **Archivos / Carpetas reales a tocar:**
  - `backend/prisma/schema.prisma` *(solo lectura / validación)*
  - `backend/prisma/migrations/20261201154500_sprint4_sessions_user_audit_backups/migration.sql` *(aplicación en Supabase)*
  - `backend/supabase/storage_fotos_reportes.sql` y `backend/supabase/storage_refugios_rescatistas_adopciones.sql` *(auditoría de buckets `reportes-mascotas`, `adopciones-mascotas`, `evidencias-refugios`, `rescuers-ine`)*
  - `docs/Petlink_Mongo.md` *(referencia de los 22 índices y 5 colecciones)*
  - `backend/Dockerfile` *(prueba de construcción local)*
- **Subtareas paso a paso:**
  1. Ejecutar `npx prisma migrate status` y `npx prisma migrate deploy` desde `backend/` contra PostgreSQL de Supabase verificando que las 4 migraciones (incluida `20261201154500_sprint4_sessions_user_audit_backups`) queden aplicadas sin pérdida de datos.
  2. Auditar en Supabase Storage la existencia y políticas RLS de los buckets `reportes-mascotas` y `adopciones-mascotas` (además de los privados existentes).
  3. Ejecutar los comandos de solo lectura de la Sección 7 de `docs/Petlink_Mongo.md` en `petlink_mongo` para verificar las 5 colecciones y los 22 índices válidos **sin recrear ni eliminar ninguna colección o índice**.
  4. Ejecutar una prueba real de `docker build` sobre `backend/Dockerfile` verificando que el contenedor construye y arranca correctamente.
- **Criterio de aceptación (Definición de Hecho):**
  - `prisma migrate status` reporta esquema sincronizado sin migraciones pendientes.
  - Buckets `reportes-mascotas` y `adopciones-mascotas` operativos con sus políticas.
  - Los 22 índices de `petlink_mongo` reportan `valid: true` y cero errores.
  - `docker build` en `backend/` finaliza con código de salida 0.
- **Comandos de verificación obligatorios:**
  ```powershell
  npm --prefix backend run prisma:validate
  npx --prefix backend prisma migrate status
  docker build -t petlink-backend:verify ./backend
  ```

---

### `F0-03` — Despliegue coordinado (Render + Vercel/Netlify + Supabase Auth Redirect URLs)
- **Estado:** `[x] Completada`
- **Responsable / Nivel Antigravity:** `Manual`
- **Depende de:** `F0-02`
- **Commit exacto:** `docs(plan): [F0-03] confirmar despliegue en render, vercel y supabase auth`
- **Siguiente ID:** `F0-04`
- **Trazabilidad ERS:** `RNF-01`, `RNF-02`, `RNF-07`, `RB-06`
- **Objetivo en español simple:** Publicar el backend en Render y el portal web en Vercel o Netlify con variables de entorno seguras, CORS estricto y URLs de retorno válidas para Supabase Auth y Mercado Pago.
- **Archivos / Carpetas reales a tocar:**
  - Configuración en paneles de **Render**, **Vercel/Netlify** y **Supabase Auth** *(no subir `.env` ni secretos al repositorio)*.
  - `docs/BITACORA_INVESTIGACION.md` *(documentar URLs públicas no sensibles y postura sobre `BACKUP_STORAGE_DIR` en disco efímero de Render)*.
- **Subtareas paso a paso:**
  1. Configurar servicio web del `backend/` en Render definiendo:
     - `FRONTEND_URL` con **un solo origen HTTPS exacto y sin comas** (requisito crítico para `back_urls` de Mercado Pago).
     - `BACKEND_URL` con la URL HTTPS pública de Render (requisito para webhooks de Mercado Pago).
     - Variables de Supabase, PostgreSQL, MongoDB Atlas, CORS y Mercado Pago Sandbox sin exponer secretos en logs.
     - Documentar en `docs/BITACORA_INVESTIGACION.md` la postura temporal de `BACKUP_STORAGE_DIR` en Render (disco efímero hasta `F4-02`).
  2. Desplegar `frontend/` en Vercel o Netlify apuntando `VITE_API_URL` al backend HTTPS de Render y asegurando *rewrites* SPA para rutas internas (`/admin`, `/adopciones`, `/denuncias`, `/rescatistas`).
  3. Registrar la URL productiva del portal web en **Supabase Auth → URL Configuration → Redirect URLs**.
- **Criterio de aceptación (Definición de Hecho):**
  - `GET https://<backend-render>/api/v1/health` responde HTTP 200 OK.
  - Portal web carga por HTTPS sin errores de CORS ni contenido mixto.
  - Inicio de sesión con Supabase Auth redirige correctamente al portal desplegado.
- **Comandos de verificación obligatorios:**
  ```powershell
  curl.exe -i https://<tu-backend-render>/api/v1/health
  ```

---

### `F0-04` — QA en vivo del entorno desplegado (Sesión única, SPA, Adopciones, Mercado Pago y Denuncias)
- **Estado:** `[x] Completada`
- **Responsable / Nivel Antigravity:** `Manual`
- **Depende de:** `F0-03`
- **Commit exacto:** `docs(qa): [F0-04] registrar qa en vivo del entorno desplegado`
- **Siguiente ID:** `F1-01`
- **Trazabilidad ERS:** `RF-05`, `RF-08`, `RF-16`, `RF-17`, `RF-22`, `RF-30`, `RB-06`, `RNF-01`, `RNF-02`
- **Objetivo en español simple:** Validar de extremo a extremo los flujos críticos del portal desplegado en condiciones reales de red y registrar evidencia de cierre de la Fase 0.
- **Archivos / Carpetas reales a tocar:**
  - `docs/BITACORA_INVESTIGACION.md` *(registro de evidencias y resultados de QA)*
- **Subtareas paso a paso:**
  1. Verificar `GET /api/v1/health` en producción.
  2. Probar **sesión única** abriendo la misma cuenta en 2 navegadores distintos y comprobando que la sesión anterior se revoca (`401 SESSION_REVOKED`).
  3. Probar recarga con `F5` directamente sobre las rutas SPA `/admin`, `/adopciones` y `/denuncias` verificando que no arrojan `404`.
  4. Ejecutar un flujo completo de **solicitud de adopción** (`S4-09`) con cuentas de prueba controladas (sin dejar datos ficticios residuales).
  5. Ejecutar una donación de prueba en **Mercado Pago Sandbox** (`S4-11`, `RB-06`) verificando conciliación real vía webhook en el backend.
  6. Verificar el flujo de **denuncias** (`S4-10`) y confirmar que no existen errores silenciosos en consola ni red.
- **Criterio de aceptación (Definición de Hecho):**
  - Los 6 escenarios de QA en vivo pasan con evidencia registrada en `docs/BITACORA_INVESTIGACION.md`.
  - Fase 0 marcada como completada en `PLAN.md`.
- **Comandos de verificación obligatorios:**
  ```powershell
  npm --prefix backend test
  npm --prefix frontend test
  ```

---

## FASE 1 — Base Móvil con Expo (Semanas 3–4)

### `F1-01` — Inicialización de `mobile/` con Expo (React Native + TypeScript)
- **Estado:** `[x] Completada`
- **Responsable / Nivel Antigravity:** `Antigravity MEDIUM`
- **Depende de:** `F0-04`
- **Commit exacto:** `feat(mobile): [F1-01] inicializar app expo typescript y estructura base`
- **Siguiente ID:** `F1-02`
- **Trazabilidad ERS:** `RNF-08`, `AGENTS.md` Sec. 6 y Sec. 12
- **Objetivo en español simple:** Crear la base limpia y modular de la aplicación móvil en `mobile/` con Expo + TypeScript, plantilla de variables de entorno sin secretos y reglas de `.gitignore`.
- **Archivos / Carpetas reales a tocar:**
  - `mobile/` `[NUEVO]` (`package.json`, `tsconfig.json`, `app.json`, `App.tsx`, `.env.example`)
  - `mobile/src/screens/` `[NUEVO]`
  - `mobile/src/components/` `[NUEVO]`
  - `mobile/src/services/` `[NUEVO]`
  - `mobile/src/navigation/` `[NUEVO]`
  - `mobile/src/context/` `[NUEVO]`
  - `mobile/src/types/` `[NUEVO]`
  - `.gitignore` *(agregar exclusiones seguras de `mobile/.env`, `mobile/.expo/`, `mobile/node_modules/`)*
- **Subtareas paso a paso:**
  1. Inicializar proyecto Expo con plantilla TypeScript en `mobile/`.
  2. Crear la estructura de carpetas `src/screens`, `src/components`, `src/services`, `src/navigation`, `src/context` y `src/types`.
  3. Crear `mobile/.env.example` documentando únicamente nombres de variables `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY` (sin secretos reales).
  4. Actualizar `.gitignore` raíz para ignorar `mobile/.env`, `mobile/.expo/`, `mobile/dist/` y artefactos nativos temporales.
- **Criterio de aceptación (Definición de Hecho):**
  - `mobile/` compila sin errores de TypeScript (`npx tsc --noEmit`).
  - La aplicación abre una pantalla base funcional en Expo Go / emulador.
  - Ningún secreto o archivo `.env` aparece rastreado en `git status`.
- **Comandos de verificación obligatorios:**
  ```powershell
  npx --prefix mobile tsc --noEmit
  npm --prefix backend test
  npm --prefix frontend test
  ```

---

### `F1-02` — Autenticación móvil con Supabase Auth y sesión única contra el backend
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Antigravity HIGH`
- **Depende de:** `F1-01`
- **Commit exacto:** `feat(mobile): [F1-02] implementar autenticacion supabase y sesion unica`
- **Siguiente ID:** `F1-03`
- **Trazabilidad ERS:** `RF-01`, `RF-02`, `RNF-01`, `RNF-04`
- **Objetivo en español simple:** Implementar registro, inicio y cierre de sesión seguros en `mobile/` usando Supabase Auth y sincronizando la sesión única con el backend real en Render.
- **Archivos / Carpetas reales a tocar:**
  - `mobile/src/services/supabaseClient.ts` `[NUEVO]`
  - `mobile/src/services/authService.ts` `[NUEVO]`
  - `mobile/src/context/AuthContext.tsx` `[NUEVO]`
  - `mobile/src/screens/LoginScreen.tsx` `[NUEVO]`
  - `mobile/src/screens/RegisterScreen.tsx` `[NUEVO]`
  - `mobile/src/navigation/RootNavigator.tsx` `[NUEVO]`
  - *Referencia solo lectura en backend:* `backend/src/auth/auth.controller.ts` (rutas reales verificadas: **`POST /api/v1/auth/sync`**, **`GET /api/v1/auth/me`** y **`POST /api/v1/auth/logout`**).
- **Subtareas paso a paso:**
  1. Configurar cliente Supabase en `mobile/` con almacenamiento persistente seguro (`expo-secure-store` o adaptador seguro compatible con `AsyncStorage`).
  2. Construir `LoginScreen.tsx` y `RegisterScreen.tsx` respetando **RF-01**: solicitar únicamente nombre, apellidos, correo, contraseña y teléfono opcional (**prohibido pedir INE, domicilio exacto o fecha de nacimiento en registro general**).
  3. Integrar `AuthContext.tsx` llamando a `POST /api/v1/auth/sync` tras autenticar con Supabase para registrar la sesión única en PostgreSQL y resolver el rol global (`USUARIO`, `RESCATISTA`, `ADMINISTRADOR`) desde el servidor.
  4. Al cerrar sesión, invocar `POST /api/v1/auth/logout` antes de cerrar la sesión local de Supabase.
- **Criterio de aceptación (Definición de Hecho):**
  - Un usuario puede registrarse, iniciar sesión y cerrar sesión contra el backend desplegado en Render.
  - Al iniciar sesión en un segundo dispositivo/navegador, la sesión previa recibe revocación limpia.
  - El formulario de registro general no solicita INE, domicilio ni fecha de nacimiento.
- **Comandos de verificación obligatorios:**
  ```powershell
  npx --prefix mobile tsc --noEmit
  npm --prefix backend test
  ```

---

### `F1-03` — Cliente HTTP centralizado, pantalla inicial de reportes (70 %) y guías estáticas de cuidado
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Antigravity MEDIUM`
- **Depende de:** `F1-02`
- **Commit exacto:** `feat(mobile): [F1-03] crear cliente http, feed de reportes y guias de cuidado`
- **Siguiente ID:** `F2-01`
- **Trazabilidad ERS:** `RF-14`, `RF-18`, `RF-19`, `RF-20`, `RB-11`, `RNF-04`, `RNF-09`, `RNF-11`
- **Objetivo en español simple:** Construir el cliente HTTP robusto de `mobile/`, la pantalla principal enfocada en búsqueda de mascotas extraviadas (70 %) con zonas aproximadas y la sección de guías de cuidado por especie y etapa.
- **Archivos / Carpetas reales a tocar:**
  - `mobile/src/services/api.ts` `[NUEVO]`
  - `mobile/src/services/reportsService.ts` `[NUEVO]`
  - `mobile/src/screens/HomeReportsScreen.tsx` `[NUEVO]`
  - `mobile/src/screens/CareGuidesScreen.tsx` `[NUEVO]`
  - `mobile/src/data/careGuides.ts` `[NUEVO]`
  - `mobile/src/navigation/MainTabs.tsx` `[NUEVO]`
- **Subtareas paso a paso:**
  1. Implementar `mobile/src/services/api.ts` con inyección automática de `Authorization: Bearer <token>`, timeout explícito, manejo global de `401 SESSION_REVOKED` (cerrando sesión con aviso claro) y **cero fallbacks silenciosos** ante errores HTTP.
  2. Construir `HomeReportsScreen.tsx` consumiendo `GET /api/v1/reports` con buscador protagonista, filtros por tipo (`PERDIDA`/`ENCONTRADA`) y especie, mostrando únicamente **zonas aproximadas** (RB-11/RNF-11) y estados vacíos o de error claros.
  3. Construir `CareGuidesScreen.tsx` con guías estáticas organizadas por especie y etapa de vida (cachorro, adulto, senior), siguiendo `RF-18`, `RF-19`, `RF-20` y `RNF-09` (contenido informativo estructurado, accesible sin depender de servicios externos).
- **Criterio de aceptación (Definición de Hecho):**
  - El cliente HTTP propaga errores reales a la UI y maneja `401 SESSION_REVOKED` sin quedarse colgado.
  - La pantalla principal muestra reportes reales del backend sin exponer direcciones exactas.
  - La sección de cuidados presenta guías completas por especie y etapa.
- **Comandos de verificación obligatorios:**
  ```powershell
  npx --prefix mobile tsc --noEmit
  npm --prefix backend test
  npm --prefix frontend test
  ```

---

## FASE 2 — Geolocalización Real, Radio de Distancia y Cámara (Semanas 5–6)

### `F2-01` — Endpoint geoespacial `GET /api/v1/reports/nearby` con `$geoNear` y privacidad de ubicación
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Antigravity HIGH`
- **Depende de:** `F0-02`
- **Commit exacto:** `feat(backend): [F2-01] agregar endpoint geoespacial reports nearby con privacidad`
- **Siguiente ID:** `F2-02`
- **Trazabilidad ERS:** `RF-14`, `RF-15`, `RB-11`, `RB-12`, `RNF-06`, `RNF-11`, Sec. 5.2 #6
- **Objetivo en español simple:** Agregar búsqueda por proximidad en el backend usando el índice geoespacial existente en MongoDB, devolviendo distancia y coordenadas aproximadas en vistas públicas.
- **Archivos / Carpetas reales a tocar:**
  - `backend/src/reports/dto/query-nearby-reports.dto.ts` `[NUEVO]`
  - `backend/src/reports/reports.controller.ts`
  - `backend/src/reports/reports.service.ts`
  - `backend/src/reports/reports.service.spec.ts`
  - *Nota verificada en `docs/Petlink_Mongo.md`:* `reportes_mascotas` **ya posee el índice `ubicacion_2dsphere`**. Prohibido borrar o recrear colecciones/índices.
- **Subtareas paso a paso:**
  1. Auditar la estructura GeoJSON (`ubicacion`) en `backend/src/reports/schemas/reporte-mascota.schema.ts` confirmando compatibilidad con `ubicacion_2dsphere`.
  2. Crear `QueryNearbyReportsDto` validando `lat`, `lng`, `radiusKm` (por defecto **3 km**, rango permitido configurable 1–25 km sin bloquear consultas amplias fuera de 3 km — RB-12 y Sec. 5.2 #6) y filtros opcionales (`tipoReporte`, `especie`, paginación).
  3. Implementar `GET /api/v1/reports/nearby` en `ReportsController` (declarado antes de rutas parametrizadas `:id`) usando `$geoNear` sobre reportes con `estadoPublicacion: ACTIVO`.
  4. Asegurar que la respuesta pública incluya distancia aproximada (`distanciaKm`) y **coordenadas aproximadas/redondeadas** conforme a RB-11/RNF-11, sin exponer domicilios exactos.
  5. Agregar pruebas unitarias en `reports.service.spec.ts` cubriendo radio por defecto (3 km), radios alternos, validación de coordenadas inválidas y anonimización geográfica.
- **Criterio de aceptación (Definición de Hecho):**
  - `GET /api/v1/reports/nearby?lat=...&lng=...` devuelve reportes activos ordenados por cercanía con radio por defecto de 3 km.
  - La respuesta pública jamás expone coordenadas exactas sin redondeo.
  - Las 229 pruebas unitarias existentes + nuevas pruebas de `nearby` pasan al 100 %.
- **Comandos de verificación obligatorios:**
  ```powershell
  npm --prefix backend test
  npm --prefix backend run build
  ```

---

### `F2-02` — Mapa interactivo en `mobile/` con zonas aproximadas y selector de radio
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Antigravity HIGH`
- **Depende de:** `F1-03`, `F2-01`
- **Commit exacto:** `feat(mobile): [F2-02] implementar mapa de zonas aproximadas y selector de radio`
- **Siguiente ID:** `F2-03`
- **Trazabilidad ERS:** `RF-14`, `RF-32`, `RB-11`, `RB-12`, `RNF-11`, Sec. 5.2 #6
- **Objetivo en español simple:** Mostrar un mapa interactivo en la app móvil centrado en la ubicación GPS del usuario con círculos de zona aproximada, selector de radio y ficha de detalle clara.
- **Archivos / Carpetas reales a tocar:**
  - `mobile/src/screens/MapExploreScreen.tsx` `[NUEVO]`
  - `mobile/src/screens/ReportDetailScreen.tsx` `[NUEVO]`
  - `mobile/src/components/RadiusSelector.tsx` `[NUEVO]`
  - `mobile/src/services/locationService.ts` `[NUEVO]`
  - `mobile/src/services/reportsService.ts`
- **Subtareas paso a paso:**
  1. Implementar solicitud explícita de permisos de GPS con `expo-location`, incluyendo manejo limpio si el usuario rechaza el permiso (fallback visual a ubicación manual de Morelia con aviso explícito, sin fallo silencioso).
  2. Integrar mapa compatible con Expo sin facturación obligatoria (conforme a `AGENTS.md` Sec. 12) renderizando **círculos de zona aproximada** para cada reporte obtenido de `GET /api/v1/reports/nearby` (nunca pines de domicilio exacto — RB-11).
  3. Añadir `RadiusSelector.tsx` con opciones `1 km`, `3 km` (por defecto), `5 km` y `10 km`, manteniendo acceso a la búsqueda global sin restringir consultas fuera de 3 km (RB-12).
  4. Implementar `ReportDetailScreen.tsx` mostrando claramente por separado `estadoCaso` y `estadoPublicacion` (`RF-32`), rasgos de la mascota y accesos para registrar avistamiento.
- **Criterio de aceptación (Definición de Hecho):**
  - El mapa carga reportes cercanos reales y actualiza resultados al cambiar el radio.
  - Los reportes se representan como áreas/zonas aproximadas, no domicilios exactos.
  - La ficha de detalle distingue claramente `estadoCaso` y `estadoPublicacion`.
- **Comandos de verificación obligatorios:**
  ```powershell
  npx --prefix mobile tsc --noEmit
  npm --prefix backend test
  ```

---

### `F2-03` — Publicación de reportes en calle desde `mobile/` con cámara, compresión y GPS
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Antigravity HIGH`
- **Depende de:** `F2-02`
- **Commit exacto:** `feat(mobile): [F2-03] habilitar publicacion de reportes con camara comprimida y gps`
- **Siguiente ID:** `F3-01`
- **Trazabilidad ERS:** `RF-13`, `RF-24`, `RB-14`, `RNF-04`, `RNF-10`
- **Objetivo en español simple:** Permitir a ciudadanos y rescatistas publicar reportes de mascotas perdidas o encontradas desde la calle con foto comprimida (< 500 KB), GPS ajustable y validación clara.
- **Archivos / Carpetas reales a tocar:**
  - `mobile/src/screens/CreateReportScreen.tsx` `[NUEVO]`
  - `mobile/src/services/mediaService.ts` `[NUEVO]`
  - `mobile/src/services/reportsService.ts`
  - *Referencia solo lectura en backend:* `backend/src/reports/report-photos.policy.ts` (bucket `reportes-mascotas/<uid>/<uuid>.<ext>`, máximo 5 fotos).
- **Subtareas paso a paso:**
  1. Integrar `expo-image-picker` (cámara y galería) y `expo-image-manipulator` en `mediaService.ts` para redimensionar y comprimir automáticamente las fotos a **< 500 KB** en formato JPEG/WebP antes de subirlas.
  2. Subir imágenes al bucket `reportes-mascotas` en Supabase Storage bajo la ruta `<uid>/<uuid>.<ext>` con limpieza automática si el `POST /api/v1/reports` falla.
  3. Permitir captura de GPS actual y ajuste manual del punto en mapa para registrar la ubicación del evento.
  4. Validar todos los campos obligatorios con mensajes claros en español (`RNF-04`) y enviar `fechaEvento` (`eventDate` declarada por el usuario) dejando que el servidor genere de forma inmutable `creadoEn`/`createdAt` (`RF-24`, `RB-14`).
- **Criterio de aceptación (Definición de Hecho):**
  - Una foto tomada con la cámara del teléfono se comprime a < 500 KB y se sube correctamente a `reportes-mascotas`.
  - El reporte queda guardado en MongoDB Atlas vía `POST /api/v1/reports` y aparece inmediatamente en `HomeReportsScreen` y `MapExploreScreen`.
  - Si el guardado en backend falla, el usuario ve un error claro y la foto temporal se limpia.
- **Comandos de verificación obligatorios:**
  ```powershell
  npx --prefix mobile tsc --noEmit
  npm --prefix backend test
  ```

---

## FASE 3 — Avistamientos Comunitarios y Notificaciones Push de Proximidad (Semanas 7–8)

### `F3-01` — Flujo de Avistamientos en `mobile/` con anonimato y timestamps de servidor
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Antigravity MEDIUM`
- **Depende de:** `F2-03`
- **Commit exacto:** `feat(mobile): [F3-01] implementar flujo de avistamientos anonimos con gps`
- **Siguiente ID:** `F3-02`
- **Trazabilidad ERS:** `RF-24`, `RF-26`, `RF-27`, `RB-08`, `RB-09`, `RB-10`, `RB-11`, `RB-14`, `RNF-11`, Sec. 5.2 #1
- **Objetivo en español simple:** Permitir reportar y consultar avistamientos sobre reportes activos desde la app móvil, garantizando anonimato público del informante, ubicación aproximada y sellado temporal en servidor.
- **Archivos / Carpetas reales a tocar:**
  - `mobile/src/screens/CreateSightingScreen.tsx` `[NUEVO]`
  - `mobile/src/services/sightingsService.ts` `[NUEVO]`
  - `mobile/src/screens/ReportDetailScreen.tsx`
  - *Referencia solo lectura en backend:* `backend/src/sightings/sightings.controller.ts` (`POST /api/v1/sightings` y `GET /api/v1/reports/:id/sightings`).
- **Subtareas paso a paso:**
  1. Agregar botón "Reportar avistamiento" en `ReportDetailScreen.tsx` habilitado únicamente para reportes con `estadoPublicacion === 'ACTIVO'`.
  2. Construir `CreateSightingScreen.tsx` capturando observación, fecha/hora declarada del evento (`eventDate`), foto comprimida (< 500 KB) y ubicación GPS interna, sin enviar `capturedAt` ni `creadoEn` desde el cliente (`RF-24`, `RB-14`).
  3. Mostrar en el detalle del reporte la lista de avistamientos devueltos por el backend, confirmando visualmente que nunca se muestra identidad del informante (`RB-10`), que solo se enseña zona aproximada (`RB-11`) y que un avistamiento no cambia automáticamente `estadoCaso` (`RF-27`, `RB-08`).
- **Criterio de aceptación (Definición de Hecho):**
  - El usuario autenticado registra un avistamiento con foto y GPS en un reporte activo.
  - En la vista pública del reporte el avistamiento aparece con informante anónimo y zona aproximada.
  - `capturedAt` y `creadoEn` provienen exclusivamente del servidor.
- **Comandos de verificación obligatorios:**
  ```powershell
  npx --prefix mobile tsc --noEmit
  npm --prefix backend test
  ```

---

### `F3-02` — Registro de tokens push y preferencia de zona de alerta en `backend/`
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Antigravity HIGH`
- **Depende de:** `F0-02`, `F1-02`
- **Commit exacto:** `feat(backend): [F3-02] persistir tokens push y zona aproximada de alerta`
- **Siguiente ID:** `F3-03`
- **Trazabilidad ERS:** `RF-15`, `RB-12`, `RNF-11`, Sec. 5.2 #6
- **Objetivo en español simple:** Persistir en PostgreSQL los tokens Expo Push de cada usuario junto con su zona aproximada opt-in y preferencia de radio, mediante una migración Prisma aditiva y endpoints autenticados.
- **Archivos / Carpetas reales a tocar:**
  - `backend/prisma/schema.prisma` *(modelo aditivo `PushDeviceToken` / tabla `push_device_tokens`)*
  - `backend/prisma/migrations/<timestamp>_add_push_device_tokens/migration.sql` `[NUEVO]`
  - `backend/src/notifications/` `[NUEVO]` (`notifications.module.ts`, `notifications.controller.ts`, `notifications.service.ts`, `notifications.service.spec.ts`, `dto/register-push-token.dto.ts`)
  - `backend/src/app.module.ts`
- **Subtareas paso a paso:**
  1. Diseñar migración Prisma aditiva (sin alterar tablas existentes) para almacenar `userId`, `expoPushToken`, `platform` (`ANDROID`/`IOS`), `alertsEnabled` (opt-in), `approxLat`, `approxLng` (zona aproximada, no domicilio exacto), `radiusKm` (default `3`, parametrizable para no cerrar Sec. 5.2 #6) y `updatedAt`.
  2. Crear endpoints protegidos con `JwtAuthGuard`:
     - `POST /api/v1/notifications/devices` (registrar/actualizar token push y preferencias).
     - `DELETE /api/v1/notifications/devices` (dar de baja token al cerrar sesión o desactivar alertas).
  3. Escribir pruebas unitarias en `notifications.service.spec.ts` cubriendo registro idempotente, baja de token, validación de formato `ExponentPushToken[...]` y redondeo de zona aproximada.
- **Criterio de aceptación (Definición de Hecho):**
  - `prisma validate` pasa sin errores y la migración es estrictamente aditiva.
  - Los endpoints de registro y baja están protegidos por `JwtAuthGuard` y usan `user.sub` del token.
  - Todas las pruebas unitarias de `backend/` (229 previas + nuevas) pasan en verde.
- **Comandos de verificación obligatorios:**
  ```powershell
  npm --prefix backend run prisma:validate
  npm --prefix backend test
  npm --prefix backend run build
  ```

---

### `F3-03` — Motor de Notificaciones Push de proximidad en `backend/` (deduplicación y rate-limiting)
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Antigravity HIGH`
- **Depende de:** `F2-01`, `F3-02`
- **Commit exacto:** `feat(backend): [F3-03] crear motor push de proximidad con deduplicacion y rate limit`
- **Siguiente ID:** `F3-04`
- **Trazabilidad ERS:** `RF-15`, `RB-11`, `RB-12`, `RB-13`, `RNF-11`, `RNF-12`, Sec. 5.2 #5 y #6
- **Objetivo en español simple:** Disparar alertas push vía Expo Push API desde el backend a usuarios dentro del radio inicial de 3 km cuando se publica un reporte o avistamiento, con deduplicación y rate-limiting configurables.
- **Archivos / Carpetas reales a tocar:**
  - `backend/src/notifications/push-dispatcher.service.ts` `[NUEVO]`
  - `backend/src/notifications/push-dispatcher.service.spec.ts` `[NUEVO]`
  - `backend/src/notifications/notifications.module.ts`
  - `backend/src/config/env.validation.ts` *(variables opcionales con defaults seguros `PUSH_RATE_LIMIT_MAX_PER_HOUR`, `PUSH_DEDUP_WINDOW_MINUTES` — Sec. 5.2 #5)*
  - `backend/src/reports/reports.service.ts` y `backend/src/sightings/sightings.service.ts` *(disparo asíncrono no bloqueante)*
- **Subtareas paso a paso:**
  1. Implementar en `PushDispatcherService` el cálculo de destinatarios elegibles dentro del radio inicial de **3 km** (o radio preferido del usuario), excluyendo al autor del evento.
  2. Implementar **deduplicación** (evitar duplicar alerta por mismo reporte/usuario dentro de la ventana configurable) y **rate-limiting** por usuario (`PUSH_RATE_LIMIT_MAX_PER_HOUR`, `PUSH_DEDUP_WINDOW_MINUTES` — Sec. 5.2 #5).
  3. Enviar payloads vía Expo Push API de forma asíncrona (sin bloquear `POST /api/v1/reports` ni `POST /api/v1/sightings`), incluyendo únicamente **zona aproximada** y `data: { reportId }` (`RB-11`, `RNF-11`).
  4. Escribir pruebas unitarias en `push-dispatcher.service.spec.ts` validando cálculo de distancia, deduplicación, rate-limiting y degradación segura ante error de Expo Push API.
- **Criterio de aceptación (Definición de Hecho):**
  - El motor envía alertas solo a dispositivos dentro del radio y respeta deduplicación y límites de frecuencia.
  - Ningún payload push contiene direcciones exactas ni datos privados.
  - Todas las pruebas unitarias de `backend/` pasan en verde.
- **Comandos de verificación obligatorios:**
  ```powershell
  npm --prefix backend test
  npm --prefix backend run build
  ```

---

### `F3-04` — Recepción de notificaciones push y navegación directa al reporte en `mobile/`
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Antigravity MEDIUM`
- **Depende de:** `F3-01`, `F3-03`
- **Commit exacto:** `feat(mobile): [F3-04] recibir notificaciones push y navegar al detalle del reporte`
- **Siguiente ID:** `F3-05`
- **Trazabilidad ERS:** `RF-15`, `RB-11`, `RNF-04`, `RNF-11`
- **Objetivo en español simple:** Configurar permisos y registro del token push en `mobile/` y navegar automáticamente al detalle del reporte cuando el usuario toque una alerta recibida.
- **Archivos / Carpetas reales a tocar:**
  - `mobile/src/services/pushNotificationsService.ts` `[NUEVO]`
  - `mobile/src/context/AuthContext.tsx` *(registro del token tras login y baja al cerrar sesión)*
  - `mobile/src/navigation/RootNavigator.tsx` *(navegación a `ReportDetailScreen` con `reportId` al tocar la notificación)*
  - `mobile/src/screens/AlertPreferencesScreen.tsx` `[NUEVO]` *(opt-in de alertas, zona aproximada y radio preferido)*
- **Subtareas paso a paso:**
  1. Integrar `expo-notifications` solicitando permisos con explicación clara en español y obteniendo el `ExpoPushToken` en dispositivo físico.
  2. Enviar el token y la zona aproximada opt-in a `POST /api/v1/notifications/devices` al iniciar sesión y darlo de baja con `DELETE /api/v1/notifications/devices` al cerrar sesión.
  3. Escuchar tanto notificaciones recibidas en primer plano como respuestas al toque (app en segundo plano o cerrada) para abrir `ReportDetailScreen` con el `reportId` recibido.
- **Criterio de aceptación (Definición de Hecho):**
  - El dispositivo registra su token y preferencias de alerta en el backend sin errores.
  - Tocar una notificación push abre directamente el reporte correspondiente.
  - `npx tsc --noEmit` en `mobile/` pasa limpio.
- **Comandos de verificación obligatorios:**
  ```powershell
  npx --prefix mobile tsc --noEmit
  ```

---

### `F3-05` — Prueba de campo en 2 teléfonos físicos reales (Cierre Etapa 1 / Plan A)
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Manual`
- **Depende de:** `F3-04`
- **Commit exacto:** `docs(qa): [F3-05] registrar prueba de campo en dos telefonos fisicos`
- **Siguiente ID:** `F4-01`
- **Trazabilidad ERS:** `RF-13`, `RF-15`, `RF-26`, `RB-10`, `RB-11`, `RB-12`, `RB-13`, `RNF-11`, `RNF-12`
- **Objetivo en español simple:** Validar el flujo completo de calle con dos teléfonos físicos reales (publicación con cámara, filtro por radio, privacidad geográfica y recepción de push deduplicado) para cerrar la Etapa 1.
- **Archivos / Carpetas reales a tocar:**
  - `docs/BITACORA_INVESTIGACION.md` *(evidencias de campo, tiempos medidos y capturas sin datos personales)*
  - `PLAN.md` *(actualizar tablero de Fases F0–F3)*
- **Subtareas paso a paso:**
  1. Abrir la app móvil en 2 teléfonos físicos con cuentas de prueba distintas (Dispositivo A y Dispositivo B) ubicadas dentro de un radio de 3 km.
  2. Desde Dispositivo A, publicar un reporte en calle con foto tomada por cámara (verificar peso < 500 KB) y GPS real.
  3. Verificar en Dispositivo B la recepción de la notificación push de proximidad, comprobar que no expone dirección exacta y verificar que al tocarla abre el detalle del reporte.
  4. Probar el selector de radio (`1 km`, `3 km`, `5 km`, `10 km`) y registrar un avistamiento desde Dispositivo B confirmando anonimato del informante en Dispositivo A.
  5. Repetir evento rápido para comprobar que la deduplicación/rate-limiting evita spam de notificaciones y limpiar datos de prueba si se usó entorno compartido.
- **Criterio de aceptación (Definición de Hecho):**
  - Los 5 puntos de prueba en campo pasan en dispositivos físicos reales y quedan documentados en `docs/BITACORA_INVESTIGACION.md`.
  - Etapa 1 (Plan A, Fases F0–F3) cerrada y lista para iniciar Etapa 2 (`F4-01`).
- **Comandos de verificación obligatorios:**
  ```powershell
  npm --prefix backend test
  npm --prefix frontend test
  npx --prefix mobile tsc --noEmit
  ```
