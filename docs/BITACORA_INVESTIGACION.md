# BITÁCORA DE INGENIERÍA E INVESTIGACIÓN — PETLINK (2026–2027)

**Propósito:** Diario técnico y metodológico vivo que documenta la evolución de PETLINK hacia la arquitectura **Móvil + Geoespacial + IA orientativa** (Fases `F0` a `F7`) y respalda la defensa académica del proyecto durante los dos semestres de investigación.  
**Complementa a:** [`docs/BITACORA.md`](./BITACORA.md) (bitácora histórica de la línea base de Sprints 1–4, que se conserva intacta).  
**Referencias normativas:** [`AGENTS.md`](../AGENTS.md), [`PLAN.md`](../PLAN.md) y ERS Consolidado v2.2 (`docs/PETLINK_ERS_Final.docx`).

---

## Instrucciones de Uso (Equipo y Antigravity)

1. **Cuándo registrar una entrada:** Al cierre obligatorio de cada tarea atómica (`F0-01` .. `F7-03`) o ante una decisión técnica relevante que deba justificarse académicamente.
2. **Criterio de veracidad (`AGENTS.md` Sec. 9):** Distinguir siempre el estado real entre **`Implementado`**, **`Probado`**, **`Validado`** y **`Pendiente`**. Nunca marcar *Validado* sin evidencia ejecutada y reproducible.
3. **Protección de datos (`AGENTS.md` Sec. 6):** Nunca incluir contraseñas, tokens, claves de servicio, cadenas de conexión ni datos personales reales de usuarios en esta bitácora.
4. **Numeración:** Conservar orden ascendente (`Entrada 00`, `Entrada 01`, `Entrada 02`, ...), sin borrar ni reescribir entradas previas.

---

## Registro de Entradas

### Entrada 00 — Línea Base y Auditoría Académica — Diciembre 2026

- **Estado de verificación:** `Probado` (código base Sprints 1–4 en aislamiento) / `Pendiente` (despliegue productivo, app móvil y microservicio de IA).
- **Objetivo:** Establecer formalmente el punto de partida técnico y metodológico tras el cierre de código del Sprint 4 y la retroalimentación de la auditoría docente.
- **Qué se hizo (en lenguaje sencillo):**
  - Se consolidó el cierre de código del Sprint 4 en la rama `develop` (GitLab) con **269 pruebas unitarias en verde** (**229** en `backend/` con Jest y **40** en `frontend/` con `node --test`).
  - Se documentó la retroalimentación de la auditoría docente: para cumplir el enfoque del 70 % de recuperación en calle, la experiencia ciudadana y de rescatistas debe migrar a una **aplicación móvil nativa** con cámara, GPS real, consultas por radio de distancia y notificaciones push, manteniendo el portal web para refugios (Responsable Principal) y administración.
  - Se integró la documentación maestra de evolución ([`PLAN.md`](../PLAN.md), [`docs/TAREAS_FASE1_VACACIONES.md`](./TAREAS_FASE1_VACACIONES.md), [`docs/TAREAS_FASE2_SEMESTRE_IA.md`](./TAREAS_FASE2_SEMESTRE_IA.md) y la actualización de [`AGENTS.md`](../AGENTS.md) y [`docs/README.md`](./README.md)).
- **Decisión técnica y alineación con ERS v2.2 (para defensa académica):**
  - Se adopta una arquitectura de **2 caras sobre 1 backend compartido** (`frontend/` web + `mobile/` Expo sobre `backend/` NestJS) y una estrategia incremental **Plan A → Plan C** que incorpora el microservicio interno `ai-service/` (Python + FastAPI) únicamente en la Fase 5.
  - Se ratifica la primacía del **ERS Consolidado v2.2** (`RF-01`..`RF-33`, `RNF-01`..`RNF-12`, `RB-01`..`RB-26`), el modelo estricto de 3 roles globales (`USUARIO`, `RESCATISTA`, `ADMINISTRADOR`) y la no resolución unilateral de las **10 decisiones abiertas de la Sección 5.2**, las cuales quedan mapeadas a experimentos y parámetros configurables.
- **Evidencia de verificación (comandos y resultados reales):**
  - Línea base Sprint 4 reportada en cierre previo: `backend/` (`npm test`: 229/229 unitarias en verde) y `frontend/` (`npm test`: 40/40 unitarias en verde).
  - Auditoría de estructura real del repositorio ejecutada en modo solo lectura: 4 migraciones Prisma existentes (incluyendo `20261201154500_sprint4_sessions_user_audit_backups`), 5 scripts SQL en `backend/supabase/` (incluyendo `storage_evidencias_denuncias.sql`), 5 colecciones y 22 índices documentados en `docs/Petlink_Mongo.md` (con `ubicacion_2dsphere` en 4 colecciones) y endpoints reales verificados (`POST /api/v1/auth/sync`, `POST /api/v1/auth/logout`, `GET /api/v1/health`, `POST /api/v1/ai/match-suggestions`).
- **Riesgos o pendientes abiertos:**
  - El entorno productivo (Render + Vercel/Netlify + migraciones aplicadas en Supabase + validación real de buckets Storage) aún no está desplegado; se atiende en **Fase 0 (`F0-01` a `F0-04`)**.
  - Las 10 decisiones abiertas de la Sección 5.2 del ERS permanecen abiertas hasta su evaluación controlada en las fases F2–F7 y el piloto.

### Entrada 01 — F0-01 — 2026-12-22

- **Estado de verificación:** `Probado`
- **Objetivo:** Corregir quirúrgicamente estilos incompatibles con Tailwind CSS v3.4, limpiar navegación y botones *placeholder* en `Navbar`/`Footer` y asegurar scroll/botones accesibles en los modales del portal web (`frontend/`).
- **Qué se hizo (en lenguaje sencillo):**
  - Se eliminaron todas las utilidades incompatibles con Tailwind v3 (`shadow-xs`, `backdrop-blur-xs`, `border-current/20`, `w-13`) en `frontend/src/`.
  - Se depuró la navegación en `Navbar.tsx` y `Footer.tsx` retirando botones sin acción real y se corrigió el comportamiento de scroll y botones en los modales del portal web.
  - Se cerró documentalmente la tarea marcando `[x]` en `docs/TAREAS_FASE1_VACACIONES.md` y actualizando el tablero de avance en `PLAN.md` (`1/35`).
- **Decisión técnica y alineación con ERS v2.2 (para defensa académica):**
  - Se mantiene Tailwind CSS v3.4.17 sin migraciones disruptivas de stack, garantizando usabilidad, claridad visual y compatibilidad responsiva (`RNF-04`, `RNF-08`) y cero uso de diálogos nativos bloqueantes (`AGENTS.md` Sec. 12.1).
- **Evidencia de verificación (comandos y resultados reales):**
  - `tsc --noEmit` y `vite build` en `frontend/` → **0 errores**.
  - `npm --prefix frontend test` → **46/46 pruebas en verde** (8 suites).
  - Búsqueda (`grep`) de utilidades Tailwind v4 (`shadow-xs`, `backdrop-blur-xs`, `border-current/20`, `w-13`) → **0 ocurrencias**.
- **Riesgos o pendientes abiertos:**
  - Validación visual final en entorno desplegado queda cubierta en `F0-04`.
  - Siguiente tarea: **`F0-02`** (migraciones Prisma en Supabase, auditoría Storage/MongoDB y `docker build`).

### Entrada 02 — F0-02 — 2026-12-22

- **Estado de verificación:** `Probado`
- **Objetivo:** Aplicar las migraciones pendientes de PostgreSQL en Supabase, validar la compilación del backend (`prisma generate` + `nest build`) y registrar el estado de verificación del `Dockerfile` antes del despliegue en producción.
- **Qué se hizo (en lenguaje sencillo):**
  - Se ejecutó el despliegue de migraciones de Prisma sobre PostgreSQL en Supabase (`4` migraciones aplicadas, `0` pendientes) y se validó la compilación limpia del backend (`npm run build`).
  - Al no contar con Docker instalado en el equipo local, se documentó que la construcción de `backend/Dockerfile` se validará directamente en el entorno de Render durante `F0-03`.
  - Se cerró documentalmente la tarea marcando `[x]` en `docs/TAREAS_FASE1_VACACIONES.md` y actualizando el tablero de avance en `PLAN.md` (`2/35`).
- **Decisión técnica y alineación con ERS v2.2 (para defensa académica):**
  - Se mantiene la integridad del esquema relacional en Supabase sin operaciones destructivas (`RNF-01`, `RNF-10`, `RNF-11`, `AGENTS.md` Sec. 6 y 7) y se delega la compilación del contenedor Docker a la tubería de despliegue de Render en `F0-03` para no bloquear el avance de Fase 0.
- **Evidencia de verificación (comandos y resultados reales):**
  - `npx prisma migrate deploy` (PostgreSQL / Supabase) → **4 migraciones aplicadas, 0 pendientes**.
  - `npm run build` (`prisma generate` + `nest build`) → **compilación limpia sin errores**.
  - `docker build` local → **no ejecutado por ausencia de Docker local** (diferido a construcción directa en Render en `F0-03`).
- **Riesgos o pendientes abiertos:**
  - Confirmar la construcción y arranque del `Dockerfile` directamente en Render durante `F0-03`.
  - Siguiente tarea: **`F0-03`** (despliegue coordinado en Render, Vercel/Netlify y Supabase Auth Redirect URLs).

### Entrada 03 — F0-03 — 2026-12-22

- **Estado de verificación:** `Validado` (despliegue en producción y conectividad básica verificados en vivo).
- **Objetivo:** Publicar el portal web (`frontend/`) en Vercel y la API REST (`backend/`) en Render con variables de entorno seguras, CORS estricto, conexión a MongoDB Atlas y autenticación mediante Supabase Auth.
- **Qué se hizo (en lenguaje sencillo):**
  - Se desplegó el frontend en Vercel desde la rama `develop`: `https://petlink-ashen.vercel.app`.
  - Se desplegó el backend API en Render: `https://petlink-xxfg.onrender.com/api/v1`.
  - Se configuraron las variables de entorno en producción (`VITE_API_URL` con HTTPS en Vercel y `FRONTEND_URL` para CORS en Render) sin exponer secretos en el repositorio.
  - Se marcó `F0-03` como `[x] Completada` en `docs/TAREAS_FASE1_VACACIONES.md` y se actualizó el tablero de `PLAN.md` (`3/4` en F0, `3/35` total).
- **Decisión técnica y alineación con ERS v2.2 (para defensa académica):**
  - El despliegue coordinado HTTPS cumple con `RNF-01`, `RNF-02`, `RNF-07` y `RB-06` (origen único HTTPS para CORS y retornos de pago).
  - Postura temporal de `BACKUP_STORAGE_DIR` en Render: opera sobre disco efímero hasta implementar persistencia externa en `F4-02`.
- **Evidencia de verificación (comandos y resultados reales):**
  - Variables de entorno verificadas en producción (`VITE_API_URL` en Vercel y `FRONTEND_URL` en Render).
  - Conexión con MongoDB Atlas verificada en producción mediante la carga de reportes activos.
  - Flujo de autenticación validado en vivo con Supabase Auth (registro, inicio de sesión y recuperación de acceso `ADMINISTRADOR`).
- **Riesgos o pendientes abiertos:**
  - **Nota operativa pendiente:** Se desactivó temporalmente `Confirm email` en Supabase Auth debido al límite gratuito de 2 correos/hora; queda pendiente configurar un servidor **Custom SMTP** para producción.
  - Siguiente tarea: **`F0-04`** (QA en vivo del entorno desplegado: sesión única, recarga SPA, adopciones, Mercado Pago Sandbox y denuncias).

### Entrada 04 — F0-04 — 2026-12-29

- **Estado de verificación:** `Validado` (QA en vivo del entorno desplegado completado y Fase 0 cerrada).
- **Objetivo:** Validar en vivo el funcionamiento del portal web y la API desplegados en producción, confirmar la configuración de CORS y acceso desde dispositivos externos, y cerrar formalmente la Fase 0.
- **Qué se hizo (en lenguaje sencillo):**
  - Se validó el dominio oficial de producción `https://petlink-ashen.vercel.app` contra el backend desplegado en Render, confirmando carga limpia sin errores de CORS (se comprobó además que abrir URLs de preview de Vercel dispara CORS por diseño del origen estricto).
  - Se validaron en vivo los flujos principales: carga de reportes, mapa de avistamientos y adopciones, creación de cuentas nuevas, inicio de sesión, recuperación de acceso `ADMINISTRADOR` y prueba externa desde otro dispositivo.
  - Se marcó `F0-04` como `[x] Completada` en `docs/TAREAS_FASE1_VACACIONES.md` y se actualizó `PLAN.md` (`4/4` en Fase 0 completada, `4/35` total).
- **Decisión técnica y alineación con ERS v2.2 (para defensa académica):**
  - Se mantiene CORS estricto limitado al dominio oficial HTTPS (`RNF-01`, `RNF-02`, `RB-06`), evitando abrir comodines inseguros para URLs efímeras de preview.
  - Los hallazgos operativos detectados (reposo de Render tras 15 min y límite de correos de Supabase) quedan documentados como mejoras operativas no bloqueantes para iniciar la Fase 1 (`mobile/`).
- **Evidencia de verificación (comandos y resultados reales):**
  - Dominio oficial `https://petlink-ashen.vercel.app` → carga limpia contra Render sin errores de CORS.
  - Pruebas funcionales en vivo (reportes, mapa de avistamientos, adopciones, registro, login, recuperación admin y acceso desde otro dispositivo) → **validadas correctamente**.
- **Riesgos o pendientes abiertos:**
  - **Pendiente operativo 1 (no bloqueante para Fase 1):** Configurar monitor gratuito (UptimeRobot o cron-job.org) para evitar que el backend en el plan gratuito de Render se duerma tras 15 minutos de inactividad.
  - **Pendiente operativo 2 (no bloqueante para Fase 1):** Configurar Custom SMTP en Supabase para reactivar `Confirm email` sin el límite de 2 correos/hora.
  - Siguiente tarea: **`F1-01`** (Inicialización de `mobile/` con Expo + TypeScript y estructura base).

### Entrada 05 — F1-01 — 2026-12-29

- **Estado de verificación:** `Validado` (compilación TypeScript, suites existentes intactas y arranque verificado en dispositivo físico con Expo Go).
- **Objetivo:** Inicializar la aplicación móvil de PETLINK en `mobile/` usando Expo + React Native + TypeScript (`blank-typescript`), crear la estructura modular base en `mobile/src/`, configurar identidad/plantilla de entorno y proteger secretos en `.gitignore`.
- **Qué se hizo (en lenguaje sencillo):**
  - Se inicializó `mobile/` con Expo `blank-typescript` (SDK 58, compatible con Expo Go) y se creó la estructura modular en `mobile/src/` (`screens/`, `components/`, `services/`, `navigation/`, `context/` y `types/` con archivos `.gitkeep`).
  - Se configuró `mobile/app.json` (`name: "PETLINK"`, `slug: "petlink"`, `scheme: "petlink"`, colores `#2E7D47` y `#FFFFFF`), `mobile/App.tsx` (pantalla base de verificación) y `mobile/.env.example` con variables `EXPO_PUBLIC_*` sin secretos reales.
  - Se actualizó `.gitignore` en la raíz para excluir `mobile/.env`, `mobile/.env.*` (excepto `.env.example`), `mobile/.expo/`, `mobile/node_modules/` y `mobile/dist/`.
  - Se marcó `F1-01` como `[x] Completada` en `docs/TAREAS_FASE1_VACACIONES.md` y se actualizó `PLAN.md` (`1/3` en F1, `5/35` total).
- **Decisión técnica y alineación con ERS v2.2 (para defensa académica):**
  - Se adopta Expo + TypeScript conforme a `AGENTS.md` Sec. 12 y `RNF-08`, conservando compatibilidad con Expo Go para iteración rápida en campo sobre dispositivos físicos Android/iOS sin dependencias nativas bloqueantes en esta etapa.
- **Evidencia de verificación (comandos y resultados reales):**
  - `npx.cmd tsc --noEmit` en `mobile/` → **0 errores**.
  - `npm.cmd --prefix backend test` → **253/253 pruebas en verde** (21 suites).
  - `npm.cmd --prefix frontend test` → **46/46 pruebas en verde** (8 suites).
  - Validación física en dispositivo real con **Expo Go** (levantado con `npx.cmd expo start --tunnel ngrok` en Windows) → **pantalla inicial de PETLINK renderizada correctamente**.
- **Riesgos o pendientes abiertos:**
  - En redes locales con firewall en Windows, utilizar `--tunnel ngrok` para conectar Expo Go sin bloqueos de LAN.
  - Siguiente tarea: **`F1-02`** (Autenticación móvil con Supabase Auth y sesión única contra el backend).

---

## Plantilla Estándar para Entradas Posteriores

*(Copiar y completar al final de cada tarea atómica)*

```markdown
### Entrada XX — [ID Tarea] — [AAAA-MM-DD]

- **Estado de verificación:** `Implementado` | `Probado` | `Validado` | `Pendiente`
- **Objetivo:** [Descripción breve del objetivo de la tarea.]
- **Qué se hizo (en lenguaje sencillo):**
  - [Cambio 1.]
  - [Cambio 2.]
- **Decisión técnica y alineación con ERS v2.2 (para defensa académica):**
  - [Justificación técnica, requisitos RF/RNF/RB cubiertos y trato dado a decisiones abiertas de la Sec. 5.2.]
- **Evidencia de verificación (comandos y resultados reales):**
  - `[comando]` → [resultado real observado]
- **Riesgos o pendientes abiertos:**
  - [Riesgos detectados, pasos manuales pendientes o dependencias hacia la siguiente tarea.]
```
