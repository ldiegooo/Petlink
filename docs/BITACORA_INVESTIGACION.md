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
