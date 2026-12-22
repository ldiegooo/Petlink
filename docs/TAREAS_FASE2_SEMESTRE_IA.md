# BACKLOG ATÓMICO — ETAPA 2: SEMESTRE, IA E INVESTIGACIÓN (MESES 3–6 · PLAN C)

**Alcance:** Fases **F4, F5, F6 y F7** (20 tareas atómicas diseñadas para 1 capa / 1 módulo por enviada).  
**Documentos rectores:** [`AGENTS.md`](../AGENTS.md), [`PLAN.md`](../PLAN.md) y ERS Consolidado v2.2 (`docs/PETLINK_ERS_Final.docx`).  
**Regla de ejecución:** Ejecutar **un solo ID de tarea por sesión**, respetar todas las pruebas existentes (`backend/` 229+ unitarias, `frontend/` 40+ unitarias y `mobile/` `tsc --noEmit`), registrar el cierre en [`docs/BITACORA_INVESTIGACION.md`](./BITACORA_INVESTIGACION.md) y entregar el comando `git commit -m "<Commit exacto>"`.

---

## FASE 4 — Módulos Ciudadanos/Rescatista Completos y Cierre de Seguridad (Mes 3)

### `F4-01` — Cierre definitivo de confidencialidad `RF-30` / `RB-26` (bucket privado `evidencias-denuncias` y URLs firmadas)
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Antigravity HIGH`
- **Depende de:** `F0-04`
- **Commit exacto:** `fix(security): [F4-01] cerrar confidencialidad de evidencias denuncias con urls firmadas`
- **Siguiente ID:** `F4-02`
- **Trazabilidad ERS:** `RF-22`, `RF-30`, `RB-26`, `RNF-01`, `RNF-11`, Sec. 5.2 #2
- **Objetivo en español simple:** Garantizar extremo a extremo que toda evidencia de denuncias confidenciales resida exclusivamente en el bucket privado `evidencias-denuncias` con RLS y se consulte solo mediante URLs firmadas temporales para personal autorizado.
- **Archivos / Carpetas reales a tocar:**
  - `backend/supabase/storage_evidencias_denuncias.sql` *(ya existe en el repositorio: auditar, validar idempotencia y aplicar en Supabase)*
  - `backend/src/reports/moderation-evidence.policy.ts`
  - `backend/src/unlawful-removals/unlawful-removals.service.ts` y `unlawful-removals.controller.ts`
  - `backend/src/abuse-reports/abuse-reports.service.ts` y `abuse-reports.controller.ts`
  - `frontend/src/services/photoUploadService.ts` y `frontend/src/components/admin/AdminUnlawfulRemovalsTab.tsx`
- **Subtareas paso a paso:**
  1. Auditar y verificar la aplicación en Supabase del script existente `backend/supabase/storage_evidencias_denuncias.sql` (bucket privado `public = false` y políticas RLS para dueño y `ADMINISTRADOR` activo, sin cerrar unilateralmente Sec. 5.2 #2).
  2. Verificar que `backend/` rechace cualquier URL pública en denuncias `RF-30` y genere únicamente **URLs firmadas de corta duración (60 s)** para personal autorizado.
  3. Confirmar en `frontend/` que la subida de evidencias de denuncias apunte al bucket privado y que el panel administrativo consuma URLs firmadas temporales sin cachearlas en almacenamiento persistente.
  4. Agregar/ampliar pruebas unitarias verificando rechazo de URLs externas/públicas y control de acceso `403` a usuarios no autorizados.
- **Criterio de aceptación (Definición de Hecho):**
  - El bucket `evidencias-denuncias` opera como privado en Supabase con RLS verificado.
  - Ninguna evidencia confidencial es accesible por URL pública ni por terceros no autorizados.
  - Pruebas unitarias de `backend/` y `frontend/` pasan en verde.
- **Comandos de verificación obligatorios:**
  ```powershell
  npm --prefix backend test
  npm --prefix frontend test
  npm --prefix frontend run build
  ```

---

### `F4-02` — Persistencia externa de respaldos administrativos fuera del disco efímero de Render
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Antigravity HIGH`
- **Depende de:** `F0-03`
- **Commit exacto:** `feat(backend): [F4-02] persistir respaldos administrativos en almacenamiento externo`
- **Siguiente ID:** `F4-03`
- **Trazabilidad ERS:** `RNF-01`, `RNF-07`, `RNF-10`
- **Objetivo en español simple:** Almacenar los respaldos generados por el módulo administrativo en almacenamiento externo persistente (bucket privado dedicado o almacenamiento de objetos compatible) con política de retención controlada.
- **Archivos / Carpetas reales a tocar:**
  - `backend/src/backups/backups.service.ts`
  - `backend/src/backups/backups.service.spec.ts`
  - `backend/src/backups/backup.constants.ts`
  - `backend/src/backups/backup.types.ts`
  - `backend/src/config/env.validation.ts`
  - `backend/supabase/storage_backups_privado.sql` `[NUEVO]` *(si se usa bucket privado en Supabase Storage)*
- **Subtareas paso a paso:**
  1. Extender `BackupsService` para subir el archivo de respaldo generado (con su hash `sha256` y conteos de tablas/colecciones) a un almacenamiento externo persistente fuera del filesystem efímero de Render.
  2. Implementar política de retención configurable por variable de entorno (ej. conservar últimos `N` respaldos exitosos) sin eliminar registros de auditoría en `backup_records`.
  3. Mantener el saneamiento de errores (`backup-error.sanitizer.ts`) para impedir fugas de credenciales o rutas internas.
  4. Agregar pruebas unitarias en `backups.service.spec.ts` cubriendo carga exitosa, fallo de proveedor externo y limpieza por retención.
- **Criterio de aceptación (Definición de Hecho):**
  - Los respaldos sobreviven reinicios del contenedor en Render.
  - Solo `ADMINISTRADOR` puede disparar o descargar respaldos y toda operación queda registrada en `backup_records`.
  - Suite unitaria de `backend/` en verde.
- **Comandos de verificación obligatorios:**
  ```powershell
  npm --prefix backend test
  npm --prefix backend run build
  ```

---

### `F4-03` — Módulo de Adopciones (`S4-09`) en `mobile/`
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Antigravity MEDIUM`
- **Depende de:** `F1-03`
- **Commit exacto:** `feat(mobile): [F4-03] integrar catalogo y solicitudes de adopcion`
- **Siguiente ID:** `F4-04`
- **Trazabilidad ERS:** `RF-05`, `RF-08`, `RF-10`, Sec. 5.2 #7 y #10
- **Objetivo en español simple:** Integrar en `mobile/` la exploración de mascotas disponibles en refugios verificados, el envío de solicitudes privadas de adopción y la consulta de su estado.
- **Archivos / Carpetas reales a tocar:**
  - `mobile/src/services/adoptionsService.ts` `[NUEVO]`
  - `mobile/src/screens/AdoptionsCatalogScreen.tsx` `[NUEVO]`
  - `mobile/src/screens/AdoptionDetailScreen.tsx` `[NUEVO]`
  - `mobile/src/screens/MyAdoptionApplicationsScreen.tsx` `[NUEVO]`
  - *Referencia solo lectura en backend:* `backend/src/adoptions/adoptions.controller.ts` (`GET /api/v1/adoptions`, `POST /api/v1/adoptions/:petId/applications`, `GET /api/v1/adoptions/applications/mine`).
- **Subtareas paso a paso:**
  1. Crear `adoptionsService.ts` conectando catálogo público con filtros (especie, talla, convivencia) y endpoints autenticados de solicitudes.
  2. Construir `AdoptionsCatalogScreen.tsx` y `AdoptionDetailScreen.tsx` mostrando ficha médica y de conducta completa del refugio verificado.
  3. Construir formulario de solicitud privada y pantalla `MyAdoptionApplicationsScreen.tsx` sin alterar las decisiones abiertas sobre reintentos tras cancelación ni seguimiento postadopción (Sec. 5.2 #7 y #10).
- **Criterio de aceptación (Definición de Hecho):**
  - El ciudadano consulta mascotas reales en adopción, envía una solicitud privada y ve su estado actualizado.
  - `npx tsc --noEmit` en `mobile/` pasa limpio.
- **Comandos de verificación obligatorios:**
  ```powershell
  npx --prefix mobile tsc --noEmit
  npm --prefix backend test
  ```

---

### `F4-04` — Ciclo de vida de reportes (reunificación `RB-24` y reactivación 90 días `RF-32`/`RB-25`) en `mobile/` y verificación web
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Antigravity MEDIUM`
- **Depende de:** `F2-02`
- **Commit exacto:** `feat(reports): [F4-04] integrar ciclo de vida reunificacion y reactivacion 90 dias`
- **Siguiente ID:** `F4-05`
- **Trazabilidad ERS:** `RF-32`, `RB-24`, `RB-25`, Sec. 5.2 #3
- **Objetivo en español simple:** Permitir al propietario gestionar el ciclo de vida de sus reportes en `mobile/` (confirmación expresa de reunificación y reactivación tras aviso de 90 días) y confirmar su conexión en el portal web.
- **Archivos / Carpetas reales a tocar:**
  - `mobile/src/screens/MyReportsScreen.tsx` `[NUEVO]`
  - `mobile/src/services/reportsService.ts`
  - `frontend/src/components/reports/MyReportsPanel.tsx` *(verificar conexión real con `POST /api/v1/reports/:id/confirm-reunification` y `PATCH /api/v1/reports/:id/reactivate`)*
- **Subtareas paso a paso:**
  1. Construir `MyReportsScreen.tsx` en `mobile/` listando los reportes propios (`GET /api/v1/reports/mine`) con separación clara entre `estadoCaso` y `estadoPublicacion`.
  2. Integrar confirmación expresa de reunificación (`POST /api/v1/reports/:id/confirm-reunification`, `RB-24`) y reactivación/confirmación de vigencia de reportes `INACTIVO` (`PATCH /api/v1/reports/:id/reactivate`, `RF-32`, `RB-25`, respetando plazo parametrizable Sec. 5.2 #3).
  3. Verificar en `frontend/src/components/reports/MyReportsPanel.tsx` que ambas operaciones estén conectadas al backend real y bloqueen reactivación de casos cerrados definitivamente por moderación o reunificación.
- **Criterio de aceptación (Definición de Hecho):**
  - El propietario puede confirmar reunificación y reactivar reportes inactivos desde `mobile/` y `frontend/`.
  - Las 40 pruebas unitarias de `frontend/` y `npx tsc --noEmit` en `mobile/` pasan en verde.
- **Comandos de verificación obligatorios:**
  ```powershell
  npx --prefix mobile tsc --noEmit
  npm --prefix frontend run build
  npm --prefix frontend test
  ```

---

### `F4-05` — Denuncias ciudadanas (maltrato `RF-22` y retiro indebido confidencial `RF-30`) en `mobile/`
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Antigravity MEDIUM`
- **Depende de:** `F2-03`, `F4-01`
- **Commit exacto:** `feat(mobile): [F4-05] habilitar denuncias ciudadanas de maltrato y retiro indebido`
- **Siguiente ID:** `F4-06`
- **Trazabilidad ERS:** `RF-22`, `RF-30`, `RB-26`, `RNF-01`, `RNF-11`
- **Objetivo en español simple:** Habilitar en `mobile/` el envío y seguimiento de estado general de denuncias de maltrato animal y denuncias confidenciales de retiro indebido usando el bucket privado `evidencias-denuncias`.
- **Archivos / Carpetas reales a tocar:**
  - `mobile/src/services/moderationService.ts` `[NUEVO]`
  - `mobile/src/screens/ModerationScreen.tsx` `[NUEVO]`
  - `mobile/src/screens/CreateAbuseReportScreen.tsx` `[NUEVO]`
  - `mobile/src/screens/CreateUnlawfulRemovalScreen.tsx` `[NUEVO]`
  - *Referencia solo lectura en backend:* `backend/src/abuse-reports/` y `backend/src/unlawful-removals/`.
- **Subtareas paso a paso:**
  1. Conectar la subida de evidencias comprimidas desde `mobile/` exclusivamente al bucket privado `evidencias-denuncias/<uid>/<uuid>.<ext>` con limpieza ante fallo de envío.
  2. Construir formularios separados (sin mezclar colecciones) para `reportes_maltrato` (`RF-22`) y `denuncias_retiro_indebido` (`RF-30`).
  3. Mostrar en `ModerationScreen.tsx` el historial del usuario exponiendo únicamente el estado general de sus denuncias sin datos sensibles de terceros (`RB-26`).
- **Criterio de aceptación (Definición de Hecho):**
  - Ambas denuncias se envían al backend con evidencias en bucket privado y el denunciante consulta solo su estado general.
  - `npx tsc --noEmit` en `mobile/` pasa limpio.
- **Comandos de verificación obligatorios:**
  ```powershell
  npx --prefix mobile tsc --noEmit
  npm --prefix backend test
  ```

---

### `F4-06` — Intervenciones de rescate (`RESCATISTA`: 3 modalidades y registro de urgencia `RF-33`) en `mobile/`
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Antigravity HIGH`
- **Depende de:** `F2-03`, `F4-04`
- **Commit exacto:** `feat(mobile): [F4-06] implementar intervenciones de rescate y registro de urgencia`
- **Siguiente ID:** `F5-01`
- **Trazabilidad ERS:** `RF-33`, `RB-15`, `RB-16`, `RB-17`, `RB-18`, Sec. 5.2 #4
- **Objetivo en español simple:** Implementar en `mobile/` el módulo completo de intervenciones de rescate para usuarios con rol global `RESCATISTA`, cubriendo las 3 modalidades, invitaciones, cierre y registro posterior de emergencia.
- **Archivos / Carpetas reales a tocar:**
  - `mobile/src/services/interventionsService.ts` `[NUEVO]`
  - `mobile/src/screens/InterventionsScreen.tsx` `[NUEVO]`
  - `mobile/src/screens/CreateInterventionScreen.tsx` `[NUEVO]`
  - *Referencia solo lectura en backend:* `backend/src/interventions/interventions.controller.ts` y `interventions.service.ts`.
- **Subtareas paso a paso:**
  1. Habilitar el acceso operativo únicamente cuando el rol resuelto por PostgreSQL sea `RESCATISTA` (manteniendo la autorización estricta en backend).
  2. Soportar las 3 modalidades (`INDEPENDIENTE`, `COLABORACION`, `REFUGIO` — `RB-15`), respetando el límite de 2 rescatistas por intervención y 2 del mismo refugio por reporte (`RB-16`) y el flujo de invitación/aceptación obligatoria (`RB-17`).
  3. Implementar cierre con resultado o cancelación motivada (`RB-18`) y registro posterior por emergencia (`POSTERIOR_EMERGENCIA`, `RF-33`) con fecha declarada, motivo, descripción y evidencias, sin fijar un plazo rígido no aprobado (Sec. 5.2 #4).
- **Criterio de aceptación (Definición de Hecho):**
  - Un rescatista autenticado puede crear, aceptar invitaciones, cerrar y registrar intervenciones de emergencia desde `mobile/` reflejando todos los errores de regla de negocio del backend.
  - `npx tsc --noEmit` en `mobile/` pasa limpio.
- **Comandos de verificación obligatorios:**
  ```powershell
  npx --prefix mobile tsc --noEmit
  npm --prefix backend test
  ```

---

## FASE 5 — Motor de IA Visual + Detección Orientativa + Ranking Híbrido (Mes 4 — Plan C)

### `F5-01` — Creación de `ai-service/` (Python + FastAPI + Docker) para embeddings e indicador orientativo
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Antigravity HIGH`
- **Depende de:** `F0-02`
- **Commit exacto:** `feat(ai-service): [F5-01] crear microservicio fastapi de embeddings e indicador orientativo`
- **Siguiente ID:** `F5-02`
- **Trazabilidad ERS:** `RF-31`, `RNF-01`, `AGENTS.md` Sec. 12
- **Objetivo en español simple:** Crear el microservicio interno de IA en Python + FastAPI dentro de `ai-service/` para extraer embeddings visuales de mascotas y generar una señal estrictamente orientativa de posible alteración o generación por IA.
- **Archivos / Carpetas reales a tocar:**
  - `ai-service/Dockerfile` `[NUEVO]`
  - `ai-service/requirements.txt` `[NUEVO]`
  - `ai-service/.env.example` `[NUEVO]`
  - `ai-service/app/main.py` `[NUEVO]`
  - `ai-service/app/security.py` `[NUEVO]` *(autenticación por token interno compartido `X-Internal-Token`)*
  - `ai-service/app/embeddings.py` `[NUEVO]` *(OpenCLIP / CLIP ligero normalizado L2)*
  - `ai-service/app/forensics.py` `[NUEVO]` *(indicador heurístico/orientativo de posible imagen alterada o IA; nunca concluyente)*
  - `ai-service/tests/test_api.py` `[NUEVO]`
- **Subtareas paso a paso:**
  1. Crear API FastAPI con endpoints internos: `GET /health`, `POST /v1/embeddings` (vector normalizado + versión del modelo) y `POST /v1/image-authenticity` (puntaje orientativo + etiquetas explicativas + descargo de no conclusividad).
  2. Proteger los endpoints `/v1/*` mediante validación en tiempo constante de token interno compartido por variable de entorno (sin exponer el servicio públicamente).
  3. Empaquetar con `Dockerfile` reproducible y escribir pruebas unitarias con `pytest` validando auth interna, formatos inválidos y estructura de respuesta.
- **Criterio de aceptación (Definición de Hecho):**
  - `pytest` pasa al 100 % y `docker build` sobre `ai-service/` termina sin errores.
  - Todas las respuestas incluyen explícitamente el carácter orientativo conforme al `RF-31`.
  - Ninguna credencial o imagen sensible se guarda en el repositorio.
- **Comandos de verificación obligatorios:**
  ```powershell
  pytest ai-service/tests
  docker build -t petlink-ai-service:verify ./ai-service
  ```

---

### `F5-02` — Persistencia de embeddings e indexación vectorial asíncrona sin bloquear reportes
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Antigravity HIGH`
- **Depende de:** `F5-01`
- **Commit exacto:** `feat(backend): [F5-02] persistir embeddings e indexacion vectorial asincrona`
- **Siguiente ID:** `F5-03`
- **Trazabilidad ERS:** `RF-31`, `RNF-06`, `AGENTS.md` Sec. 7
- **Objetivo en español simple:** Almacenar los embeddings visuales de reportes con foto mediante un índice vectorial (`pgvector` en Supabase o MongoDB Atlas Vector Search) calculándolos de forma asíncrona al publicar el reporte.
- **Archivos / Carpetas reales a tocar:**
  - `backend/src/ai/ai-embedding.client.ts` `[NUEVO]`
  - `backend/src/ai/ai-vector-store.service.ts` `[NUEVO]`
  - `backend/src/ai/ai-vector-store.service.spec.ts` `[NUEVO]`
  - `backend/src/reports/reports.service.ts` *(disparo asíncrono no bloqueante tras crear reporte con fotos)*
  - `docs/BITACORA_INVESTIGACION.md` *(documentar elección `pgvector` vs Atlas Vector Search y pasos de activación sin recrear colecciones MongoDB existentes)*
- **Subtareas paso a paso:**
  1. Documentar y aplicar la opción vectorial elegida (priorizando `pgvector` en PostgreSQL para mantener intactos los validadores de `petlink_mongo`, o índice vectorial aditivo en Atlas sin recrear colecciones).
  2. Implementar el cálculo asíncrono del embedding al crearse un reporte con fotos: si `ai-service` tarda o falla, el reporte igual se guarda y el fallo queda registrado de forma controlada para reintento.
  3. Agregar pruebas unitarias validando persistencia, manejo de timeouts y no bloqueo del flujo de creación de reportes.
- **Criterio de aceptación (Definición de Hecho):**
  - Crear un reporte con foto no aumenta su latencia por espera síncrona de `ai-service`.
  - Los embeddings quedan persistidos y consultables por similitud coseno.
  - Todas las pruebas unitarias de `backend/` pasan en verde.
- **Comandos de verificación obligatorios:**
  ```powershell
  npm --prefix backend test
  npm --prefix backend run build
  ```

---

### `F5-03` — Evolución de `backend/src/ai/` hacia ranking híbrido con degradación segura
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Antigravity HIGH`
- **Depende de:** `F2-01`, `F5-02`
- **Commit exacto:** `feat(backend): [F5-03] evolucionar servicio ai a ranking hibrido con degradacion segura`
- **Siguiente ID:** `F5-04`
- **Trazabilidad ERS:** `RF-31`, `RB-12`, `RB-24`, `RNF-06`, Sec. 5.2 #8
- **Objetivo en español simple:** Evolucionar `POST /api/v1/ai/match-suggestions` para combinar similitud visual + cercanía geográfica (referencia 3 km) + ventana temporal + especie/talla, con umbral configurable y degradación segura.
- **Archivos / Carpetas reales a tocar:**
  - `backend/src/ai/ai.controller.ts`
  - `backend/src/ai/ai.service.ts`
  - `backend/src/ai/ai.service.spec.ts`
  - `backend/src/ai/ai-rate-limit.guard.ts`
  - `backend/src/ai/dto/match-suggestions.dto.ts`
  - `backend/src/config/env.validation.ts` *(parámetros configurables `AI_SERVICE_URL`, `AI_INTERNAL_TOKEN`, `AI_MATCH_CONFIDENCE_THRESHOLD`, `AI_TIMEOUT_MS`)*
- **Subtareas paso a paso:**
  1. Integrar en `AiService` el puntaje híbrido ponderado: similitud coseno visual + proximidad geográfica (radio inicial 3 km sin excluir candidatos más lejanos) + cercanía temporal + coincidencia de especie y talla.
  2. Parametrizar el umbral de confianza vía variable de entorno (`AI_MATCH_CONFIDENCE_THRESHOLD`) para no cerrar unilateralmente la decisión abierta Sec. 5.2 #8.
  3. Aplicar timeout estricto, conservar `AiRateLimitGuard` y garantizar **degradación segura**: si `ai-service` no responde, regresar al ranking heurístico existente informando en la respuesta que la comparación visual no estuvo disponible.
  4. Incluir en toda respuesta la salvaguarda explícita de carácter orientativo (`RF-31`, `RB-24`).
  5. Ampliar `ai.service.spec.ts` cubriendo ranking híbrido, timeout/degradación, rate-limiting y filtrado por umbral.
- **Criterio de aceptación (Definición de Hecho):**
  - `POST /api/v1/ai/match-suggestions` devuelve Top-5 sugerencias híbridas con puntaje orientativo y explicación.
  - Si `ai-service` cae, el endpoint responde correctamente en modo degradado sin error 500.
  - Toda la suite unitaria de `backend/` pasa en verde.
- **Comandos de verificación obligatorios:**
  ```powershell
  npm --prefix backend test
  npm --prefix backend run build
  ```

---

### `F5-04` — Interfaz móvil de búsqueda asistida por IA en `mobile/`
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Antigravity MEDIUM`
- **Depende de:** `F2-03`, `F5-03`
- **Commit exacto:** `feat(mobile): [F5-04] crear pantalla de busqueda asistida por ia orientativa`
- **Siguiente ID:** `F5-05`
- **Trazabilidad ERS:** `RF-31`, `RB-24`, `RNF-04`
- **Objetivo en español simple:** Construir la pantalla móvil de búsqueda asistida por IA permitiendo subir una foto o elegir un reporte activo y mostrar Top-5 sugerencias con aviso claro de revisión humana.
- **Archivos / Carpetas reales a tocar:**
  - `mobile/src/services/aiService.ts` `[NUEVO]`
  - `mobile/src/screens/AiMatchScreen.tsx` `[NUEVO]`
  - `mobile/src/navigation/MainTabs.tsx`
- **Subtareas paso a paso:**
  1. Conectar `aiService.ts` con `POST /api/v1/ai/match-suggestions`, propagando mensajes claros ante rate-limit (`429`) o modo degradado.
  2. Permitir en `AiMatchScreen.tsx` subir una foto comprimida (< 500 KB) o seleccionar uno de los reportes propios activos.
  3. Mostrar hasta Top-5 sugerencias con puntaje orientativo, distancia aproximada, navegación al detalle del reporte y aviso prominente de que el resultado requiere verificación humana (`RF-31`, `RB-24`).
- **Criterio de aceptación (Definición de Hecho):**
  - El usuario obtiene sugerencias orientativas en `mobile/` con aviso visible y manejo limpio de errores o modo degradado.
  - `npx tsc --noEmit` en `mobile/` pasa limpio.
- **Comandos de verificación obligatorios:**
  ```powershell
  npx --prefix mobile tsc --noEmit
  ```

---

### `F5-05` — Script reproducible de evaluación académica (Top-3, Top-5 y umbrales sobre dataset controlado)
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Antigravity MEDIUM`
- **Depende de:** `F5-01`, `F5-03`
- **Commit exacto:** `test(ai-service): [F5-05] crear script reproducible de evaluacion top3 top5 y umbrales`
- **Siguiente ID:** `F6-01`
- **Trazabilidad ERS:** `RF-31`, Sec. 5.2 #8, `AGENTS.md` Sec. 7
- **Objetivo en español simple:** Crear un script reproducible en Python para medir precisión Top-3, precisión Top-5, sensibilidad a umbrales y tasa de falsos positivos sobre un dataset local controlado sin tocar la BD de producción.
- **Archivos / Carpetas reales a tocar:**
  - `ai-service/evaluation/evaluate_ranking.py` `[NUEVO]`
  - `ai-service/evaluation/README.md` `[NUEVO]` *(estructura esperada del dataset local de prueba e instrucciones de ejecución)*
  - `ai-service/tests/test_evaluation.py` `[NUEVO]`
- **Subtareas paso a paso:**
  1. Implementar `evaluate_ranking.py` leyendo un manifiesto local de pares de prueba (sin conectarse a PostgreSQL ni MongoDB compartidos).
  2. Calcular y exportar en JSON/Markdown: precisión **Top-3**, precisión **Top-5**, barrido de umbrales de confianza (para informar Sec. 5.2 #8) y tasa de falsos positivos del indicador orientativo de imágenes alteradas.
  3. Agregar pruebas unitarias en `test_evaluation.py` verificando el cálculo matemático de métricas sobre datos sintéticos en memoria.
- **Criterio de aceptación (Definición de Hecho):**
  - El script genera un reporte reproducible sin insertar ni leer datos de las bases compartidas.
  - `pytest ai-service/tests` pasa al 100 %.
- **Comandos de verificación obligatorios:**
  ```powershell
  pytest ai-service/tests
  ```

---

## FASE 6 — Donaciones Móviles, Contacto Seguro, Resiliencia y Métricas RNF (Mes 5)

### `F6-01` — Donaciones con Mercado Pago en `mobile/` (navegador embebido, deep links y webhook)
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Antigravity HIGH`
- **Depende de:** `F0-04`, `F1-03`
- **Commit exacto:** `feat(mobile): [F6-01] integrar donaciones mercado pago con deep link y webhook`
- **Siguiente ID:** `F6-02`
- **Trazabilidad ERS:** `RF-16`, `RF-17`, `RB-06`, `RNF-02`
- **Objetivo en español simple:** Habilitar donaciones desde `mobile/` exclusivamente hacia refugios `APROBADO`, abriendo el checkout de Mercado Pago en navegador embebido y confirmando el estado únicamente vía webhook en servidor.
- **Archivos / Carpetas reales a tocar:**
  - `mobile/app.json` *(esquema de deep link `petlink://`)*
  - `mobile/src/screens/DonateShelterScreen.tsx` `[NUEVO]`
  - `mobile/src/screens/MyDonationsScreen.tsx` `[NUEVO]`
  - `mobile/src/services/donationsService.ts` `[NUEVO]`
  - *Referencia solo lectura en backend:* `backend/src/donations/donations.controller.ts` y `backend/src/donations/donations.service.ts`.
- **Subtareas paso a paso:**
  1. Listar únicamente refugios con estado `APROBADO` (`GET /api/v1/shelters`) y permitir iniciar checkout de donación (`POST /api/v1/donations/checkout`).
  2. Abrir la URL de Mercado Pago con `expo-web-browser` y configurar el retorno por *deep link* `petlink://donation-return`.
  3. Al volver a la app, consultar el estado oficial de la donación en el backend (`GET /api/v1/donations/mine`) sin marcar jamás la donación como aprobada por el mero retorno del navegador (`RB-06`, `RNF-02`).
- **Criterio de aceptación (Definición de Hecho):**
  - Solo refugios `APROBADO` permiten donar; nunca se capturan datos de tarjeta en la app.
  - El retorno por `petlink://donation-return` reabre la app y refleja el estado conciliado por webhook en servidor.
- **Comandos de verificación obligatorios:**
  ```powershell
  npx --prefix mobile tsc --noEmit
  npm --prefix backend test
  ```

---

### `F6-02` — Canal de contacto mediado seguro en `backend/` (endpoints, privacidad y pruebas unitarias)
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Antigravity HIGH`
- **Depende de:** `F0-02`, `F2-01`
- **Commit exacto:** `feat(backend): [F6-02] implementar canal de contacto mediado seguro y pruebas`
- **Siguiente ID:** `F6-03`
- **Trazabilidad ERS:** `RB-10`, `RB-11`, `RNF-01`, `RNF-10`, `RNF-11`
- **Objetivo en español simple:** Implementar en `backend/` los endpoints de mensajería mediada asociada a reportes activos para coordinar ayuda sin exponer teléfonos, correos ni domicilios exactos.
- **Archivos / Carpetas reales a tocar:**
  - `backend/prisma/schema.prisma` y migración aditiva `backend/prisma/migrations/<timestamp>_add_mediated_messages/migration.sql` `[NUEVO]`
  - `backend/src/messages/` `[NUEVO]` (`messages.module.ts`, `messages.controller.ts`, `messages.service.ts`, `messages.service.spec.ts`, `dto/send-message.dto.ts`)
  - `backend/src/app.module.ts`
- **Subtareas paso a paso:**
  1. Crear modelo aditivo en Prisma para hilos y mensajes mediados vinculados a `reportId` y participantes autenticados (`senderId`, `recipientId`, contenido validado, `createdAt` generado en servidor).
  2. Implementar endpoints protegidos con `JwtAuthGuard` verificando que el usuario solo acceda a hilos donde participa (o `ADMINISTRADOR` en auditoría), omitiendo siempre `email`, `phone` y dirección exacta en las respuestas.
  3. Escribir pruebas unitarias en `messages.service.spec.ts` cubriendo aislamiento de hilos (`403`), validación de contenido y ausencia de datos privados en los DTOs de respuesta.
- **Criterio de aceptación (Definición de Hecho):**
  - `prisma validate` pasa sin errores y la migración es aditiva.
  - Un tercero ajeno al hilo recibe `403 Forbidden`.
  - Todas las pruebas unitarias de `backend/` pasan en verde.
- **Comandos de verificación obligatorios:**
  ```powershell
  npm --prefix backend run prisma:validate
  npm --prefix backend test
  npm --prefix backend run build
  ```

---

### `F6-03` — Interfaz del canal de contacto mediado seguro en `mobile/`
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Antigravity MEDIUM`
- **Depende de:** `F2-02`, `F6-02`
- **Commit exacto:** `feat(mobile): [F6-03] crear interfaz de contacto mediado seguro en reportes`
- **Siguiente ID:** `F6-04`
- **Trazabilidad ERS:** `RB-10`, `RB-11`, `RNF-04`, `RNF-11`
- **Objetivo en español simple:** Construir la pantalla de conversación mediada en `mobile/` accesible desde reportes activos para que el reportante y un ciudadano con información coordinen con privacidad.
- **Archivos / Carpetas reales a tocar:**
  - `mobile/src/services/messagesService.ts` `[NUEVO]`
  - `mobile/src/screens/ReportContactScreen.tsx` `[NUEVO]`
  - `mobile/src/screens/ReportDetailScreen.tsx` *(acceso al canal de contacto mediado)*
- **Subtareas paso a paso:**
  1. Conectar `messagesService.ts` con los endpoints de `backend/src/messages/` manejando errores HTTP explícitos.
  2. Construir `ReportContactScreen.tsx` mostrando historial de mensajes, aviso preventivo de seguridad (no compartir datos bancarios ni direcciones exactas) y envío validado.
  3. Confirmar que la UI muestra alias/nombre público mínimo sin teléfonos ni correos.
- **Criterio de aceptación (Definición de Hecho):**
  - Dos usuarios autenticados pueden intercambiar mensajes sobre un reporte activo desde `mobile/` sin revelar teléfono ni correo.
  - `npx tsc --noEmit` en `mobile/` pasa limpio.
- **Comandos de verificación obligatorios:**
  ```powershell
  npx --prefix mobile tsc --noEmit
  ```

---

### `F6-04` — Resiliencia en calle para `mobile/` (caché local y cola de borradores sin conexión)
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Antigravity MEDIUM`
- **Depende de:** `F2-03`, `F3-01`
- **Commit exacto:** `feat(mobile): [F6-04] agregar cache local y cola de borradores sin conexion`
- **Siguiente ID:** `F6-05`
- **Trazabilidad ERS:** `RF-24`, `RNF-04`, `RNF-07`
- **Objetivo en español simple:** Permitir consultar los últimos reportes cercanos en caché y guardar borradores locales de reportes/avistamientos cuando falle la señal celular en calle, con reintento explícito al recuperar red.
- **Archivos / Carpetas reales a tocar:**
  - `mobile/src/services/offlineCacheService.ts` `[NUEVO]`
  - `mobile/src/services/draftQueueService.ts` `[NUEVO]`
  - `mobile/src/components/OfflineBanner.tsx` `[NUEVO]`
  - `mobile/src/screens/HomeReportsScreen.tsx`
  - `mobile/src/screens/CreateReportScreen.tsx`
  - `mobile/src/screens/CreateSightingScreen.tsx`
- **Subtareas paso a paso:**
  1. Almacenar en caché local la última respuesta válida de reportes cercanos con marca de tiempo visible ("Mostrando última actualización de HH:MM" — nunca ocultar silenciosamente la falta de red).
  2. Implementar una cola local de borradores para reportes y avistamientos pendientes de envío cuando no haya conectividad, mostrando un indicador visible y botón de reintento al recuperar señal.
  3. Garantizar que al reintentar el envío se preserve `eventDate` original declarada y se genere `capturedAt`/`createdAt` al llegar al servidor (`RF-24`).
- **Criterio de aceptación (Definición de Hecho):**
  - En modo avión, la app muestra el banner de sin conexión, permite leer reportes cacheados con su hora y guarda borradores sin perder texto ni foto.
  - Al restaurar conexión, el borrador se envía correctamente sin duplicarse.
- **Comandos de verificación obligatorios:**
  ```powershell
  npx --prefix mobile tsc --noEmit
  ```

---

### `F6-05` — Calidad automatizada (`.gitlab-ci.yml`) y monitoreo opcional de errores
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Antigravity MEDIUM`
- **Depende de:** `F5-03`, `F6-02`
- **Commit exacto:** `ci(gitlab): [F6-05] configurar pipeline ci y monitoreo opcional de errores`
- **Siguiente ID:** `F6-06`
- **Trazabilidad ERS:** `RNF-07`, `AGENTS.md` Sec. 6
- **Objetivo en español simple:** Automatizar validaciones de compilación y pruebas en cada push a `develop` mediante `.gitlab-ci.yml` y habilitar configuración opcional de monitoreo de errores por variable de entorno.
- **Archivos / Carpetas reales a tocar:**
  - `.gitlab-ci.yml` `[NUEVO]`
  - `backend/src/config/env.validation.ts` *(variable opcional `SENTRY_DSN` sin secretos)*
  - `mobile/.env.example` *(variable opcional `EXPO_PUBLIC_SENTRY_DSN`)*
- **Subtareas paso a paso:**
  1. Crear `.gitlab-ci.yml` ejecutando en cada push/MR a `develop`: `backend` (`npm test` + `npm run build`), `frontend` (`npm test` + `npm run build`), `mobile` (`npx tsc --noEmit`) y `ai-service` (`pytest`).
  2. Documentar e integrar de forma opcional y segura (solo si el DSN está definido en entorno) la captura de errores no controlados para `backend/` y `mobile/`.
- **Criterio de aceptación (Definición de Hecho):**
  - `.gitlab-ci.yml` refleja los comandos reales de cada paquete sin secretos incrustados.
  - Las suites locales de `backend/`, `frontend/` y `mobile/` siguen en verde.
- **Comandos de verificación obligatorios:**
  ```powershell
  npm --prefix backend test
  npm --prefix frontend test
  npx --prefix mobile tsc --noEmit
  ```

---

### `F6-06` — Metodología y scripts de medición de carga/latencia para `RNF-06` y `RNF-07`
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Antigravity MEDIUM`
- **Depende de:** `F2-01`, `F6-05`
- **Commit exacto:** `test(perf): [F6-06] definir metodologia y scripts de medicion rnf06 y rnf07`
- **Siguiente ID:** `F7-01`
- **Trazabilidad ERS:** `RNF-06`, `RNF-07`, Sec. 5.2 #9
- **Objetivo en español simple:** Definir la metodología formal de pruebas de rendimiento y disponibilidad (Sec. 5.2 #9) e implementar un script reproducible para medir latencia `<= 3 s` en `>= 95 %` de consultas (`RNF-06`).
- **Archivos / Carpetas reales a tocar:**
  - `docs/METODOLOGIA_RNF06_RNF07.md` `[NUEVO]`
  - `backend/scripts/benchmark-rnf06.mjs` `[NUEVO]` *(script de solo lectura sobre endpoints GET en entorno controlado)*
- **Subtareas paso a paso:**
  1. Documentar en `docs/METODOLOGIA_RNF06_RNF07.md` el protocolo formal (concurrencia, tamaño de muestra, percentiles p50/p95/p99, exclusión de mantenimiento programado y monitoreo externo de `/api/v1/health` para proyectar 99 % de disponibilidad — `RNF-07`).
  2. Implementar `backend/scripts/benchmark-rnf06.mjs` midiendo latencia de `GET /api/v1/reports` y `GET /api/v1/reports/nearby` sin escribir datos en BD y reportando cumplimiento del umbral `<= 3 s` en `>= 95 %` (`RNF-06`).
- **Criterio de aceptación (Definición de Hecho):**
  - El script ejecuta únicamente lecturas GET y produce un resumen claro con p50, p95 y porcentaje `<= 3 s`.
  - Metodología lista para anexar al informe de investigación.
- **Comandos de verificación obligatorios:**
  ```powershell
  node --check backend/scripts/benchmark-rnf06.mjs
  npm --prefix backend test
  ```

---

## FASE 7 — Empaquetado, QA Físico y Piloto de Investigación (Mes 6)

### `F7-01` — Configuración de EAS Build (`mobile/eas.json`) para Android APK e iOS de prueba
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Antigravity MEDIUM`
- **Depende de:** `F6-04`
- **Commit exacto:** `chore(mobile): [F7-01] configurar eas build para apk android e ios de prueba`
- **Siguiente ID:** `F7-02`
- **Trazabilidad ERS:** `RNF-08`
- **Objetivo en español simple:** Configurar los perfiles de empaquetado de Expo Application Services (EAS) para generar instaladores reproducibles de pruebas internas (APK Android y perfil de prueba iOS).
- **Archivos / Carpetas reales a tocar:**
  - `mobile/eas.json` `[NUEVO]`
  - `mobile/app.json` *(bundleIdentifier, package, permisos declarados de cámara, ubicación y notificaciones)*
- **Subtareas paso a paso:**
  1. Configurar `mobile/eas.json` con perfiles `development`, `preview` (generando `.apk` distribuible para pilotos Android) y `production` sin incrustar secretos en el archivo.
  2. Verificar en `mobile/app.json` las descripciones en español de permisos de cámara, ubicación y notificaciones.
  3. Validar la configuración de compilación y documentar el comando exacto de generación de APK para el equipo.
- **Criterio de aceptación (Definición de Hecho):**
  - `mobile/eas.json` y `mobile/app.json` son válidos y `npx tsc --noEmit` pasa sin errores.
  - Se genera un APK de prueba instalable en Android físico.
- **Comandos de verificación obligatorios:**
  ```powershell
  npx --prefix mobile tsc --noEmit
  ```

---

### `F7-02` — Matriz de QA integral en dispositivos físicos y verificación cruzada contra ERS v2.2
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Manual`
- **Depende de:** `F7-01`, `F6-06`
- **Commit exacto:** `docs(qa): [F7-02] registrar matriz qa integral en dispositivos fisicos`
- **Siguiente ID:** `F7-03`
- **Trazabilidad ERS:** `RF-01`..`RF-33`, `RNF-01`..`RNF-12`, `RB-01`..`RB-26`
- **Objetivo en español simple:** Ejecutar la matriz completa de pruebas integrales en teléfonos físicos reales y portal web desplegado antes de abrir el piloto con usuarios externos.
- **Archivos / Carpetas reales a tocar:**
  - `docs/BITACORA_INVESTIGACION.md` *(resultados y evidencias de la matriz QA)*
- **Subtareas paso a paso:**
  1. Validar permisos de GPS y cámara (aceptados y rechazados) en dispositivos físicos.
  2. Verificar privacidad geográfica en mapa y push (`RB-11`, `RNF-11`) y anonimato de informantes (`RB-10`).
  3. Validar sesión única entre portal web y app móvil (`401 SESSION_REVOKED`).
  4. Validar notificaciones push deduplicadas con la app en segundo plano y cerrada (`RF-15`, `RNF-12`).
  5. Validar donaciones Mercado Pago Sandbox con retorno por deep link y webhook (`RB-06`).
  6. Validar intervenciones de rescate (`RB-15`..`RB-18`), denuncias confidenciales (`RB-26`) y degradación segura de IA cuando `ai-service` se detiene (`RF-31`).
- **Criterio de aceptación (Definición de Hecho):**
  - Todos los escenarios críticos de la matriz pasan en dispositivos físicos reales sin fallos bloqueantes.
  - Evidencia completa registrada en `docs/BITACORA_INVESTIGACION.md`.
- **Comandos de verificación obligatorios:**
  ```powershell
  npm --prefix backend test
  npm --prefix frontend test
  npx --prefix mobile tsc --noEmit
  pytest ai-service/tests
  ```

---

### `F7-03` — Paquete metodológico del piloto de investigación y cierre de recomendaciones (ERS Sec. 5.2)
- **Estado:** `[ ] Pendiente`
- **Responsable / Nivel Antigravity:** `Manual` / `Antigravity LOW`
- **Depende de:** `F7-02`
- **Commit exacto:** `docs(research): [F7-03] crear paquete metodologico del piloto y cierre ers 5 2`
- **Siguiente ID:** `FIN (Etapa 3 — Piloto e Investigación)`
- **Trazabilidad ERS:** `RF-15`, `RF-31`, `RNF-06`, `RNF-07`, Sec. 5.2 (#1 a #10)
- **Objetivo en español simple:** Consolidar los instrumentos de medición para los 6 meses de piloto en campo (SUS, tiempos de avistamiento, precisión IA y recomendaciones basadas en evidencia para las 10 decisiones abiertas del ERS).
- **Archivos / Carpetas reales a tocar:**
  - `docs/PILOTO_INSTRUMENTOS_INVESTIGACION.md` `[NUEVO]`
  - `docs/RECOMENDACIONES_DECISIONES_ERS_5_2.md` `[NUEVO]`
  - `PLAN.md` *(actualizar estado de Fase 7)*
- **Subtareas paso a paso:**
  1. Redactar en `docs/PILOTO_INSTRUMENTOS_INVESTIGACION.md`:
     - Cuestionario **SUS (*System Usability Scale*)** adaptado al contexto de PETLINK (ciudadanos, rescatistas y refugios).
     - Plantilla estandarizada de registro de **tiempos al primer avistamiento** (con push vs. búsqueda manual).
     - Protocolo reproducible de evaluación de **precisión Top-3 / Top-5** y falsos positivos de IA (`F5-05`).
  2. Redactar `docs/RECOMENDACIONES_DECISIONES_ERS_5_2.md` estructurando las evidencias técnicas recolectadas durante `F0`–`F7` y las propuestas formales a someter a aprobación para cada una de las **10 decisiones abiertas de la Sección 5.2 del ERS v2.2**.
- **Criterio de aceptación (Definición de Hecho):**
  - Instrumentos listos para aplicación inmediata en Etapa 3 (Meses 7–12).
  - Ninguna decisión abierta de la Sección 5.2 aparece cerrada sin aprobación; todas cuentan con recomendación fundamentada para decisión del equipo y dirección académica.
- **Comandos de verificación obligatorios:**
  ```powershell
  git status --short
  ```
