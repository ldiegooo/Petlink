# PETLINK — Documentación del Proyecto

Este directorio contiene la documentación técnica y de gestión del proyecto **PETLINK** (Ingeniería en Sistemas Computacionales — TecNM Campus Morelia).

Para la documentación general del sistema, arquitectura tecnológica, guías de instalación y configuración de servicios, consulta el archivo principal:

👉 [**README.md principal del proyecto**](../README.md)

---

## Índice de Documentos Técnicos

1. **Gobernanza y Reglas de Desarrollo:**
   - [`AGENTS.md`](../AGENTS.md) (y copia en [`agents.md`](agents.md)): Instrucciones, restricciones y arquitectura aprobada para el desarrollo asistido por IA.
   - [`Guía de recomendaciones para el desarrollo de proyectos de software asistido por IA`](Guía%20de%20recomendaciones%20para%20el%20desarrollo%20de%20proyectos%20de%20software%20asistido%20por%20IA%20(1).pdf): Metodología de la docente para el desarrollo por sprints y tareas atómicas.

2. **Requisitos y Especificaciones:**
   - [`PETLINK_ERS_Final.docx`](PETLINK_ERS_Final.docx): Especificación de Requisitos de Software bajo estándar IEEE 29148 (Revisión Consolidada 2.2).
   - [`PETLINK_PRD_v1.0.md`](PETLINK_PRD_v1.0.md): Product Requirements Document estructurado por capacidades del producto y actores.

3. **Planificación y Seguimiento:**
   - [`PLAN_SPRINTS.md`](PLAN_SPRINTS.md) (y en raíz [`../PLAN_SPRINTS.md`](../PLAN_SPRINTS.md)): Plan de Sprints 2, 3 y 4 con asignación de tareas específicas para el equipo de 4 integrantes y guiones de presentación.
   - [`../BITACORA.md`](../BITACORA.md): Bitácora general de seguimiento con 92 actividades mapeadas con criterios de verificación.

4. **Persistencia y Arquitectura de Datos:**
   - [`PETLINK_CONTEXTO_Y_REQUISITOS_BD.md`](PETLINK_CONTEXTO_Y_REQUISITOS_BD.md): Delimitación de responsabilidades entre PostgreSQL (Prisma) y MongoDB Atlas (Mongoose).
   - [`Petlink_Mongo.md`](Petlink_Mongo.md): Estado validado de las 5 colecciones y 22 índices en la base de datos `petlink_mongo`.

5. **Pruebas y Calidad:**
   - [`PETLINK_ESTRATEGIA_Y_MARCO_DE_PRUEBAS.md`](PETLINK_ESTRATEGIA_Y_MARCO_DE_PRUEBAS.md): Marco de pruebas multinivel (esquema, unitarias, integración, API REST, seguridad y rendimiento).

6. **Historial de Sprints:**
   - [`propuesta_sprint_1.md`](propuesta_sprint_1.md): Propuesta técnica y análisis de brecha visual del Sprint 1.
   - [`informe_implementacion_sprint_1.md`](informe_implementacion_sprint_1.md): Informe de cierre y validación del Sprint 1.

---

## Nota Técnica sobre Mapas y Geolocalización
Conforme a la decisión tomada por el equipo de desarrollo, el sistema utiliza **OpenStreetMap + Leaflet (`react-leaflet`, `leaflet`) + Geolocation API nativa del navegador** en sustitución de Google Maps API. Esta alternativa ofrece mapas interactivos completos y geolocalización precisa sin costos de facturación ni requerimiento de tarjetas de crédito.
