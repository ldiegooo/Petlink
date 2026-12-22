# PETLINK — Documentación del Proyecto

Este directorio contiene la documentación técnica y de gestión del proyecto **PETLINK** (Ingeniería en Sistemas Computacionales — TecNM Campus Morelia).

Para la documentación general del sistema, arquitectura tecnológica, guías de instalación y configuración de servicios, consulta el archivo principal:

👉 [**README.md principal del proyecto**](../README.md)

---

## Índice de Documentos Técnicos

1. **Gobernanza y Reglas de Desarrollo:**
   - [`AGENTS.md`](../AGENTS.md): Instrucciones, restricciones, arquitectura aprobada y protocolo operativo de tareas atómicas (`F0`–`F7`) para el desarrollo asistido por IA.
   - [`Guía de recomendaciones para el desarrollo de proyectos de software asistido por IA`](Guía%20de%20recomendaciones%20para%20el%20desarrollo%20de%20proyectos%20de%20software%20asistido%20por%20IA%20(1).pdf): Metodología de la docente para el desarrollo por sprints y tareas atómicas.

2. **Requisitos y Especificaciones:**
   - [`PETLINK_ERS_Final.docx`](PETLINK_ERS_Final.docx): Especificación de Requisitos de Software bajo estándar IEEE 29148 (Revisión Consolidada 2.2).
   - [`PETLINK_PRD_v1.0.md`](PETLINK_PRD_v1.0.md): Product Requirements Document estructurado por capacidades del producto y actores.

3. **Evolución Móvil, Geoespacial, IA e Investigación (2026–2027):**
   - [`PLAN.md`](../PLAN.md): Documento maestro ejecutivo de evolución (2 caras sobre 1 backend compartido, estrategia Plan A → Plan C, trazabilidad ERS v2.2 y métricas de investigación).
   - [`TAREAS_FASE1_VACACIONES.md`](./TAREAS_FASE1_VACACIONES.md): Backlog atómico de la Etapa 1 (Semanas 1–8, Plan A: Fases F0 a F3 — cierre web, despliegue base, app móvil Expo, geolocalización/radio y notificaciones push).
   - [`TAREAS_FASE2_SEMESTRE_IA.md`](./TAREAS_FASE2_SEMESTRE_IA.md): Backlog atómico de la Etapa 2 (Meses 3–6, Plan C: Fases F4 a F7 — cierre de seguridad, módulos ciudadanos/rescatista, microservicio IA visual, donaciones móviles, RNF y piloto).
   - [`BITACORA_INVESTIGACION.md`](./BITACORA_INVESTIGACION.md): Diario vivo de ingeniería e investigación (complementario a `BITACORA.md`) para respaldo de decisiones técnicas y defensa académica.

4. **Planificación y Seguimiento — Línea Base Sprints 1–4:**
   - [`PLAN_SPRINTS.md`](../PLAN_SPRINTS.md) (copia en [`./PLAN_SPRINTS.md`](./PLAN_SPRINTS.md)): Plan histórico de Sprints 1 a 4 con asignación de tareas del equipo de 4 integrantes.
   - [`BITACORA.md`](./BITACORA.md): Bitácora general de seguimiento de la línea base de Sprints 1–4 (92 actividades mapeadas con criterios de verificación).

5. **Persistencia y Arquitectura de Datos:**
   - [`PETLINK_CONTEXTO_Y_REQUISITOS_BD.md`](./PETLINK_CONTEXTO_Y_REQUISITOS_BD.md): Delimitación de responsabilidades entre PostgreSQL (Prisma) y MongoDB Atlas (Mongoose).
   - [`Petlink_Mongo.md`](./Petlink_Mongo.md): Estado validado de las 5 colecciones y 22 índices en la base de datos `petlink_mongo`.

6. **Pruebas y Calidad:**
   - [`PETLINK_ESTRATEGIA_Y_MARCO_DE_PRUEBAS.md`](./PETLINK_ESTRATEGIA_Y_MARCO_DE_PRUEBAS.md): Marco de pruebas multinivel (esquema, unitarias, integración, API REST, seguridad y rendimiento).

7. **Historial de Sprints:**
   - [`propuesta_sprint_1.md`](./propuesta_sprint_1.md): Propuesta técnica y análisis de brecha visual del Sprint 1.
   - [`informe_implementacion_sprint_1.md`](./informe_implementacion_sprint_1.md): Informe de cierre y validación del Sprint 1.
   - [`GUION_PRESENTACION.md`](./GUION_PRESENTACION.md) y [`GUION_PRESENTACION_SPRINT_3.md`](./GUION_PRESENTACION_SPRINT_3.md): Guiones de demostración de Sprints 2 y 3.
   - [`REPORTE_RESPONSIVIDAD.md`](./REPORTE_RESPONSIVIDAD.md): Reporte de pruebas de responsividad y compatibilidad del Sprint 3.

---

## Nota Técnica sobre Mapas y Geolocalización
Conforme a la decisión tomada por el equipo de desarrollo, el sistema utiliza **OpenStreetMap + Leaflet (`react-leaflet`, `leaflet`) + Geolocation API nativa del navegador** en sustitución de Google Maps API. Esta alternativa ofrece mapas interactivos completos y geolocalización precisa sin costos de facturación ni requerimiento de tarjetas de crédito.
