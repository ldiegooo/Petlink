# PLAN MAESTRO DE EVOLUCIÓN — PETLINK (2026–2027)

**Proyecto:** PETLINK — Plataforma Unificada de Localización Comunitaria de Mascotas Extraviadas y Adopción Responsable  
**Horizonte:** 6 meses de desarrollo (Etapas 1 y 2) + 6 meses de piloto en campo e investigación académica (Etapa 3)  
**Marco Normativo:** Especificación de Requisitos de Software (IEEE 29148) — **ERS Consolidado v2.2** (`docs/PETLINK_ERS_Final.docx`) y [`AGENTS.md`](./AGENTS.md)  
**Línea Base Histórica:** Sprints 1–4 documentados en [`PLAN_SPRINTS.md`](./PLAN_SPRINTS.md) y [`docs/BITACORA.md`](./docs/BITACORA.md)

> **Principio rector:** El ERS Consolidado v2.2 prevalece en requisitos funcionales (`RF-01`..`RF-33`), no funcionales (`RNF-01`..`RNF-12`) y reglas de negocio (`RB-01`..`RB-26`). Las **10 decisiones abiertas de la Sección 5.2 del ERS** se conservan explícitamente parametrizables y sujetas a validación empírica; nunca se asumen como cerradas de forma unilateral.

---

## 1. Línea Base Verificada (Cierre de Código Sprint 4)

A la fecha de cierre de código del Sprint 4 (referencia [`PLAN_SPRINTS.md`](./PLAN_SPRINTS.md)), el repositorio cuenta con:

- **Prioridad funcional del producto (ERS v2.2):** **70 %** localización comunitaria de mascotas extraviadas / **30 %** adopción responsable y apoyo a refugios verificados.
- **Modelo estricto de roles globales (`backend/prisma/schema.prisma`):** únicamente **`USUARIO`**, **`RESCATISTA`** y **`ADMINISTRADOR`**. El cargo de **Responsable Principal** de un refugio es una vinculación de propiedad sobre la entidad `Shelter` (`ownerId`), nunca un cuarto rol global.
- **`backend/` (NestJS 10 + TypeScript + Prisma 7 / PostgreSQL Supabase + Mongoose 8 / MongoDB Atlas):**
  - **229 pruebas unitarias en verde** (`npm test` en `backend/`, ejecutadas en aislamiento).
  - Módulos existentes en `backend/src/`: `auth`, `users`, `shelters`, `rescuers`, `adoptions`, `donations`, `reports`, `sightings`, `interventions`, `abuse-reports`, `unlawful-removals`, `ai`, `backups`, `prisma`, `database`, `config`.
  - **Estado de despliegue:** código probado en aislamiento; migraciones productivas en Supabase, auditoría real de índices y despliegue en producción pendientes en **Fase 0**.
- **`frontend/` (React 18 + TypeScript 5 + Vite 6 + Tailwind CSS 3.4 + Leaflet / OpenStreetMap):**
  - **40 pruebas unitarias en verde** (`npm test` con `node --test tests/*.test.ts` en `frontend/`).
  - Cobertura de vistas ciudadanas, panel de refugios, panel de rescatistas y panel de administración; ajustes visuales de Tailwind v3 y despliegue pendientes en **Fase 0**.

---

## 2. Arquitectura Objetivo: 2 Caras, 1 Backend Compartido

Para responder a la auditoría académica y a las necesidades reales de uso en calle, PETLINK evoluciona hacia una arquitectura cliente dual sobre una única API REST compartida:

```text
┌──────────────────────────────┐      ┌──────────────────────────────────────────┐
│  frontend/ (Portal Web)      │      │  mobile/ [NUEVO] (App Nativa Expo)       │
│  React + TS + Vite + Tailwind│      │  React Native + Expo + TypeScript        │
│  + OpenStreetMap / Leaflet   │      │  Cámara, GPS real, Radio, Push, IA       │
│                              │      │                                          │
│  Público: Refugios           │      │  Público: Ciudadanos y Rescatistas       │
│  (Responsable Principal) y   │      │  (operación en calle y comunidad)        │
│  Administradores             │      │                                          │
└──────────────┬───────────────┘      └────────────────────┬─────────────────────┘
               │              HTTPS / REST + JWT           │
               └──────────────────────┬────────────────────┘
                                      ▼
                    ┌───────────────────────────────────┐
                    │  backend/ (NestJS API REST)       │
                    │  Orquestador de reglas de negocio,│
                    │  sesión única, push y puente IA   │
                    └───────┬───────────────┬───────────┘
                            │               │
         ┌──────────────────┘               ├──────────────────────────┐
         ▼                                  ▼                          ▼
┌─────────────────────┐        ┌─────────────────────────┐   ┌────────────────────────┐
│ PostgreSQL Supabase │        │ MongoDB Atlas           │   │ ai-service/ [NUEVO]    │
│ (Prisma ORM + Auth  │        │ (petlink_mongo,         │   │ Fase 5 — Plan C        │
│  + Storage + RLS)   │        │  5 colecciones,         │   │ Python + FastAPI +     │
│                     │        │  22 índices, 2dsphere)  │   │ Docker (RF-31 interno) │
└─────────────────────┘        └─────────────────────────┘   └────────────────────────┘
```

### Responsabilidades por componente

| Componente | Stack | Estado | Responsabilidad principal |
| :--- | :--- | :--- | :--- |
| `backend/` | Node.js, NestJS, Prisma, Mongoose | Existente (evoluciona en F2–F6) | API REST compartida (`/api/v1/*`), validación de reglas ERS, sesión única (`activeSessionId`), consultas geoespaciales, motor push y puente seguro hacia IA. |
| `frontend/` | React 18, TypeScript, Vite, Tailwind 3.4, Leaflet/OSM | Existente (cierre en F0, soporte F4) | Portal Web especializado para **Refugios (Responsable Principal)** y **Administradores**: verificación de refugios/rescatistas, moderación de denuncias confidenciales, dictamen de adopciones y gestión de respaldos. |
| `mobile/` `[NUEVO]` | React Native, Expo, TypeScript | Nuevo (Fases F1–F7) | App Móvil nativa para **Ciudadanos y Rescatistas**: reporte rápido con cámara comprimida, GPS real, mapa con zonas aproximadas, filtro por radio, alertas push, avistamientos, intervenciones de rescate, adopciones, denuncias, donaciones, guías estáticas y búsqueda asistida por IA. |
| `ai-service/` `[NUEVO]` | Python, FastAPI, Docker | Nuevo (Fase F5 — Plan C) | Microservicio interno protegido por token compartido: extracción de embeddings visuales y señal orientativa de posible imagen alterada o generada por IA (**RF-31**, nunca concluyente). |

---

## 3. Estrategia en Dos Etapas de Desarrollo + Piloto (Plan A → Plan C)

1. **Etapa 1 — Vacaciones (Semanas 1 a 8 · Plan A · Equipo de 1–2 personas):**
   - **Fases F0 a F3** — Backlog detallado en [`docs/TAREAS_FASE1_VACACIONES.md`](./docs/TAREAS_FASE1_VACACIONES.md).
   - **Meta:** cerrar y desplegar el portal web + backend en producción (Render + Vercel/Netlify + Supabase), lanzar la base móvil en Expo, habilitar geolocalización real con radio de distancia y cámara comprimida, y validar en campo los avistamientos y alertas push de proximidad en 2 teléfonos físicos.
2. **Etapa 2 — Semestre (Meses 3 a 6 · Plan C + Endurecimiento):**
   - **Fases F4 a F7** — Backlog detallado en [`docs/TAREAS_FASE2_SEMESTRE_IA.md`](./docs/TAREAS_FASE2_SEMESTRE_IA.md).
   - **Meta:** cerrar brechas de confidencialidad y respaldos, completar módulos ciudadanos/rescatista en `mobile/`, desplegar el microservicio de IA visual (`ai-service/`) con ranking híbrido, integrar donaciones móviles y contacto seguro mediado, instrumentar métricas RNF-06/RNF-07 y empaquetar con EAS Build para piloto.
3. **Etapa 3 — Piloto e Investigación (Meses 7 a 12):**
   - Evaluación controlada en campo con ciudadanos, rescatistas y refugios locales de Morelia.
   - Recolección sistemática de evidencia empírica, análisis de resultados frente a las hipótesis de investigación y redacción de informe/tesis académica respaldada por [`docs/BITACORA_INVESTIGACION.md`](./docs/BITACORA_INVESTIGACION.md).

---

## 4. Trazabilidad a Reglas Críticas del ERS Consolidado v2.2

| Área crítica | Requisitos / Reglas ERS | Aplicación obligatoria en la evolución |
| :--- | :--- | :--- |
| **Privacidad geográfica y anonimato** | `RB-10`, `RB-11`, `RNF-11` | Las vistas públicas web y móvil muestran únicamente **zonas aproximadas** (coordenadas redondeadas / círculos de área), nunca domicilios exactos. Los informantes de avistamientos permanecen anónimos públicamente; su `usuarioId` se conserva solo para auditoría interna. |
| **Proximidad y alertas push** | `RF-15`, `RB-12`, `RB-13`, `RNF-12` | Radio inicial de referencia de **3 km** sin bloquear registros ni consultas fuera de ese radio. Toda alerta push aplica **deduplicación y límites de frecuencia (rate-limiting)** parametrizables por entorno. |
| **Marcas temporales inmutables** | `RF-24`, `RB-14`, `RNF-10` | Se distingue estrictamente `eventDate` (declarada por el usuario) de `capturedAt` y `createdAt` (generados exclusivamente en el servidor). El cliente nunca puede sobrescribir marcas temporales de servidor. |
| **Alcance orientativo de la IA** | `RF-31`, `RB-24` | La IA visual y la detección de imágenes alteradas son **estrictamente orientativas**: no identifican de forma concluyente, no rechazan evidencias automáticamente, no confirman reunificación ni ejecutan decisiones administrativas. |
| **Confidencialidad de denuncias** | `RF-30`, `RB-26` | Las denuncias de retiro/traslado indebido y sus evidencias se almacenan en bucket privado (`evidencias-denuncias`) con RLS y URLs firmadas temporales exclusivamente para personal autorizado. |
| **Ciclo de vida y reunificación** | `RF-32`, `RB-24`, `RB-25` | Separación estricta entre `estadoCaso` y `estadoPublicacion`. La reunificación exige confirmación expresa de entrega o familia; la inactivación tras 90 días no equivale a reunificación. |

### 4.1 Tratamiento de las 10 Decisiones Abiertas (Sección 5.2 del ERS v2.2)

Ninguna de las siguientes decisiones se cierra de forma unilateral en código; se implementan con parámetros configurables o salvaguardas conservadoras y se evalúan formalmente durante el desarrollo y el piloto:

| # | Decisión abierta (ERS Sec. 5.2) | Postura técnica durante F0–F7 | Fase / Experimento de evaluación |
| :---: | :--- | :--- | :--- |
| 1 | Autoridad que valida avistamientos | Conservar moderación actual restringida sin automatizar cambios de estado del reporte. | Fase 3 (`F3-01`) y Fase 7 (`F7-03`) |
| 2 | Perfiles administrativos facultados para dictaminar denuncias `RF-30` | Mantener acceso restringido a `ADMINISTRADOR` activo con auditoría; no crear subroles sin aprobación. | Fase 4 (`F4-01`) y Fase 7 (`F7-03`) |
| 3 | Plazo adicional tras el aviso de confirmación de reportes a los 90 días | Mantener plazo adicional parametrizable por variable de entorno. | Fase 4 (`F4-04`) y Fase 7 (`F7-03`) |
| 4 | Plazo máximo y procedimiento para registro posterior de emergencia (`RF-33`) | Exigir motivo, fecha declarada y evidencias sin fijar un límite de horas rígido no aprobado. | Fase 4 (`F4-06`) y Fase 7 (`F7-03`) |
| 5 | Parámetros de rate-limiting y deduplicación de notificaciones (`RNF-12`) | Implementar ventanas y topes configurables por variables de entorno en `backend/`. | Fase 3 (`F3-03`) y Piloto (Etapa 3) |
| 6 | Si el radio de 3 km será ajustable por el usuario | Usar 3 km como valor inicial por defecto y exponer preferencia configurable sin cerrar la política final. | Fase 2 (`F2-01`, `F2-02`) y Fase 3 (`F3-02`) |
| 7 | Política de reintento tras cancelación voluntaria de solicitud de adopción | Conservar restricciones actuales de PostgreSQL/Prisma sin modificarlas por inferencia. | Fase 4 (`F4-03`) y Fase 7 (`F7-03`) |
| 8 | Umbral de confianza de la IA (`RF-31`) | Parametrizar umbral en `backend/` y calibrarlo empíricamente con el dataset de evaluación. | Fase 5 (`F5-03`, `F5-05`) y Piloto |
| 9 | Metodología formal de pruebas de rendimiento (`RNF-06`) y disponibilidad (`RNF-07`) | Definir protocolo reproducible, escenarios de carga y métricas de uptime antes del piloto. | Fase 6 (`F6-06`) y Fase 7 (`F7-03`) |
| 10 | Participación del adoptante en el seguimiento postadopción | Mantener el registro de seguimientos sin asumir obligaciones adicionales no aprobadas. | Fase 4 (`F4-03`) y Fase 7 (`F7-03`) |

---

## 5. Métricas Medibles del Proyecto de Investigación

1. **Desempeño de la IA orientativa (`RF-31`, Sec. 5.2 #8):**
   - Precisión **Top-3** y **Top-5** del ranking híbrido (embedding visual + proximidad + tiempo + rasgos) sobre dataset controlado de prueba (sin contaminar BD compartida, `F5-05`).
   - Tasa de **falsos positivos** del indicador orientativo de imágenes alteradas o generadas por IA.
2. **Eficacia geoespacial y alertas comunitarias (`RF-15`):**
   - **Tiempo promedio al primer avistamiento** en casos asistidos por alertas push por radio de proximidad frente a búsquedas manuales sin notificación.
3. **Rendimiento y disponibilidad (`RNF-06`, `RNF-07`, Sec. 5.2 #9):**
   - Cumplimiento de latencia **<= 3 segundos en >= 95 %** de consultas de búsqueda y proximidad bajo metodología formal reproducible (`F6-06`).
   - Disponibilidad mensual proyectada **>= 99 %** (excluyendo mantenimiento programado), medida con monitoreo externo.
4. **Usabilidad en campo:**
   - Puntuación en la escala estandarizada **SUS (*System Usability Scale*)** aplicada a ciudadanos, rescatistas y refugios durante el piloto (`F7-03`).

---

## 6. Tablero Maestro de Avance (F0–F7)

### 6.1 Resumen por Fase

| Fase | Etapa | Backlog | Tareas | Estado |
| :--- | :--- | :--- | :---: | :---: |
| **F0** — Cierre Portal Web y Despliegue Base | Etapa 1 (Sem. 1–2) | [`docs/TAREAS_FASE1_VACACIONES.md`](./docs/TAREAS_FASE1_VACACIONES.md) | `F0-01` .. `F0-04` (4/4) | `[x]` Completada |
| **F1** — Base Móvil con Expo | Etapa 1 (Sem. 3–4) | [`docs/TAREAS_FASE1_VACACIONES.md`](./docs/TAREAS_FASE1_VACACIONES.md) | `F1-01` .. `F1-03` (1/3) | `[ ]` En progreso |
| **F2** — Geolocalización Real, Radio y Cámara | Etapa 1 (Sem. 5–6) | [`docs/TAREAS_FASE1_VACACIONES.md`](./docs/TAREAS_FASE1_VACACIONES.md) | `F2-01` .. `F2-03` (0/3) | `[ ]` Pendiente |
| **F3** — Avistamientos y Push de Proximidad | Etapa 1 (Sem. 7–8) | [`docs/TAREAS_FASE1_VACACIONES.md`](./docs/TAREAS_FASE1_VACACIONES.md) | `F3-01` .. `F3-05` (0/5) | `[ ]` Pendiente |
| **F4** — Módulos Ciudadanos/Rescatista y Seguridad | Etapa 2 (Mes 3) | [`docs/TAREAS_FASE2_SEMESTRE_IA.md`](./docs/TAREAS_FASE2_SEMESTRE_IA.md) | `F4-01` .. `F4-06` (0/6) | `[ ]` Pendiente |
| **F5** — Motor de IA Visual + Ranking Híbrido | Etapa 2 (Mes 4) | [`docs/TAREAS_FASE2_SEMESTRE_IA.md`](./docs/TAREAS_FASE2_SEMESTRE_IA.md) | `F5-01` .. `F5-05` (0/5) | `[ ]` Pendiente |
| **F6** — Donaciones Móviles, Contacto, Resiliencia y RNF | Etapa 2 (Mes 5) | [`docs/TAREAS_FASE2_SEMESTRE_IA.md`](./docs/TAREAS_FASE2_SEMESTRE_IA.md) | `F6-01` .. `F6-06` (0/6) | `[ ]` Pendiente |
| **F7** — Empaquetado, QA Físico y Piloto | Etapa 2 (Mes 6) | [`docs/TAREAS_FASE2_SEMESTRE_IA.md`](./docs/TAREAS_FASE2_SEMESTRE_IA.md) | `F7-01` .. `F7-03` (0/3) | `[ ]` Pendiente |

### 6.2 Secuencia Completa de Tareas y Commits (1 Capa / 1 Enviada)

| ID | Capa | Nivel | Commit exacto | Estado |
| :--- | :--- | :--- | :--- | :---: |
| `F0-01` | `frontend` | `Antigravity MEDIUM` | `fix(frontend): [F0-01] corregir estilos tailwind v3, navegacion y modales` | `[x]` |
| `F0-02` | `infra/bd` | `Manual` | `docs(plan): [F0-02] validar migraciones prisma, storage, mongo y docker` | `[x]` |
| `F0-03` | `deploy` | `Manual` | `docs(plan): [F0-03] confirmar despliegue en render, vercel y supabase auth` | `[x]` |
| `F0-04` | `qa` | `Manual` | `docs(qa): [F0-04] registrar qa en vivo del entorno desplegado` | `[x]` |
| `F1-01` | `mobile` | `Antigravity MEDIUM` | `feat(mobile): [F1-01] inicializar app expo typescript y estructura base` | `[x]` |
| `F1-02` | `mobile` | `Antigravity HIGH` | `feat(mobile): [F1-02] implementar autenticacion supabase y sesion unica` | `[ ]` |
| `F1-03` | `mobile` | `Antigravity MEDIUM` | `feat(mobile): [F1-03] crear cliente http, feed de reportes y guias de cuidado` | `[ ]` |
| `F2-01` | `backend` | `Antigravity HIGH` | `feat(backend): [F2-01] agregar endpoint geoespacial reports nearby con privacidad` | `[ ]` |
| `F2-02` | `mobile` | `Antigravity HIGH` | `feat(mobile): [F2-02] implementar mapa de zonas aproximadas y selector de radio` | `[ ]` |
| `F2-03` | `mobile` | `Antigravity HIGH` | `feat(mobile): [F2-03] habilitar publicacion de reportes con camara comprimida y gps` | `[ ]` |
| `F3-01` | `mobile` | `Antigravity MEDIUM` | `feat(mobile): [F3-01] implementar flujo de avistamientos anonimos con gps` | `[ ]` |
| `F3-02` | `backend` | `Antigravity HIGH` | `feat(backend): [F3-02] persistir tokens push y zona aproximada de alerta` | `[ ]` |
| `F3-03` | `backend` | `Antigravity HIGH` | `feat(backend): [F3-03] crear motor push de proximidad con deduplicacion y rate limit` | `[ ]` |
| `F3-04` | `mobile` | `Antigravity MEDIUM` | `feat(mobile): [F3-04] recibir notificaciones push y navegar al detalle del reporte` | `[ ]` |
| `F3-05` | `qa` | `Manual` | `docs(qa): [F3-05] registrar prueba de campo en dos telefonos fisicos` | `[ ]` |
| `F4-01` | `backend/frontend` | `Antigravity HIGH` | `fix(security): [F4-01] cerrar confidencialidad de evidencias denuncias con urls firmadas` | `[ ]` |
| `F4-02` | `backend` | `Antigravity HIGH` | `feat(backend): [F4-02] persistir respaldos administrativos en almacenamiento externo` | `[ ]` |
| `F4-03` | `mobile` | `Antigravity MEDIUM` | `feat(mobile): [F4-03] integrar catalogo y solicitudes de adopcion` | `[ ]` |
| `F4-04` | `mobile/frontend` | `Antigravity MEDIUM` | `feat(reports): [F4-04] integrar ciclo de vida reunificacion y reactivacion 90 dias` | `[ ]` |
| `F4-05` | `mobile` | `Antigravity MEDIUM` | `feat(mobile): [F4-05] habilitar denuncias ciudadanas de maltrato y retiro indebido` | `[ ]` |
| `F4-06` | `mobile` | `Antigravity HIGH` | `feat(mobile): [F4-06] implementar intervenciones de rescate y registro de urgencia` | `[ ]` |
| `F5-01` | `ai-service` | `Antigravity HIGH` | `feat(ai-service): [F5-01] crear microservicio fastapi de embeddings e indicador orientativo` | `[ ]` |
| `F5-02` | `backend` | `Antigravity HIGH` | `feat(backend): [F5-02] persistir embeddings e indexacion vectorial asincrona` | `[ ]` |
| `F5-03` | `backend` | `Antigravity HIGH` | `feat(backend): [F5-03] evolucionar servicio ai a ranking hibrido con degradacion segura` | `[ ]` |
| `F5-04` | `mobile` | `Antigravity MEDIUM` | `feat(mobile): [F5-04] crear pantalla de busqueda asistida por ia orientativa` | `[ ]` |
| `F5-05` | `ai-service` | `Antigravity MEDIUM` | `test(ai-service): [F5-05] crear script reproducible de evaluacion top3 top5 y umbrales` | `[ ]` |
| `F6-01` | `mobile` | `Antigravity HIGH` | `feat(mobile): [F6-01] integrar donaciones mercado pago con deep link y webhook` | `[ ]` |
| `F6-02` | `backend` | `Antigravity HIGH` | `feat(backend): [F6-02] implementar canal de contacto mediado seguro y pruebas` | `[ ]` |
| `F6-03` | `mobile` | `Antigravity MEDIUM` | `feat(mobile): [F6-03] crear interfaz de contacto mediado seguro en reportes` | `[ ]` |
| `F6-04` | `mobile` | `Antigravity MEDIUM` | `feat(mobile): [F6-04] agregar cache local y cola de borradores sin conexion` | `[ ]` |
| `F6-05` | `devops` | `Antigravity MEDIUM` | `ci(gitlab): [F6-05] configurar pipeline ci y monitoreo opcional de errores` | `[ ]` |
| `F6-06` | `qa/backend` | `Antigravity MEDIUM` | `test(perf): [F6-06] definir metodologia y scripts de medicion rnf06 y rnf07` | `[ ]` |
| `F7-01` | `mobile` | `Antigravity MEDIUM` | `chore(mobile): [F7-01] configurar eas build para apk android e ios de prueba` | `[ ]` |
| `F7-02` | `qa` | `Manual` | `docs(qa): [F7-02] registrar matriz qa integral en dispositivos fisicos` | `[ ]` |
| `F7-03` | `docs` | `Manual / Antigravity LOW` | `docs(research): [F7-03] crear paquete metodologico del piloto y cierre ers 5 2` | `[ ]` |

**Total de tareas atómicas:** 35 (`5/35` completadas).  
**Siguiente tarea lista para ejecutarse:** **`F1-02`** en [`docs/TAREAS_FASE1_VACACIONES.md`](./docs/TAREAS_FASE1_VACACIONES.md).
