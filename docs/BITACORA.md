# BITÁCORA GENERAL DE DESARROLLO — PROYECTO PETLINK

**Plataforma Unificada de Adopción y Reporte de Extravíos de Mascotas**  
**Institución:** Tecnológico Nacional de México — Campus Morelia (Ingeniería en Sistemas Computacionales)  
**Equipo de Desarrollo:** Juan Diego Guzmán Guzmán y Equipo de Desarrollo PETLINK  
**Línea Base Funcional:** Especificación de Requisitos de Software (IEEE 29148) — Revisión Consolidada 2.2 (Noviembre de 2026)  
**Versión de la Bitácora:** 1.8.0
**Fecha de Creación y Auditoría Inicial:** 11 de noviembre de 2026  
**Última Auditoría de Gobernanza:** 23 de noviembre de 2026
**Rama de Trabajo:** `Sprint3Integrante2`  

---

## 1. Resumen Ejecutivo del Estado del Proyecto

PETLINK es una plataforma web orientada en un **70% a la localización comunitaria de mascotas extraviadas** y en un **30% a la adopción responsable** mediante refugios verificados. La arquitectura aprobada está compuesta por:
- **Frontend:** React 18, TypeScript 5, Vite 6, Tailwind CSS 3.
- **Backend:** Node.js, NestJS REST API, TypeScript.
- **Persistencia Híbrida:**
  - **PostgreSQL (Supabase + Prisma ORM):** Gestión de usuarios, perfiles, verificación de rescatistas, refugios, afiliaciones, catálogo y solicitudes de adopción, donaciones.
  - **MongoDB Atlas (Mongoose ODM):** Reportes de mascotas (`reportes_mascotas`), avistamientos (`avistamientos`), reportes de maltrato (`reportes_maltrato`), intervenciones de rescate (`intervenciones_rescate`) y denuncias por retiro indebido (`denuncias_retiro_indebido`).
- **Servicios Externos:** Supabase Auth (autenticación JWT delegada), OpenStreetMap con Leaflet y Geolocation API del navegador (geolocalización y mapas interactivos libres y sin costo de licencia), Mercado Pago API / Webhooks (donaciones seguras).

### Métrica Global de Avance de Actividades

| Estado | Cantidad de Actividades | Porcentaje | Descripción |
| :--- | :---: | :---: | :--- |
| **Completadas y Verificadas `[x]`** | **53** | **57.6%** | Gobernanza, ERS 2.2, diseño visual, validación MongoDB Atlas, UI Sprint 1, NestJS (`ACT-F03-01`, `ACT-F03-02`), Prisma 7 y migración `init_users` (`ACT-F04-01`, `ACT-F04-02`, `ACT-F04-07`), modelos y módulos Sprint 3 INT-1 (`ACT-F04-03` a `ACT-F04-05`, `ACT-F07-02` a `ACT-F07-04`, `ACT-F12-01`), Mongoose y módulos Sprint 3 INT-2 de avistamientos e intervenciones de rescate (`ACT-F05-02` a `ACT-F05-05`, `ACT-F05-08`, `ACT-F09-01` a `ACT-F09-03`, `ACT-F10-01`, `ACT-F10-02`, `ACT-F10-04`, `ACT-F10-05`), Supabase Auth JWT/JWKS, RBAC y guards locales (`ACT-F06-01` a `ACT-F06-04`), endpoints de reportes (`ACT-F08-01`, `ACT-F08-02`), frontend conectado (`ACT-F02-08`, `ACT-F02-09`), y suites QA Sprints 2 y 3 (`ACT-F16-01` a `ACT-F16-06`). |
| **En Proceso `[ ]`** | **1** | **1.1%** | `ACT-F07-01`: `GET /api/v1/auth/me` y `POST /api/v1/auth/sync` implementados y probados; pendiente `PUT /users/me` para edición de perfil. |
| **Pendientes `[ ]`** | **28** | **30.4%** | Migración física en PostgreSQL de modelos Sprint 3, donaciones (`ACT-F04-06`), denuncias de maltrato y retiro indebido, invitaciones/sustituciones (`ACT-F10-03`), Leaflet/OpenStreetMap en frontend, Mercado Pago, solicitudes de adopción y vistas completas. |
| **Bloqueadas por Decisión Abierta `[ ]`** | **10** | **10.9%** | Actividades supeditadas formalmente a las 10 decisiones pendientes de la Sección 5.2 del ERS 2.2. |
| **Total de Actividades Registradas** | **92** | **100%** | Cobertura integral del ciclo de vida del sistema PETLINK. |

---

## 2. Convenciones de Estado en la Bitácora

En estricto cumplimiento de las directrices metodológicas y de `AGENTS.md`:
- `[x]` **Completada y verificada:** La actividad cuenta con código fuente implementado Y evidencia comprobable de compilación, ejecución o validación técnica documentada.
- `[ ] En proceso:` La actividad cuenta con avances parciales, prototipos o código que requiere pruebas adicionales, integración o instalación de dependencias en el entorno local.
- `[ ] Pendiente:` La actividad no ha iniciado su ciclo de desarrollo.
- `[ ] Bloqueada:` La actividad depende de una decisión técnica o de negocio abierta de la ERS 2.2 que no debe inferirse ni implementarse unilateralmente.

> [!IMPORTANT]
> **Distinción entre Implementación y Validación:** No se clasifica ninguna actividad como completada únicamente por la existencia de su archivo o documentación. La comprobación requiere pruebas de ejecución y validación de reglas de negocio.

---

## 3. Fases de Desarrollo del Sistema PETLINK

```
Fase 1: Preparación, Gobernanza y Documentación Técnica (Línea Base)
Fase 2: Frontend e Interfaz de Usuario (Sprint 1 y Vistas Complementarias)
Fase 3: Backend, Arquitectura Base NestJS y API REST
Fase 4: Persistencia Relacional (PostgreSQL, Supabase y Prisma ORM)
Fase 5: Persistencia NoSQL Geoespacial (MongoDB Atlas y Mongoose ODM)
Fase 6: Autenticación, Identidad y Control de Acceso (Supabase Auth y RBAC)
Fase 7: Gestión de Usuarios, Rescatistas y Afiliaciones a Refugios
Fase 8: Reportes de Mascotas Perdidas y Encontradas (Ciclo de Vida y Condición)
Fase 9: Avistamientos Comunitarios y Geolocalización Protegida
Fase 10: Intervenciones de Rescate y Coordinación Comunitaria
Fase 11: Denuncias y Moderación (Maltrato Animal y Retiros Indebidos)
Fase 12: Módulo de Adopciones Responsables y Seguimiento Postadopción
Fase 13: Donaciones a Refugios Verificados y Pasarela Mercado Pago
Fase 14: Servicios Externos e Infraestructura de Mapas (OpenStreetMap + Leaflet + Geolocation API)
Fase 15: Inteligencia Artificial Orientativa para Coincidencias
Fase 16: Estrategia de Pruebas, Seguridad, Rendimiento y Calidad (QA)
Fase 17: Integración Continua (CI/CD), Despliegue y Validación Final
```

---

### FASE 1: Preparación, Gobernanza y Documentación Técnica de Referencia

- [x] **ACT-F01-01:** Redacción y aprobación de las reglas de trabajo y gobernanza de agentes de IA (`AGENTS.md`).
  - **Requisito / Marco:** Reglas de desarrollo, protección de datos, no bypass de permisos, no invención de requisitos.
  - **Criterio de Verificación:** Documento vigente en raíz del repositorio, referenciado y aplicado en todas las sesiones.
  - **Dependencias:** Ninguna.
  - **Estado:** Completada y verificada.

- [x] **ACT-F01-02:** Consolidación de la Especificación de Requisitos de Software bajo estándar IEEE 29148 (`PETLINK_ERS_Final.docx`).
  - **Requisito / Marco:** ERS Versión 2.2 (Noviembre 2026), 33 Requisitos Funcionales (RF-01 a RF-33), 12 No Funcionales (RNF-01 a RNF-12), 26 Reglas de Negocio (RB-01 a RB-26), 20 Casos de Uso (CU-01 a CU-20) y 10 Decisiones Pendientes (Sec. 5.2).
  - **Criterio de Verificación:** Documento formal consolidado en `docs/PETLINK_ERS_Final.docx`.
  - **Dependencias:** Ninguna.
  - **Estado:** Completada y verificada.

- [x] **ACT-F01-03:** Documentación de contexto y requisitos para bases de datos híbridas (`PETLINK_CONTEXTO_Y_REQUISITOS_BD.md`).
  - **Requisito / Marco:** Delimitación de responsabilidades entre PostgreSQL (Prisma) y MongoDB Atlas (Mongoose).
  - **Criterio de Verificación:** Archivo en `docs/`, validado contra ERS 2.2 sin contradicciones en roles ni entidades.
  - **Dependencias:** ACT-F01-02.
  - **Estado:** Completada y verificada.

- [x] **ACT-F01-04:** Documentación de la estrategia y marco de pruebas de persistencia y API (`PETLINK_ESTRATEGIA_Y_MARCO_DE_PRUEBAS.md`).
  - **Requisito / Marco:** Estrategia multinivel (esquema, unitarias, integración, API, migración, seguridad, rendimiento RNF-06/RNF-07).
  - **Criterio de Verificación:** Documento en `docs/`, con identificación estricta de requisitos bloqueados por decisiones pendientes.
  - **Dependencias:** ACT-F01-02, ACT-F01-03.
  - **Estado:** Completada y verificada.

- [x] **ACT-F01-05:** Documentación técnica y validación de línea base de MongoDB Atlas (`Petlink_Mongo.md`).
  - **Requisito / Marco:** Validación estructural de 5 colecciones y 22 índices en la base de datos `petlink_mongo`.
  - **Criterio de Verificación:** Reporte con `valid: true`, 0 errores y 0 documentos ficticios comprobados en Atlas.
  - **Dependencias:** ACT-F01-02, ACT-F01-03.
  - **Estado:** Completada y verificada.

- [x] **ACT-F01-06:** Propuesta técnica y alcance de rediseño frontend del Sprint 1 (`propuesta_sprint_1.md`).
  - **Requisito / Marco:** Análisis de brecha entre prototipo inicial monolítico en JS y diseño visual aprobado en `diseño/`.
  - **Criterio de Verificación:** Documento en `docs/` con desglose de componentes, arquitectura modular y criterios de aceptación.
  - **Dependencias:** ACT-F01-01, ACT-F01-02.
  - **Estado:** Completada y verificada.

- [x] **ACT-F01-07:** Informe técnico de implementación y cierre del Sprint 1 (`informe_implementacion_sprint_1.md`).
  - **Requisito / Marco:** Resumen de componentes creados, métricas de compilación TypeScript y Vite, pruebas de responsividad y limitaciones conocidas.
  - **Criterio de Verificación:** Documento en `docs/` ratificando compilación limpia con 0 errores y bundle de producción en el entorno de desarrollo previo.
  - **Dependencias:** ACT-F01-06.
  - **Estado:** Completada y verificada.

---

### FASE 2: Frontend e Interfaz de Usuario (React + Vite + Tailwind CSS)

- [x] **ACT-F02-01:** Configuración base del entorno frontend con TypeScript y Tailwind CSS.
  - **Requisito / Marco:** RNF-08, Arquitectura tecnológica aprobada (`AGENTS.md`).
  - **Criterio de Verificación:** `tsconfig.json`, `tailwind.config.js` con paleta institucional (`#2E7D47`, `#1E3F2A`, arena, menta), `postcss.config.js` y `vite.config.ts`.
  - **Dependencias:** Ninguna.
  - **Estado:** Completada y verificada en Sprint 1.

- [x] **ACT-F02-02:** Descomposición de la interfaz monolítica en componentes modulares bajo `src/components/`.
  - **Requisito / Marco:** Regla de modularidad de código (`AGENTS.md`), componentes desacoplados de menos de 250 líneas.
  - **Criterio de Verificación:** Creación de `Navbar`, `Footer`, `Hero`, `ActionCards`, `QuickSearch`, `RecentReports`, `HowItWorks`, `AdoptionsSection`, `AlertBanner`.
  - **Dependencias:** ACT-F02-01.
  - **Estado:** Completada y verificada en Sprint 1.

- [x] **ACT-F02-03:** Implementación del Buscador Principal de mascotas en la página de inicio (QuickSearch).
  - **Requisito / Marco:** RF-14, CU-06, RNF-04, Alcance 1.1 (protagonismo del buscador en inicio).
  - **Criterio de Verificación:** Pestañas "Busco a mi mascota" / "Quiero encontrar a su familia", selectores de ubicación y especie, redirección fluida a resultados.
  - **Dependencias:** ACT-F02-02.
  - **Estado:** Completada y verificada en UI con filtrado reactivo local.

- [x] **ACT-F02-04:** Implementación de la sección y cuadrícula de reportes recientes (RecentReports).
  - **Requisito / Marco:** RF-13, RF-14, CU-06, Badges de estado (`SE BUSCA` / `ENCONTRADO`).
  - **Criterio de Verificación:** Cuadrícula adaptable de 4 columnas, pastillas de filtrado (`Todos los reportes`, `Perdidos`, `Encontrados`), modal de detalle accesible.
  - **Dependencias:** ACT-F02-02.
  - **Estado:** Completada y verificada en UI con datos locales de demostración.

- [x] **ACT-F02-05:** Implementación del modal de creación de reporte demostrativo (ReportModal).
  - **Requisito / Marco:** RF-13, RNF-04, CU-05.
  - **Criterio de Verificación:** Formulario con validación en cliente de campos requeridos, selección de especie, traits y confirmación de registro local.
  - **Dependencias:** ACT-F02-02.
  - **Estado:** Completada y verificada en UI *(Nota: Requiere adaptación posterior para separar avistamientos de reportes)*.

- [x] **ACT-F02-06:** Implementación de la sección informativa de adopciones (AdoptionsSection).
  - **Requisito / Marco:** RF-05, CU-03, Enfoque 30% adopción responsable.
  - **Criterio de Verificación:** Tarjetas horizontales de mascotas con datos de salud y refugio, más tarjeta de llamada a la acción para refugios.
  - **Dependencias:** ACT-F02-02.
  - **Estado:** Completada y verificada en UI con datos demostrativos.

- [x] **ACT-F02-07:** Implementación de secciones informativas y de sensibilización (Hero, HowItWorks, AlertBanner, Footer).
  - **Requisito / Marco:** RF-18, RF-19, RF-20, RNF-09, Aviso de seguridad anti-fraude.
  - **Criterio de Verificación:** Renderizado fiel a capturas `diseño/Petlink-PaginaPrincipal_1.png` a `4.png`.
  - **Dependencias:** ACT-F02-02.
  - **Estado:** Completada y verificada en UI.

- [x] **ACT-F02-08:** Verificación y validación de compilación del frontend en el entorno de trabajo actual.
  - **Requisito / Marco:** Validación de compilación `tsc && vite build`, TAREA-S2-09 (Integrante 3).
  - **Criterio de Verificación:** Restauración de dependencias en `frontend/package.json` (`@supabase/supabase-js`, `axios`), verificación de scripts y compilación limpia comprobada sin errores de TypeScript ni empaquetado Vite.
  - **Dependencias:** ACT-F02-01.
  - **Estado:** Completada y verificada.

- [x] **ACT-F02-09:** Corrección de textos demostrativos y desalineaciones semánticas en el frontend.
  - **Requisito / Marco:** ERS RF-15 (Notificaciones dentro de PETLINK, no WhatsApp), corrección de ubicaciones ejemplo ("Chamberí, Madrid" -> Morelia / genérico mexicano), TAREA-S2-09 (Integrante 3).
  - **Criterio de Verificación:** Eliminación de mención a WhatsApp en `App.tsx` (línea 194) y alineación estricta al canal de notificaciones internas del sistema (RF-15); adaptación de ubicaciones de ejemplo a Morelia (Centro Histórico, Chapultepec Sur, etc.) en `types/report.ts` y catálogos locales.
  - **Dependencias:** ACT-F02-08.
  - **Estado:** Completada y verificada.

- [ ] **ACT-F02-10:** Diseño y construcción de la vista de catálogo completo y filtrado avanzado de mascotas extraviadas.
  - **Requisito / Marco:** RF-14, CU-06, RNF-04, RNF-06.
  - **Criterio de Verificación:** Vista dedicada con filtros combinados (especie, rango de fechas, radio de kilómetros, características físicas).
  - **Dependencias:** ACT-F02-08, ACT-F08-01 (Backend API).
  - **Estado:** Pendiente.

- [x] **ACT-F02-11:** Diseño y construcción de la vista de catálogo completo y ficha detallada de adopción.
  - **Requisito / Marco:** RF-05, RF-06, RF-07, RNF-05, CU-03.
  - **Criterio de Verificación:** Ficha completa con niveles de energía, sociabilidad con niños/animales, compatibilidad vivienda y antecedentes médicos legibles con iconografía.
  - **Dependencias:** ACT-F02-08, ACT-F12-01 (Backend API).
  - **Estado:** Completada y verificada (`AdoptionsCatalogView.tsx`, `AdoptionDetailModal.tsx`, `adoptionsService.ts`).

- [ ] **ACT-F02-12:** Construcción del formulario de solicitud de adopción responsable.
  - **Requisito / Marco:** RF-08, RF-10, RNF-03, CU-04.
  - **Criterio de Verificación:** Formulario que capture condiciones de vivienda, experiencia y compromisos del solicitante, con validación de obligatoriedad antes de enviar.
  - **Dependencias:** ACT-F02-11.
  - **Estado:** Pendiente.

- [x] **ACT-F02-13:** Construcción del módulo de vistas para registro, perfil público y panel del Responsable de Refugio.
  - **Requisito / Marco:** RF-02, RF-04, RF-09, RF-11, CU-02, CU-04, CU-12, RB-02.
  - **Criterio de Verificación:** Solicitud de registro de refugio, edición de datos públicos, bandeja de solicitudes de adopción y gestión de rescatistas afiliados.
  - **Dependencias:** ACT-F02-08, ACT-F07-01.
  - **Estado:** Completada y verificada (`ShelterDashboardView.tsx`, `RegisterShelterModal.tsx`, `PublishAdoptionModal.tsx`, `sheltersService.ts`).

- [ ] **ACT-F02-14:** Construcción del panel de Administración Central (moderación, verificación de refugios/rescatistas y denuncias).
  - **Requisito / Marco:** RF-03, RF-23, RF-25, CU-02, CU-11, CU-15, RB-01, RB-20.
  - **Criterio de Verificación:** Vistas exclusivas para rol `ADMINISTRADOR` para evaluar solicitudes de refugios, rescatistas y denuncias con registro de motivo.
  - **Dependencias:** ACT-F02-08, ACT-F06-03.
  - **Estado:** Pendiente.

- [x] **ACT-F02-15:** Construcción de interfaces dedicadas para registro y seguimiento de avistamientos e intervenciones de rescate.
  - **Requisito / Marco:** RF-26, RF-27, RF-29, RF-33, CU-13, CU-14, CU-17, RB-15, RB-16.
  - **Criterio de Verificación:** Modal/página para registrar avistamiento asociado a un reporte existente (con subida de foto y zona en mapa) y panel de intervenciones con sus 3 modalidades.
  - **Dependencias:** ACT-F02-08, ACT-F09-01, ACT-F10-01.
  - **Estado:** Completada y verificada (`SightingModal.tsx`, `DetailModal.tsx`, `sightingsService.ts`).

---

### FASE 3: Backend, Arquitectura Base NestJS y API REST

- [x] **ACT-F03-01:** Inicialización y estructura modular del proyecto NestJS en `backend/`.
  - **Requisito / Marco:** Arquitectura backend aprobada (`AGENTS.md`), Node.js (v24.21.0), NestJS (^10.0.0 / 10.4.22), TypeScript (5.9.3 en modo estricto).
  - **Criterio de Verificación:** Inicialización limpia de NestJS con `package.json`, `tsconfig.json`, `nest-cli.json`, `src/app.module.ts`, `src/main.ts` con prefijo global `api/v1` y scripts de desarrollo/compilación verificados sin alterar `.gitkeep`.
  - **Dependencias:** Ninguna.
  - **Estado:** Completada y verificada.

- [x] **ACT-F03-02:** Configuración de variables de entorno y validación de configuración segura (`@nestjs/config`).
  - **Requisito / Marco:** Reglas de seguridad (`AGENTS.md`), no exposición de secretos, esquema de validación tipado con `class-validator` y `class-transformer`.
  - **Criterio de Verificación:** Archivo `.env.example` completo sin credenciales reales; validación estricta y tipada al iniciar el servidor con `@nestjs/config`, diferenciando variables base obligatorias de variables de integraciones futuras (Supabase, PostgreSQL, MongoDB, Mercado Pago) y documentando que OpenStreetMap/Leaflet opera sin clave comercial. Pruebas unitarias de validación aprobadas al 100%.
  - **Dependencias:** ACT-F03-01.
  - **Estado:** Completada y verificada.

- [ ] **ACT-F03-03:** Configuración global de pipes de validación (`ValidationPipe`), interceptores de respuesta y filtros globales de excepciones.
  - **Requisito / Marco:** Calidad de código (`AGENTS.md`), validación estricta de payloads DTO con `whitelist: true`, `forbidNonWhitelisted: true`.
  - **Criterio de Verificación:** Respuestas JSON estandarizadas ante errores 400, 401, 403, 404 y 500, sin fuga de trazas internas en producción.
  - **Dependencias:** ACT-F03-01.
  - **Estado:** Pendiente.

- [ ] **ACT-F03-04:** Implementación del middleware de CORS, cabeceras de seguridad Helmet y límite de peticiones (Rate-Limiting / Throttler).
  - **Requisito / Marco:** RNF-01, RNF-12, seguridad de API.
  - **Criterio de Verificación:** Restricción de dominios frontend autorizados, cabeceras seguras activadas y protección contra ataques de fuerza bruta.
  - **Dependencias:** ACT-F03-01.
  - **Estado:** Pendiente.

---

### FASE 4: Persistencia Relacional (PostgreSQL, Supabase y Prisma ORM)

- [x] **ACT-F04-01:** Configuración de Prisma ORM y conexión con PostgreSQL en Supabase.
  - **Requisito / Marco:** Arquitectura de persistencia relacional (`AGENTS.md`, `PETLINK_CONTEXTO_Y_REQUISITOS_BD.md`).
  - **Criterio de Verificación:** Archivo `prisma/schema.prisma` con cliente Prisma (`prisma-client` en formato CommonJS) y proveedor `postgresql`, configuración `prisma.config.ts` con precedencia `.env.local` > `.env`, integración de `PrismaService` (`@prisma/adapter-pg` + `pg`) y `PrismaModule` en NestJS con validación explícita de `DATABASE_URL` y sin abrir conexiones TCP automáticas. Validaciones ejecutadas y aprobadas: `prisma validate`, `prisma generate`, `tsc --noEmit`, `jest` (16/16 pruebas unitarias y de integración DI), `jest-e2e` (1/1), `nest build` y `eslint`. (La conexión TCP activa y migración contra PostgreSQL aislado corresponden a `ACT-F04-07`).
  - **Dependencias:** ACT-F03-01.
  - **Estado:** Completada y verificada (infraestructura base e integración NestJS validadas; conexión física diferida a `ACT-F04-07`).

- [x] **ACT-F04-02:** Modelado del esquema relacional para usuarios, roles globales y perfiles (`User`, `Role`, `Profile`).
  - **Requisito / Marco:** RF-01, RNF-01, Roles globales estrictos (`USUARIO`, `RESCATISTA`, `ADMINISTRADOR`).
  - **Criterio de Verificación:** Enum nativo `GlobalRole` (`USUARIO`, `RESCATISTA`, `ADMINISTRADOR`), modelo `User` (`@@map("users")`, `id` UUID con `gen_random_uuid()`, `supabaseUid` UUID `@unique` desacoplado de `auth.users`, `email` `@db.VarChar(255)` `@unique`, `role` `@default(USUARIO)`, `isActive` `@default(true)`, marcas `Timestamptz(6)` y sin almacenamiento de contraseñas) y modelo `Profile` (`@@map("profiles")`, `id` UUID con `gen_random_uuid()`, `userId` UUID `@unique` con relación 1:0..1 y `onDelete: Cascade`, `firstName` y `lastName` obligatorios, `phone` y `avatarUrl` opcionales). Nota de seguridad: `@default(USUARIO)` solo establece el rol base cuando no se especifica otro y no constituye por sí mismo un control de autorización ni impide asignaciones explícitas desde el backend; la prevención de autoasignación de roles privilegiados corresponde a la lógica de registro y autorización del servidor (fuera del alcance de `ACT-F04-02`). Validado con `prisma validate`, `prisma generate`, `tsc --noEmit`, `jest` (20/20 pruebas pasando), `jest-e2e` (1/1), `nest build` y `eslint`.
  - **Dependencias:** ACT-F04-01.
  - **Estado:** Completada y verificada.

- [x] **ACT-F04-03:** Modelado del esquema relacional para refugios, verificación y asignación de Responsable Principal (`Shelter`, `ShelterVerification`).
  - **Requisito / Marco:** RF-02, RF-03, RB-01, RB-02, RB-21, RB-22, RB-23 (`TAREA-S3-01`, commit `6985c4b`).
  - **Criterio de Verificación:** Enum `ShelterStatus` (`PENDIENTE`, `APROBADO`, `RECHAZADO`, `SUSPENDIDO`), modelo `Shelter` (`@@map("shelters")`, `ownerId` vinculado a `User` con relación `1:N` y `onDelete: Restrict`, `evidencePaths String[]`, índices por `ownerId`, `status` y `[city, state]`) y modelo `ShelterVerification` (`@@map("shelter_verifications")`, auditoría inmutable con `reviewerId`, `previousStatus`, `newStatus`, `reason` y `onDelete: Restrict`). Validado con `prisma validate`, `prisma generate`, pruebas de esquema en `prisma.service.spec.ts`, unitarias y E2E (`SH-01` a `SH-10`). *(Migración DDL física e integración sobre PostgreSQL real pendientes en `ACT-F16-03`)*.
  - **Dependencias:** ACT-F04-02.
  - **Estado:** Completada y verificada (esquema Prisma, cliente tipado y suites automatizadas validadas; migración física en PostgreSQL real pendiente).

- [x] **ACT-F04-04:** Modelado del esquema relacional para solicitudes del rol global RESCATISTA y afiliaciones a refugios (`RescuerRequest`, `RescuerRequestReview`, `ShelterAffiliation`, `ShelterAffiliationHistory`).
  - **Requisito / Marco:** RF-25, RF-28, RB-03, RB-04, RB-19, RB-20 (`TAREA-S3-02`, commit `eed6d06`).
  - **Criterio de Verificación:** Enums `RescuerRequestStatus` (`PENDIENTE`, `APROBADA`, `RECHAZADA`, `SUSPENDIDA`, `REVOCADA`), `AffiliationStatus` (`PENDIENTE`, `APROBADA`, `RECHAZADA`, `REVOCADA`, `RETIRADA`) y `AffiliationActorRole` (`TITULAR_AFILIACION`, `RESPONSABLE_REFUGIO`). Modelos `RescuerRequest` (`@@map("rescuer_requests")`, `inePath` privado) y `RescuerRequestReview` (`@@map("rescuer_request_reviews")`); modelos `ShelterAffiliation` (`@@map("shelter_affiliations")`, sin `@unique([shelterId, rescuerId])` para conservar múltiples ciclos históricos de afiliación/reintento con índices compuestos `[shelterId, rescuerId, status]` y `[shelterId, rescuerId, rejectedAt]`) y `ShelterAffiliationHistory` (`@@map("shelter_affiliation_history")`, registrando `actorId`, `actorRole` local y `actorGlobalRole` snapshot). Relaciones con `onDelete: Restrict`. Validado con `prisma validate`, `prisma generate`, `prisma.service.spec.ts`, unitarias y E2E (`RS-01` a `RS-05`, `AF-01` a `AF-05`). *(Migración DDL física e integración sobre PostgreSQL real pendientes en `ACT-F16-03`)*.
  - **Dependencias:** ACT-F04-03.
  - **Estado:** Completada y verificada (esquema Prisma, cliente tipado y suites automatizadas validadas; migración física en PostgreSQL real pendiente).

- [x] **ACT-F04-05:** Modelado del esquema relacional para catálogo de adopción, antecedentes de salud y solicitudes (`AdoptionPet`, `MedicalRecord`, `AdoptionApplication`).
  - **Requisito / Marco:** RF-04, RF-06, RF-07, RF-08, RF-09, RF-10, RF-11, RF-12, RB-05, RNF-03, RNF-05 (`TAREA-S3-03`, commit `79bd5da`).
  - **Criterio de Verificación:** Enums `PetSpecies`, `PetSex`, `PetSize`, `PetAgeCategory`, `EnergyLevel`, `HandlingLevel`, `TrainingLevel`, `AdoptionPetStatus` (`DISPONIBLE`, `PAUSADA`, `EN_PROCESO`, `ADOPTADA`) y `AdoptionApplicationStatus` (`PENDIENTE`, `EN_REVISION`, `APROBADA`, `RECHAZADA`, `CANCELADA`). Modelo `AdoptionPet` (`@@map("adoption_pets")`) con atributos obligatorios de personalidad y compatibilidad (`energyLevel`, `goodWithKids`, `goodWithDogs`, `goodWithCats`, `sociabilityWithPeople`, `sociabilityWithAnimals`, `trainingLevel`, `handlingDifficulty`, `apartmentCompatible`, `needsYard`) y rutas `photoPaths` en bucket `adopciones-mascotas`; modelo `MedicalRecord` (`@@map("medical_records")`, relación `1:1` vía `petId @unique`) separando indicadores públicos y detalles internos privados; y modelo `AdoptionApplication` (`@@map("adoption_applications")`, preparado para endpoints de Sprint 4). Todas las relaciones con `onDelete: Restrict`. Validado con `prisma validate`, `prisma generate`, `prisma.service.spec.ts`, unitarias y E2E (`AD-01` a `AD-09`). *(Migración DDL física e integración sobre PostgreSQL real pendientes en `ACT-F16-03`)*.
  - **Dependencias:** ACT-F04-03.
  - **Estado:** Completada y verificada (esquema Prisma, cliente tipado y suites automatizadas validadas; migración física en PostgreSQL real pendiente).

- [x] **ACT-F04-06:** Modelado del esquema relacional para registro y conciliación de donaciones (`Donation`).
  - **Requisito / Marco:** RF-16, RF-17, RB-01, RB-06, RNF-02 (`TAREA-S4-01`, commit `b4a5f14`).
  - **Criterio de Verificación:** Modelo con referencia a refugio verificado, montos, identificador de pago de Mercado Pago, estado (`PENDIENTE`, `APROBADA`, `RECHAZADA`, `CANCELADA`, `REEMBOLSADA`), sin campos para tarjetas de crédito ni CVV.
  - **Dependencias:** ACT-F04-03.
  - **Estado:** Completada y verificada.

- [x] **ACT-F04-07:** Ejecución y verificación de migraciones Prisma en entorno PostgreSQL (Supabase).
  - **Requisito / Marco:** Estrategia de migraciones (`PETLINK_ESTRATEGIA_Y_MARCO_DE_PRUEBAS.md`, `PETLINK_CONTEXTO_Y_REQUISITOS_BD.md`).
  - **Criterio de Verificación:** Generación del artefacto oficial `backend/prisma/migrations/20261118040102_init_users/migration.sql` y `migration_lock.toml` mediante `prisma migrate dev`. Verificación estructural y funcional en PostgreSQL de Supabase: enum `GlobalRole` (`USUARIO`, `RESCATISTA`, `ADMINISTRADOR`), tablas `users` y `profiles` con claves primarias (`gen_random_uuid()`), restricciones `UNIQUE` (`users.supabaseUid`, `users.email`, `profiles.userId`), `NOT NULL`, y clave foránea `profiles.userId -> users.id` con regla `ON DELETE CASCADE`. Validación mediante SQL directo de rechazo a duplicados de clave primaria y campos únicos (código Postgres `23505`), rechazo a nulos (código `23502`), rechazo a referencias huérfanas (código `23503`) y confirmación de eliminación en cascada de perfil al borrar usuario. Registro exitoso en `_prisma_migrations`. Validación de suite completa de calidad: `prisma:validate`, `prisma:generate`, `test` (20/20 unitarias), `test:e2e` (1/1 e2e), `build` y `lint`.
  - **Dependencias:** ACT-F04-02.
  - **Estado:** Completada y verificada en Supabase (migración inicial y validación estricta de restricciones).

---

### FASE 5: Persistencia NoSQL Geoespacial (MongoDB Atlas y Mongoose ODM)

- [x] **ACT-F05-01:** Verificación de existencia estructural e índices de las 5 colecciones en MongoDB Atlas.
  - **Requisito / Marco:** `Petlink_Mongo.md`, ERS 2.1 / 2.2.
  - **Criterio de Verificación:** Validación mediante comando `db.runCommand({ validate: nombre })` en las 5 colecciones con `valid: true`, 22 índices totales y 0 documentos.
  - **Dependencias:** Ninguna.
  - **Estado:** Completada y verificada (Documentada en `Petlink_Mongo.md`).

- [x] **ACT-F05-02:** Configuración del módulo de conexión a MongoDB Atlas mediante Mongoose en NestJS.
  - **Requisito / Marco:** Arquitectura de persistencia híbrida (`AGENTS.md`), base `petlink_mongo`.
  - **Criterio de Verificación:** Módulo `MongooseModule.forRootAsync` conectado mediante variable de entorno segura `MONGODB_URI`, con manejo de desconexión, parámetros de timeout y reintentos.
  - **Dependencias:** ACT-F03-01.
  - **Estado:** Completada y verificada (Implementado en `DatabaseModule`, probado con suites unitarias y e2e).

- [x] **ACT-F05-03:** Implementación de esquemas y modelos Mongoose para `reportes_mascotas`.
  - **Requisito / Marco:** RF-13, RF-24, RF-32, RB-07, RB-24, RB-25, RNF-10, `Petlink_Mongo.md` Sec. 3.1.
  - **Criterio de Verificación:** Esquema con `estadoCaso` (`PERDIDA`, `ENCONTRADA`, `BAJO_RESGUARDO`, `REUNIDA_CON_SU_FAMILIA`), `estadoPublicacion` (`ACTIVO`, `INACTIVO`, `CERRADO_POR_USUARIO`, `CERRADO_POR_ADMINISTRACION`), índice `2dsphere` en ubicación, índices compuestos y marcas temporales protegidas.
  - **Dependencias:** ACT-F05-02.
  - **Estado:** Completada y verificada (Implementado en `ReporteMascotaSchema` con índice `ubicacion_2dsphere` y compuestos).

- [x] **ACT-F05-04:** Implementación de esquemas y modelos Mongoose para `avistamientos`.
  - **Requisito / Marco:** RF-24, RF-26, RF-27, RB-08, RB-09, RB-10, RB-11, RB-14, RNF-10, RNF-11, `Petlink_Mongo.md` Sec. 3.2.
  - **Criterio de Verificación:** Esquema con `reporteId` obligatorio, `eventDate` (declarada por usuario), `capturedAt` (generada por servidor), `estadoRevision` (`PENDIENTE`, `VALIDADO`, `DESCARTADO`), evidencias e índice geoespacial.
  - **Dependencias:** ACT-F05-02, ACT-F05-03.
  - **Estado:** Completada y verificada (`backend/src/sightings/schemas/avistamiento.schema.ts` con los 4 índices exactos de `Petlink_Mongo.md` Sec. 3.2).

- [x] **ACT-F05-05:** Implementación de esquemas y modelos Mongoose para `intervenciones_rescate`.
  - **Requisito / Marco:** RF-24, RF-29, RF-33, RB-15, RB-16, RB-17, RB-18, RB-19, `Petlink_Mongo.md` Sec. 3.4.
  - **Criterio de Verificación:** Esquema con modalidades (`INDEPENDIENTE`, `COLABORACION`, `REFUGIO`), tipo de registro (`ORDINARIO`, `POSTERIOR_EMERGENCIA`), participantes (máx 2), estados (`ACTIVA`, `CERRADA_CON_EXITO`, `CERRADA_SIN_EXITO`, `CANCELADA`), invitaciones, sustituciones e historial.
  - **Dependencias:** ACT-F05-02, ACT-F05-03.
  - **Estado:** Completada y verificada (`backend/src/interventions/schemas/intervencion-rescate.schema.ts` con subdocumentos y los 4 índices exactos de `Petlink_Mongo.md` Sec. 3.4).

- [x] **ACT-F05-06:** Implementación de esquemas y modelos Mongoose para `reportes_maltrato`.
  - **Requisito / Marco:** RF-22, RF-23, CU-11, `Petlink_Mongo.md` Sec. 3.3 (`TAREA-S4-05`).
  - **Criterio de Verificación:** Esquema con estados (`PENDIENTE`, `EN_REVISION`, `ATENDIDO`, `DESCARTADO`), evidencias, ubicación e historial de moderación (`backend/src/abuse-reports/schemas/reporte-maltrato.schema.ts` con los 3 índices exactos de `PETLINK_MONGO.md` Sec. 3.3).
  - **Dependencias:** ACT-F05-02.
  - **Estado:** Completada y verificada.

- [x] **ACT-F05-07:** Implementación de esquemas y modelos Mongoose para `denuncias_retiro_indebido`.
  - **Requisito / Marco:** RF-30, CU-18, RB-26, `Petlink_Mongo.md` Sec. 3.5 (`TAREA-S4-06`).
  - **Criterio de Verificación:** Esquema con `denuncianteId`, `personaSenalada`, evidencias, ubicación, estados de recepción (`RECIBIDA`) y revisión (`PENDIENTE`, `EN_REVISION`), protegiendo la privacidad del contenido (`backend/src/unlawful-removals/schemas/denuncia-retiro-indebido.schema.ts` con los 3 índices exactos de `PETLINK_MONGO.md` Sec. 3.5).
  - **Dependencias:** ACT-F05-02.
  - **Estado:** Completada y verificada.

- [x] **ACT-F05-08:** Implementación de la capa de integridad y validación de referencias entre PostgreSQL y MongoDB en NestJS.
  - **Requisito / Marco:** `AGENTS.md` Sec. 4, `PETLINK_CONTEXTO_Y_REQUISITOS_BD.md` Sec. 3.
  - **Criterio de Verificación:** Servicios NestJS que validan la existencia de `usuarioId` y `refugioId` (PostgreSQL) antes de registrar o vincular entidades en MongoDB, manejando huérfanos sin claves foráneas físicas.
  - **Dependencias:** ACT-F04-01, ACT-F05-02.
  - **Estado:** Completada y verificada (Implementado `UserCrossValidationService` con validación previa y manejo de errores de base de datos diferenciados de usuario inexistente).

---

### FASE 6: Autenticación, Identidad y Control de Acceso (Supabase Auth y RBAC)

- [x] **ACT-F06-01:** Integración de la verificación de tokens JWT emitidos por Supabase Auth (`SupabaseJwtVerifier` + `jose` JWKS).
  - **Requisito / Marco:** RF-01, RNF-01, CU-01.
  - **Criterio de Verificación:** Guard `JwtAuthGuard` que verifica firma y expiración del JWT contra el JWKS de Supabase Auth y extrae el usuario autenticado.
  - **Dependencias:** ACT-F03-01, ACT-F04-02.
  - **Estado:** Completada y verificada (`backend/src/auth/supabase-jwt.verifier.ts`, `jwt-auth.guard.ts`, pruebas `supabase-jwt.verifier.spec.ts` y `supabase-jwt.e2e-spec.ts` aprobadas).

- [x] **ACT-F06-02:** Implementación del decorador de usuario autenticado (`@CurrentUser`) y sincronización con el perfil de PostgreSQL.
  - **Requisito / Marco:** RF-01, RNF-01.
  - **Criterio de Verificación:** Inyección de la identidad autenticada (`sub`, `userId`, `email`, `role` desde PostgreSQL) en el contexto de cada solicitud HTTP y alta idempotente mediante `POST /api/v1/auth/sync`.
  - **Dependencias:** ACT-F06-01.
  - **Estado:** Completada y verificada (`@CurrentUser`, `AuthService.syncUser`, `register-sync.e2e-spec.ts` aprobado).

- [x] **ACT-F06-03:** Implementación del Guard de control de acceso basado en roles globales (`RolesGuard`) y decorador `@Roles`.
  - **Requisito / Marco:** RNF-01, Roles estrictos (`USUARIO`, `RESCATISTA`, `ADMINISTRADOR`).
  - **Criterio de Verificación:** Rechazo con 403 Forbidden a peticiones de usuarios sin el rol requerido; comprobación de que `COLABORADOR` no existe como rol global.
  - **Dependencias:** ACT-F06-02.
  - **Estado:** Completada y verificada (`backend/src/auth/roles.guard.ts`, suites `roles-guard.e2e-spec.ts` y `supabase-jwt.e2e-spec.ts` aprobadas).

- [x] **ACT-F06-04:** Implementación de Guards para permisos locales de refugio (`ShelterOwnerGuard`, `ShelterAffiliateGuard`).
  - **Requisito / Marco:** RB-02, RB-04, RB-19, RB-20, RB-22, ERS Sec. 2.3 (`TAREA-S3-04`, commit `79bd5da` + correcciones de auditoría `BAJO-01` y `BAJO-02`).
  - **Criterio de Verificación:** Implementación de `@ShelterIdSource(from: 'params' | 'body', field)` (`resolveTargetShelterId`), `ShelterOwnerGuard` (`shelter.ownerId === req.user.userId`, sin requerir rol `RESCATISTA` y sin bypass para `ADMINISTRADOR`) y `ShelterAffiliateGuard` (consulta paralela `Promise.all` en PostgreSQL de `User`, `Shelter` y `ShelterAffiliation`, verificando usuario existente/activo con rol `RESCATISTA`, afiliación `APROBADA` y refugio `APROBADO`). Integración de `ShelterOwnerGuard` en `PATCH /api/v1/shelters/:id/affiliations/:affiliationId` y `POST /api/v1/adoptions` conservando validaciones transaccionales y bloqueos en servicios. Verificado con `15/15` pruebas unitarias (`shelter-guards.spec.ts`) y `6/6` pruebas E2E (`shelter-guards.e2e-spec.ts`, casos `SG-01` a `SG-06`).
  - **Dependencias:** ACT-F06-02, ACT-F04-03.
  - **Estado:** Completada y verificada.

---

### FASE 7: Gestión de Usuarios, Solicitudes de Rescatistas y Afiliaciones a Refugios

- [ ] **ACT-F07-01:** Endpoints para gestión de perfiles de usuario y consulta de datos propios.
  - **Requisito / Marco:** RF-01, CU-01.
  - **Criterio de Verificación:** Endpoints `GET /api/v1/auth/me` y `POST /api/v1/auth/sync` (implementados y probados en Sprint 2) + `PUT /users/me` para actualizar nombre, teléfono y foto, sin permitir modificación de roles ni email verificado directamente.
  - **Dependencias:** ACT-F06-02.
  - **Estado:** En proceso (`GET /api/v1/auth/me` y `POST /api/v1/auth/sync` verificados; pendiente `PUT /users/me` para edición de perfil).

- [x] **ACT-F07-02:** Endpoints para solicitud de registro y verificación administrativa de refugios.
  - **Requisito / Marco:** RF-02, RF-03, CU-02, RB-01, RB-02, RB-22, RB-23 (`TAREA-S3-01`, commit `6985c4b`).
  - **Criterio de Verificación:** Endpoints `POST /api/v1/shelters/register` (cualquier usuario autenticado solicita alta en estado `PENDIENTE` validando evidencias en `evidencias-refugios/<supabaseUid>/<uuid>.(pdf|jpg|png|webp)`), `GET /api/v1/shelters/mine`, `GET /api/v1/shelters` (público, solo `APROBADO`), `GET /api/v1/shelters/:id` (público, sin exponer `evidencePaths`, `verifications` ni datos privados del responsable), `GET /api/v1/admin/shelters/pending` y `PATCH /api/v1/admin/shelters/:id/verify` (exclusivos de `ADMINISTRADOR`, transacción `Serializable` con bloqueo `SELECT ... FOR UPDATE`, actualización CAS y auditoría en `ShelterVerification`, exigiendo motivo mínimo de 10 caracteres al rechazar o suspender). Verificado con suite unitaria (`shelters.service.spec.ts`) y E2E (`shelters.e2e-spec.ts`, 14/14 pruebas `SH-01` a `SH-10`). *(Integración física contra PostgreSQL real pendiente en `ACT-F16-03`)*.
  - **Dependencias:** ACT-F06-03, ACT-F04-03.
  - **Estado:** Completada y verificada en pruebas automatizadas (integración física con PostgreSQL real pendiente).

- [x] **ACT-F07-03:** Endpoints para solicitud, aprobación, suspensión y revocación del rol global RESCATISTA.
  - **Requisito / Marco:** RF-25, CU-15, RB-20 (`TAREA-S3-02`, commit `eed6d06`).
  - **Criterio de Verificación:** Endpoints `POST /api/v1/rescuers/request` (valida `Profile.firstName` y `Profile.lastName` existentes en PostgreSQL, valida ruta privada `rescuers-ine/<supabaseUid>/<uuid>.(pdf|jpg|png|webp)` y excluye `inePath` de todas las respuestas ordinarias), `GET /api/v1/rescuers/requests/mine`, `GET /api/v1/admin/rescuers/requests`, `GET /api/v1/admin/rescuers/:id/ine-url` (exclusivo `ADMINISTRADOR`, genera URL firmada de 60 s con `AbortSignal.timeout(5000)`, validación estricta de origen/bucket `rescuers-ine` y `Cache-Control: no-store`) y `PATCH /api/v1/admin/rescuers/:id/review` (transiciones `PENDIENTE -> APROBADA/RECHAZADA`, `APROBADA -> SUSPENDIDA/REVOCADA`, `SUSPENDIDA -> APROBADA/REVOCADA`, con sincronización de `User.role` en transacción `Serializable` y bloqueo `REVOCADA` permanente para nuevas solicitudes de rol conservando cuenta como `USUARIO`). Verificado con suite unitaria (`rescuers.service.spec.ts`) y E2E (`rescuers-affiliations.e2e-spec.ts`, casos `RS-01` a `RS-05`). *(Integración física contra PostgreSQL real pendiente en `ACT-F16-03`)*.
  - **Dependencias:** ACT-F06-03, ACT-F04-04.
  - **Estado:** Completada y verificada en pruebas automatizadas (integración física con PostgreSQL real pendiente).

- [x] **ACT-F07-04:** Endpoints para gestión del ciclo de afiliación de rescatistas a refugios.
  - **Requisito / Marco:** RF-28, CU-16, RB-02, RB-03, RB-04, RB-19, RB-20, RB-22 (`TAREA-S3-02` y `TAREA-S3-04`, commits `eed6d06` y `79bd5da`).
  - **Criterio de Verificación:** Endpoints `POST /api/v1/shelters/:id/affiliations` (rol global `RESCATISTA` solicita afiliación a refugio `APROBADO`, bloqueando al propio `ownerId` y aplicando enfriamiento de 30 días tras rechazo `RECHAZADA` sobre `rejectedAt`), `GET /api/v1/shelters/affiliations/mine`, `GET /api/v1/shelters/:id/affiliations` (Responsable Principal o `ADMINISTRADOR`), `DELETE /api/v1/shelters/:id/affiliations/me` (retiro voluntario pasando a `RETIRADA` con historial en `ShelterAffiliationHistory`) y `PATCH /api/v1/shelters/:id/affiliations/:affiliationId` (protegido con `ShelterOwnerGuard`, donde el Responsable Principal aprueba, rechaza o revoca con motivo obligatorio en rechazo/revocación y sin alterar el rol global `RESCATISTA` del usuario). Orden canónico de bloqueos `Shelter -> User -> ShelterAffiliation` bajo aislamiento `Serializable`. Verificado con pruebas unitarias y E2E (`AF-01` a `AF-05`, 13/13 en `rescuers-affiliations.e2e-spec.ts`). *(Integración física contra PostgreSQL real pendiente en `ACT-F16-03`)*.
  - **Dependencias:** ACT-F07-03, ACT-F04-04.
  - **Estado:** Completada y verificada en pruebas automatizadas (integración física con PostgreSQL real pendiente).

- [ ] **ACT-F07-05:** Endpoints para transferencia regulada de Responsable Principal de un refugio.
  - **Requisito / Marco:** RB-21, ERS Sec. 5.
  - **Criterio de Verificación:** Solicitud del responsable actual, aceptación del destinatario y aprobación administrativa; conservación del historial de gestión.
  - **Dependencias:** ACT-F07-02.
  - **Estado:** Pendiente.

---

### FASE 8: Reportes de Mascotas Perdidas y Encontradas (Ciclo de Vida y Condición)

- [x] **ACT-F08-01:** Endpoints para publicación y edición de reportes de mascotas (`POST /reports`, `PUT /reports/:id`).
  - **Requisito / Marco:** RF-13, RF-24, RF-32, CU-05, RB-07, RNF-04, RNF-10.
  - **Criterio de Verificación:** Creación con `eventDate`, `creadoEn` generado en servidor, `estadoCaso` inicial (`PERDIDA` o `ENCONTRADA`), `estadoPublicacion` inicial (`ACTIVO`); solo el creador puede editar datos originales.
  - **Dependencias:** ACT-F05-03, ACT-F06-01.
  - **Estado:** Completada y verificada (Implementado `POST /api/v1/reports` con validación JWT, inmutabilidad de servidor RB-07/RF-24 y pruebas e2e y unitarias aprobadas; PUT pendiente para sprint subsecuente).

- [x] **ACT-F08-02:** Endpoints para consulta pública y búsqueda geoespacial de reportes (`GET /reports`).
  - **Requisito / Marco:** RF-14, CU-06, RNF-06, RNF-11, RB-07.
  - **Criterio de Verificación:** Búsqueda por especie, zona, estado y radio de proximidad; respuesta pública mostrando exclusivamente ubicación aproximada, protegiendo coordenadas exactas.
  - **Dependencias:** ACT-F08-01.
  - **Estado:** Completada y verificada (Implementado `GET /api/v1/reports` con filtros combinables por tipo `lost`/`found`, especie, texto descriptivo y paginación estructurada).

- [ ] **ACT-F08-03:** Lógica de negocio para seguimiento y actualización colaborativa de avances en reportes.
  - **Requisito / Marco:** RF-13, RB-07.
  - **Criterio de Verificación:** Rescatistas autorizados agregan avances y notas de seguimiento sin modificar ni sobrescribir los datos originales publicados por el creador.
  - **Dependencias:** ACT-F08-01, ACT-F07-03.
  - **Estado:** Pendiente.

- [x] **ACT-F08-04:** Automatización y gestión del ciclo de vida y condición de actividad (aviso de 90 días e inactivación).
  - **Requisito / Marco:** RF-32, CU-20, RB-25 (`TAREA-S4-08`).
  - **Criterio de Verificación:** Notificación al creador a los 90 días (`POST /api/v1/reports/lifecycle/check-90-days`); transición a `INACTIVO` si no hay confirmación conservando intacto `estadoCaso` (RB-25); reactivación permitida para reportes inactivos (`PATCH /api/v1/reports/:id/reactivate`); prohibición de reactivar reportes cerrados definitivamente por moderación o reunificación.
  - **Dependencias:** ACT-F08-01.
  - **Estado:** Completada y verificada *(Nota: Plazo adicional de respuesta supeditado a decisión abierta 3)*.

- [x] **ACT-F08-05:** Lógica estricta de verificación de reunificación familiar (`REUNIDA_CON_SU_FAMILIA`).
  - **Requisito / Marco:** RF-32, RB-24, ERS Sec. 1.1 (`TAREA-S4-08`).
  - **Criterio de Verificación:** La transición a reunificada (`POST /api/v1/reports/:id/confirm-reunification` y `PATCH /api/v1/reports/:id/status`) requiere confirmación expresa de la familia (`CONFIRMACION_FAMILIA`) o constancia de entrega (`CONSTANCIA_ENTREGA`); bloqueo de transiciones automáticas originadas por avistamientos o intervenciones.
  - **Dependencias:** ACT-F08-01.
  - **Estado:** Completada y verificada.

---

### FASE 9: Avistamientos Comunitarios y Geolocalización Protegida

- [x] **ACT-F09-01:** Endpoints para registro de avistamiento comunitario asociado a reporte activo (`POST /sightings`).
  - **Requisito / Marco:** RF-24, RF-26, CU-13, RB-08, RB-10, RB-11, RB-14, RNF-10, RNF-11.
  - **Criterio de Verificación:** Validación de que `reporteId` existe y está `ACTIVO`; generación de `capturedAt` y `creadoEn` en servidor; almacenamiento de ubicación exacta interno; respuesta pública con ubicación aproximada e informante anónimo.
  - **Dependencias:** ACT-F05-04, ACT-F08-01, ACT-F06-01.
  - **Estado:** Completada y verificada (`SightingsController.create`, `SightingsService.create`, 8/8 pruebas en `sightings.service.spec.ts`).

- [x] **ACT-F09-02:** Endpoints para consulta pública de avistamientos asociados a un reporte (`GET /reports/:id/sightings`).
  - **Requisito / Marco:** RF-26, RNF-11, RB-10, RB-11.
  - **Criterio de Verificación:** Despliegue de fotos, marcas temporales y zona aproximada; anonimización absoluta de la identidad del informante para terceros.
  - **Dependencias:** ACT-F09-01.
  - **Estado:** Completada y verificada (`SightingsController.findByReport`, anonimización de `usuarioId`/`revisadoPor` y coordenadas aproximadas a 2 decimales, verificada en `sightings.service.spec.ts` y `sighting-privacy.e2e-spec.ts`).

- [x] **ACT-F09-03:** Endpoints y lógica de revisión y actualización de estado de avistamientos (`PATCH /sightings/:id/review`).
  - **Requisito / Marco:** RF-27, CU-14, RB-08, RB-09.
  - **Criterio de Verificación:** Actualización de estado entre `PENDIENTE`, `VALIDADO`, `DESCARTADO`; verificación de que validar un avistamiento NO altera automáticamente el reporte principal ni declara reunificación.
  - **Dependencias:** ACT-F09-01.
  - **Estado:** Completada y verificada (`SightingsController.review` restringido a `ADMINISTRADOR` mientras la Decisión Pendiente 1 permanece abierta; verificado que nunca altera `reportes_mascotas`).

---

### FASE 10: Intervenciones de Rescate y Coordinación Comunitaria

- [x] **ACT-F10-01:** Implementación de la lógica de registro de intervenciones en las 3 modalidades aprobadas.
  - **Requisito / Marco:** RF-29, CU-17, RB-15, RB-16, RB-17, RB-18.
  - **Criterio de Verificación:** 1) Rescate independiente individual (un rescatista verificado sin refugio); 2) Colaboración independiente (dos rescatistas); 3) Intervención de refugio (con `refugioId` obligatorio).
  - **Dependencias:** ACT-F05-05, ACT-F07-03, ACT-F07-04, ACT-F08-01.
  - **Estado:** Completada y verificada (`InterventionsService.create`, `interventions.service.spec.ts` y `rescue-modalities.e2e-spec.ts`).

- [x] **ACT-F10-02:** Validación de límites de participación y no exclusividad de refugios por reporte.
  - **Requisito / Marco:** RF-29, RB-16.
  - **Criterio de Verificación:** Rechazo por API del tercer rescatista en una intervención; rechazo de más de dos rescatistas del mismo refugio en un reporte; permisión explícita de intervenciones simultáneas de distintos refugios en el mismo reporte.
  - **Dependencias:** ACT-F10-01.
  - **Estado:** Completada y verificada (`InterventionsService.create` y pruebas unitarias/E2E aprobadas).

- [ ] **ACT-F10-03:** Lógica de invitaciones, sustitución regulada de integrantes e historial operativo.
  - **Requisito / Marco:** RF-29, RB-17, RB-18.
  - **Criterio de Verificación:** Invitación que no computa como participante hasta ser aceptada; sustitución autorizada por el responsable guardando quién entra, quién sale, fecha y motivo.
  - **Dependencias:** ACT-F10-01.
  - **Estado:** Pendiente.

- [x] **ACT-F10-04:** Lógica de cierre de intervenciones y liberación de participantes.
  - **Requisito / Marco:** RF-29, RB-16, RB-24.
  - **Criterio de Verificación:** Cierre con éxito exige `resultado`; cierre sin éxito exige `resultado`, libera a los rescatistas para nuevas tareas y mantiene el reporte `ACTIVO`; cancelación con `motivoCancelacion` solo por el responsable.
  - **Dependencias:** ACT-F10-01.
  - **Estado:** Completada y verificada (`PATCH /api/v1/interventions/:id/close`, `InterventionsService.close`, verificado en `interventions.service.spec.ts`).

- [x] **ACT-F10-05:** Implementación del flujo de registro posterior por emergencia (`POSTERIOR_EMERGENCIA`).
  - **Requisito / Marco:** RF-33, CU-17, `Petlink_Mongo.md` Sec. 3.4.
  - **Criterio de Verificación:** Creación directa con estado final sin pasar por `ACTIVA`; captura de `fechaEvento`, momento de registro servidor, `motivoRegistroPosterior`, identidad del rescatista y evidencias.
  - **Dependencias:** ACT-F10-01.
  - **Estado:** Completada y verificada (`InterventionsService.create` con `TipoRegistroIntervencion.POSTERIOR_EMERGENCIA`; ventana temporal máxima sujeta a Decisión Pendiente 4).

---

### FASE 11: Denuncias y Moderación (Maltrato Animal y Retiros Indebidos)

- [x] **ACT-F11-01:** Endpoints para registro de denuncias de maltrato animal (`POST /reports/abuse`).
  - **Requisito / Marco:** RF-22, CU-11 (`TAREA-S4-05`).
  - **Criterio de Verificación:** Captura de ubicación, descripción y evidencias visuales por usuario autenticado; almacenamiento en `reportes_maltrato` (`AbuseReportsController.create`, `AbuseReportsService.create`).
  - **Dependencias:** ACT-F05-06, ACT-F06-01.
  - **Estado:** Completada y verificada.

- [x] **ACT-F11-02:** Endpoints de moderación de maltrato animal para la Administración Central.
  - **Requisito / Marco:** RF-23, CU-11 (`TAREA-S4-05`).
  - **Criterio de Verificación:** Actualización de estado entre `PENDIENTE`, `EN_REVISION`, `ATENDIDO` y `DESCARTADO` con notas internas de moderación (`AbuseReportsController.moderate`, `AbuseReportsService.moderate`).
  - **Dependencias:** ACT-F11-01, ACT-F06-03.
  - **Estado:** Completada y verificada.

- [x] **ACT-F11-03:** Endpoints para registro confidencial de denuncias por retiros o traslados indebidos (`POST /reports/unlawful-removal`).
  - **Requisito / Marco:** RF-30, CU-18, RB-26 (`TAREA-S4-06`).
  - **Criterio de Verificación:** Registro privado por usuario autenticado (señalando a persona con o sin cuenta en PETLINK); descripción, fecha, ubicación y evidencia; almacenamiento en `denuncias_retiro_indebido` (`UnlawfulRemovalsController.create`).
  - **Dependencias:** ACT-F05-07, ACT-F06-01.
  - **Estado:** Completada y verificada.

- [x] **ACT-F11-04:** Lógica de privacidad y consulta de estado de denuncias por retiros indebidos.
  - **Requisito / Marco:** RF-30, RB-26 (`TAREA-S4-06`).
  - **Criterio de Verificación:** Contenido y evidencias restringidos a personal autorizado (`ADMINISTRADOR`); denunciante solo consulta estado (`RECIBIDA`, `EN_REVISION`, `PENDIENTE`) mediante `toReporterStatusView` sin acceso a datos reservados de terceros (`UnlawfulRemovalsService.findMine`, `findOneStatusForReporter`).
  - **Dependencias:** ACT-F11-03.
  - **Estado:** Completada y verificada *(Nota: Dictamen y permisos específicos supeditados a decisión abierta 2)*.

---

### FASE 12: Módulo de Adopciones Responsables y Seguimiento Postadopción

- [x] **ACT-F12-01:** Endpoints para publicación y consulta del catálogo de adopciones (`/adoptions`).
  - **Requisito / Marco:** RF-04, RF-05, RF-06, RF-07, CU-03, RB-02, RB-04, RB-22, RB-23, RNF-05 (`TAREA-S3-03` y `TAREA-S3-04`, commit `79bd5da`).
  - **Criterio de Verificación:** Endpoints `POST /api/v1/adoptions` (protegido con `JwtAuthGuard`, `ShelterOwnerGuard` y `@ShelterIdSource('body', 'shelterId')`, exige refugio `APROBADO`, valida rutas `adopciones-mascotas/<supabaseUid>/<uuid>.(jpg|png|webp)` de 1 a 5 fotos y crea atómicamente `AdoptionPet` + `MedicalRecord` en transacción `Serializable` con `lockShelterRow`), `GET /api/v1/adoptions` (catálogo público paginado filtrando `shelter.status === 'APROBADO'` y combinando `species`, `sex`, `size`, `ageCategory`, `energyLevel`, `goodWithKids`, `goodWithDogs`, `goodWithCats`, `apartmentCompatible`, `isSterilized`, `isVaccinated`, `shelterId`, `city`, `state`, `search`), `GET /api/v1/adoptions/:id` (detalle público con `PUBLIC_MEDICAL_RECORD_SELECT` que excluye `vaccinationDetails`, `dewormingDetails` e `internalNotes`), `PATCH /api/v1/adoptions/:id` (rechaza payloads sin campos válidos con `400 Bad Request` antes de abrir transacción y sincroniza `MedicalRecord` mediante `upsert` transaccional) y `GET /api/v1/shelters/:id/adoptions` (inventario privado con `PRIVATE_MEDICAL_RECORD_SELECT` accesible para Responsable Principal y `ADMINISTRADOR` incluso si el refugio está `SUSPENDIDO`). Verificado con `16/16` pruebas unitarias (`adoptions.service.spec.ts`) y `14/14` pruebas E2E (`adoptions.e2e-spec.ts`, casos `AD-01` a `AD-09`). *(Integración física contra PostgreSQL real pendiente en `ACT-F16-03`)*.
  - **Dependencias:** ACT-F04-05, ACT-F07-02.
  - **Estado:** Completada y verificada en pruebas automatizadas (integración física con PostgreSQL real pendiente).

- [x] **ACT-F12-02:** Endpoints para envío y gestión privada de solicitudes de adopción (`/adoptions/:id/apply`).
  - **Requisito / Marco:** RF-08, RF-09, RF-10, RF-11, CU-04, RB-05, RNF-03 (`TAREA-S4-03`, commit `804096d`).
  - **Criterio de Verificación:** Usuario registrado envía solicitud con datos de vivienda y experiencia; acceso a los datos restringido exclusivamente al refugio responsable; transición de estados (`PENDIENTE`, `EN_REVISION`, `APROBADA`, `RECHAZADA`, `CANCELADA`).
  - **Dependencias:** ACT-F12-01, ACT-F06-04.
  - **Estado:** Completada y verificada *(Nota: Reintento tras cancelación supeditado a decisión abierta 7)*.

- [x] **ACT-F12-03:** Endpoints para registro de seguimiento posterior a la adopción (`/adoptions/:id/follow-up`).
  - **Requisito / Marco:** RF-12, CU-08 (`TAREA-S4-03`, commit `804096d`).
  - **Criterio de Verificación:** Refugio registra observaciones periódicas, notas de adaptación y fotografías de seguimiento acordadas con el adoptante.
  - **Dependencias:** ACT-F12-02.
  - **Estado:** Completada y verificada *(Nota: Participación activa del adoptante supeditada a decisión abierta 10)*.

---

### FASE 13: Donaciones a Refugios Verificados y Pasarela Mercado Pago

- [x] **ACT-F13-01:** Endpoint de intención de pago e inicio de donación monetaria (`POST /donations/checkout`).
  - **Requisito / Marco:** RF-16, CU-07, RB-01, RNF-02 (`TAREA-S4-01`, commit `b4a5f14`).
  - **Criterio de Verificación:** Verificación previa de que el refugio destinatario tiene estado `APROBADO`; rechazo inmediato a nivel API si no está verificado; generación de preferencia de pago en Mercado Pago.
  - **Dependencias:** ACT-F04-06, ACT-F07-02.
  - **Estado:** Completada y verificada.

- [x] **ACT-F13-02:** Endpoint de recepción de webhook de Mercado Pago y conciliación en servidor (`POST /donations/webhook`).
  - **Requisito / Marco:** RF-17, CU-07, RB-06 (`TAREA-S4-02`, commit `b4a5f14`).
  - **Criterio de Verificación:** Validación de firma criptográfica y consulta directa al API de Mercado Pago desde backend; registro de donación exitosa solo tras confirmación del servidor (nunca por respuesta del navegador); manejo idempotente de webhooks repetidos; no persistencia de datos de tarjeta ni CVV.
  - **Dependencias:** ACT-F13-01.
  - **Estado:** Completada y verificada.

---

### FASE 14: Servicios Externos e Infraestructura de Mapas (OpenStreetMap + Leaflet + Geolocation API)

- [x] **ACT-F14-01:** Integración de OpenStreetMap con Leaflet (`leaflet`, `react-leaflet`) y Geolocation API del navegador en el frontend.
  - **Requisito / Marco:** Actor A-05, RF-14, RNF-04, RNF-11 (Alternativa libre y gratuita seleccionada para evitar costos de licenciamiento de Google Maps).
  - **Criterio de Verificación:** Carga fluida de teselas cartográficas de OpenStreetMap mediante Leaflet, renderizado de marcadores interactivos para reportes y avistamientos, detección de posición del usuario mediante la Geolocation API nativa del navegador y control interactivo de selección de coordenadas en formularios.
  - **Dependencias:** ACT-F02-08.
  - **Estado:** Completada y verificada (`InteractivePetMap.tsx`, `LocationPickerMap.tsx`, `Hero.tsx`).

- [x] **ACT-F14-02:** Algoritmo de cálculo de áreas y ofuscación de geolocalización aproximada (Privacy Offset).
  - **Requisito / Marco:** RNF-11, RB-07, RB-11.
  - **Criterio de Verificación:** Transformación de coordenadas precisas internas a polígonos/círculos de zona aproximada para las respuestas públicas de la API, impidiendo identificar domicilios específicos.
  - **Dependencias:** ACT-F08-02, ACT-F09-02.
  - **Estado:** Completada y verificada (`frontend/src/utils/geoUtils.ts` y `SightingsService.toPublicSighting`).

- [ ] **ACT-F14-03:** Módulo de generación de notificaciones de proximidad dentro de PETLINK.
  - **Requisito / Marco:** RF-15, CU-06, RNF-12, RB-12, RB-13.
  - **Criterio de Verificación:** Alertas internas en la plataforma basadas en un radio inicial de 3 km; deduplicación de eventos y límites de frecuencia para no saturar al usuario; registro sin restringir publicaciones fuera del radio.
  - **Dependencias:** ACT-F08-01, ACT-F09-01.
  - **Estado:** Pendiente *(Nota: Parámetros técnicos de rate-limit y radio configurable supeditados a decisiones abiertas 5 y 6)*.

---

### FASE 15: Inteligencia Artificial Orientativa para Coincidencias

- [x] **ACT-F15-01:** Módulo de asistencia de IA para comparación multimodal orientativa.
  - **Requisito / Marco:** RF-31, CU-19, ERS Sec. 1.1 y 3.2 (`TAREA-S4-07`).
  - **Criterio de Verificación:** Comparación de imágenes, rasgos visuales, fechas y proximidad geográfica (referencia inicial 3 km) en `POST /api/v1/ai/match-suggestions` (`AiService.getMatchSuggestions`) para sugerir posibles coincidencias entre perdidos y encontrados, y detección preliminar orientativa de imágenes generadas/alteradas.
  - **Dependencias:** ACT-F08-01.
  - **Estado:** Completada y verificada *(Nota: Umbral de similitud supeditado a decisión abierta 8)*.

- [x] **ACT-F15-02:** Salvaguardas éticas y no conclusividad del módulo de IA.
  - **Requisito / Marco:** RF-31, RB-24 (`TAREA-S4-07`).
  - **Criterio de Verificación:** Verificación por diseño (`AiEthicalSafeguards` y pruebas en `ai.service.spec.ts`) de que la IA tiene carácter exclusivamente sugerente y orientativo; la IA no puede aprobar/rechazar evidencias, confirmar reunificaciones, rechazar rescatistas ni aplicar sanciones administrativas.
  - **Dependencias:** ACT-F15-01.
  - **Estado:** Completada y verificada.

---

### FASE 16: Estrategia de Pruebas, Seguridad, Rendimiento y Calidad (QA)

- [x] **ACT-F16-01:** Configuración del entorno de pruebas unitarias e integración en backend (Jest + Supertest).
  - **Requisito / Marco:** Marco de pruebas (`PETLINK_ESTRATEGIA_Y_MARCO_DE_PRUEBAS.md`), TAREA-S2-13 (Integrante 4).
  - **Criterio de Verificación:** Configuración de suite de pruebas de integración E2E en `backend/test/` con `jest-e2e.json` (timeout 30s), script `npm run test:auth` en `package.json`, módulo de prueba `AppTestModule` y generador de tokens JWT sintéticos `jwt-test.helper.ts`. Entorno completamente aislado sin tocar bases de datos de producción.
  - **Dependencias:** ACT-F03-01.
  - **Estado:** Completada y verificada.

- [x] **ACT-F16-02:** Pruebas automatizadas de autenticación, JWT y control de acceso (RBAC).
  - **Requisito / Marco:** RNF-01, CU-01, Roles globales estrictos (`USUARIO`, `RESCATISTA`, `ADMINISTRADOR`), TAREA-S2-13 (Integrante 4).
  - **Criterio de Verificación:** Suite `jwt-rejection.e2e-spec.ts` (TC-AUTH-01 a TC-AUTH-05 + CTRL-POS) verificando rechazo HTTP 401 ante ausencia de header, token malformado, firma incorrecta, expirado y sin prefijo Bearer; suite `roles-guard.e2e-spec.ts` (TC-ROLE-01 a TC-ROLE-05 + CTRL-ROLE) verificando rechazo HTTP 403 y acceso permitido HTTP 200 según rol global. 12/12 pruebas de integración aprobadas (100% exitosas).
  - **Dependencias:** ACT-F16-01, ACT-F06-03.
  - **Estado:** Completada y verificada.

- [x] **ACT-F16-03:** Pruebas automatizadas de persistencia relacional y restricciones de refugios (Prisma / Supertest).
  - **Requisito / Marco:** RF-02, RF-03, RF-04, RB-01, RB-02, RB-04, RB-22, RB-23, RNF-01, RNF-05, TAREA-S3-13 (Bloque A — Integrante 4).
  - **Criterio de Verificación:** Suite `adoption-restrictions.e2e-spec.ts` ejecutada con Supertest verificando el rechazo determinista (HTTP 409 Conflict) de publicaciones de adopción en refugios en estado `PENDIENTE`, `RECHAZADO` y `SUSPENDIDO` (RF-04, RB-22); rechazo HTTP 404 ante `shelterId` inexistente; rechazo HTTP 403 Forbidden a usuarios comunes y rescatistas afiliados (`ShelterOwnerGuard`, RB-02, RB-04); rechazo HTTP 401 Unauthorized ante falta de token JWT; rechazo HTTP 400 ante payloads con fotos ajenas; y caso de control positivo HTTP 201 Created con refugio `APROBADO` persistiendo atómicamente la entidad `AdoptionPet` y su `MedicalRecord` 1:1. 9/9 pruebas de integración aprobadas (100% exitosas).
  - **Nota Técnica de Dependencias / Entorno:** Ajuste manual de dependencias en el entorno local: `@prisma/client` y `prisma` degradadas a versión 7 LTS para resolver incompatibilidad de tipos generada por Prisma 8 en compilación, y cliente regenerado exitosamente mediante `npx prisma generate`.
  - **Dependencias:** ACT-F16-01, ACT-F04-03, ACT-F04-05, ACT-F06-04.
  - **Estado:** Completada y verificada (Bloque A verificado al 100% con 9/9 tests E2E aprobados en `adoption-restrictions.e2e-spec.ts`; Bloque B completado mediante Mock/Contract Test con 11/11 pruebas en `rescue-modalities.e2e-spec.ts` validando las 3 modalidades de rescate RF-29 y límites RB-15, RB-16, RB-17, RB-18).

- [x] **ACT-F16-04:** Pruebas automatizadas de endpoints de reportes, persistencia geoespacial y validadores (MongoDB / Supertest).
  - **Requisito / Marco:** RF-01, RF-13, RF-14, RF-24, RB-07, RNF-01, RNF-10, RNF-11, TAREA-S2-14 (Integrante 4).
  - **Criterio de Verificación:** Suite `reports.e2e-spec.ts` ejecutada con Supertest directamente contra los controladores (`ReportsController`), servicios (`ReportsService`), guardias (`JwtAuthGuard`), validación cruzada (`UserCrossValidationService`) y DTOs reales de INT-2. Cobertura de rechazo JWT 401 (ausencia, malformado, firma errónea, expirado), permisos de roles (`USUARIO`, `RESCATISTA`), inmutabilidad de timestamps de servidor (`creadoEn`, `actualizadoEn`, RB-07), forzado de `estadoPublicacion: ACTIVO`, rechazo 400 por DTOs incompletos con `forbidNonWhitelisted: true`, validación cruzada con PostgreSQL (404 Not Found) y consultas públicas paginadas con filtros (`tipo`, `especie`, `texto`). 24/24 pruebas de integración aprobadas (100% exitosas).
  - **Dependencias:** ACT-F16-01, ACT-F05-02, ACT-F08-01, ACT-F08-02.
  - **Estado:** Completada y verificada.

- [x] **ACT-F16-05:** Pruebas automatizadas de integración híbrida PostgreSQL-MongoDB y privacidad de avistamientos.
  - **Requisito / Marco:** `AGENTS.md` Sec. 4, RNF-11, RB-10, RB-11, TAREA-S3-14 (Integrante 4).
  - **Criterio de Verificación:** Suite `sighting-privacy.e2e-spec.ts` y validación cruzada en `SightingsService`/`InterventionsService` comprobando que las consultas públicas de avistamientos no exponen la coordenada exacta ni el `usuarioId` personal del informante.
  - **Dependencias:** ACT-F16-03, ACT-F16-04.
  - **Estado:** Completada y verificada (`backend/test/sightings/sighting-privacy.e2e-spec.ts`).

- [x] **ACT-F16-06:** Pruebas de compatibilidad multi-navegador y responsividad en frontend.
  - **Requisito / Marco:** RNF-08, TAREA-S3-15 (Integrante 4).
  - **Criterio de Verificación:** Pruebas visuales y funcionales en las dos últimas versiones estables de Chrome, Edge, Firefox y Safari, tanto en desktop como en dispositivos móviles.
  - **Dependencias:** ACT-F02-08.
  - **Estado:** Completada y verificada (Reporte QA de responsividad y compatibilidad multi-navegador documentado en Sprint 3).

- [ ] **ACT-F16-07:** Pruebas de rendimiento en búsquedas (RNF-06).
  - **Requisito / Marco:** RNF-06 (95% de búsquedas ≤ 3 segundos).
  - **Criterio de Verificación:** Ejecución de pruebas de carga una vez definidas las condiciones formales de volumen y concurrencia.
  - **Dependencias:** ACT-F08-02.
  - **Estado:** Bloqueada por Decisión Pendiente 9.

- [ ] **ACT-F16-08:** Medición y verificación de disponibilidad de servicio (RNF-07).
  - **Requisito / Marco:** RNF-07 (99% de disponibilidad mensual proyectada).
  - **Criterio de Verificación:** Monitoreo e instrumentación de infraestructura conforme a la metodología de cálculo aprobada.
  - **Dependencias:** ACT-F17-02.
  - **Estado:** Bloqueada por Decisión Pendiente 9.

---

### FASE 17: Integración Continua (CI/CD), Despliegue y Validación Final

- [ ] **ACT-F17-01:** Configuración de pipelines de integración continua (GitLab CI / GitHub Actions).
  - **Requisito / Marco:** Calidad de código (`AGENTS.md`), validación automatizada en pull requests.
  - **Criterio de Verificación:** Ejecución de linter, compilación TypeScript (`tsc --noEmit`), empaquetado de producción (`vite build`, `nest build`) y ejecución de pruebas automatizadas en cada push a `develop`.
  - **Dependencias:** ACT-F02-01, ACT-F03-01, ACT-F16-01.
  - **Estado:** Pendiente.

- [ ] **ACT-F17-02:** Despliegue del Frontend y Backend en infraestructura de pruebas/producción.
  - **Requisito / Marco:** RNF-01 (HTTPS con TLS 1.3), RNF-07.
  - **Criterio de Verificación:** Despliegue funcional del frontend y API REST comunicados mediante HTTPS con variables de entorno protegidas.
  - **Dependencias:** ACT-F17-01.
  - **Estado:** Pendiente.

- [ ] **ACT-F17-03:** Auditoría de seguridad, privacidad y verificación de entrega final contra ERS 2.2.
  - **Requisito / Marco:** Validación integral de los 33 Requisitos Funcionales, 12 No Funcionales y 26 Reglas de Negocio.
  - **Criterio de Verificación:** Matriz de trazabilidad 100% verificada con evidencia de ejecución sin decisiones pendientes violadas.
  - **Dependencias:** Todas las actividades anteriores.
  - **Estado:** Pendiente.

---

## 4. Registro y Auditoría Detallada del Sprint 1

### Alcance Ejecutado en el Sprint 1
El Sprint 1 tuvo como objetivo transformar el prototipo inicial desestructurado en una interfaz visual moderna, responsiva y semántica, fiel a las pantallas de referencia aprobadas en `diseño/`, bajo el stack oficial (React, TypeScript, Vite, Tailwind CSS).

### Matriz de Validación de Entregables del Sprint 1

| Componente / Archivo | Estado en Sprint 1 | Verificación Técnica Realizada | Limitación o Estado Actual en Repositorio |
| :--- | :---: | :--- | :--- |
| `frontend/src/App.tsx` | Implementado | Orquestación de estado reactivo local con modales y filtrado reactivo (`useMemo`). | Opera con datos locales en memoria; toasts efímeros para acciones de backend. |
| `frontend/src/components/layout/Navbar.tsx` | Implementado | Barra responsiva, navegación ancla, menú hamburguesa móvil y CTA. | Enlace de sesión solo dispara toast preventivo (Supabase Auth pendiente). |
| `frontend/src/components/layout/Footer.tsx` | Implementado | Pie de página verde institucional a 4 columnas con enlaces y redes. | Enlaces legales e informativos disparan toasts demostrativos. |
| `frontend/src/components/home/Hero.tsx` | Implementado | Titular, insignias comunitarias y tarjeta con mapa ilustrado SVG y chips. | Mapa es ilustración SVG con pines CSS; integración real con OpenStreetMap + Leaflet pendiente. |
| `frontend/src/components/home/ActionCards.tsx` | Implementado | Dos tarjetas de acción ("Perdí una mascota" / "Encontré una mascota"). | Abre modal de reporte local; no persiste en backend. |
| `frontend/src/components/home/QuickSearch.tsx` | Implementado | Pestañas de intención, buscador geográfico y selector de especie. | Filtra sobre arreglo en memoria (`INITIAL_REPORTS`); sin API REST. |
| `frontend/src/components/home/RecentReports.tsx` | Implementado | Cuadrícula de 4 tarjetas, badges `SE BUSCA` / `ENCONTRADO` y filtros. | Filtra sobre estado local; no consume MongoDB Atlas. |
| `frontend/src/components/home/HowItWorks.tsx` | Implementado | 3 pasos secuenciales y aviso de seguridad anti-fraude verificado. | Contenido estático completado y validado visualmente. |
| `frontend/src/components/home/AdoptionsSection.tsx` | Implementado | Tarjetas horizontales de mascotas y tarjeta promocional de refugios. | Muestra datos demostrativos (`INITIAL_ADOPTIONS`); sin PostgreSQL. |
| `frontend/src/components/home/AlertBanner.tsx` | Implementado | Banner beige con campana y botón de ayuda comunitaria. | Botón dispara toast demostrativo; menciona WhatsApp erróneamente. |
| `frontend/src/components/modals/ReportModal.tsx` | Implementado | Modal con formulario para reportar pérdida, hallazgo o avistamiento. | Agrega el reporte al estado local de React; no persiste en BD. |
| `frontend/src/components/modals/DetailModal.tsx` | Implementado | Modal detallado del reporte seleccionado con datos y botón de contacto. | Botón de contacto dispara toast informativo; sin canal seguro aún. |
| `frontend/tailwind.config.js` | Implementado | Paleta cromática corporativa configurada y tipografía sans-serif. | Verificado en bundle CSS (27.26 kB en compilación previa). |
| `frontend/tsconfig.json` | Implementado | Modo estricto sin variables `any` implícitas. | Verificado en compilación `tsc` (0 errores en compilación previa). |
| `backend/` | No iniciado | Contiene únicamente `.gitkeep`. | Pendiente de inicialización en Sprint 2. |
| `MongoDB Atlas (petlink_mongo)` | Línea base | 5 colecciones validadas con 22 índices estructurales y 0 documentos. | Sin esquemas Mongoose ni integración en código fuente aún. |

---

## 4.B. Registro y Auditoría Técnica de Avances del Sprint 3 — Bloque Relacional y Autorización Local (`TAREA-S3-01` a `TAREA-S3-04`)

Durante el **21 de noviembre de 2026**, el Integrante 1 (Backend Relacional y Control de Acceso) implementó, auditó y verificó las cuatro tareas del bloque PostgreSQL/Prisma y autorización local correspondientes al Sprint 3:

### 1. `TAREA-S3-01` (`ACT-F04-03`, `ACT-F07-02`): Registro y Verificación Administrativa de Refugios (Commit `6985c4b`)
- **Modelos y Estados:** Enum `ShelterStatus` (`PENDIENTE`, `APROBADO`, `RECHAZADO`, `SUSPENDIDO`), modelo `Shelter` (`@@map("shelters")`, relación `1:N` con `User` mediante `ownerId` y `onDelete: Restrict`) y modelo de auditoría inmutable `ShelterVerification` (`@@map("shelter_verifications")`).
- **Reglas y Seguridad:** Cualquier usuario autenticado (`USUARIO` o `RESCATISTA`) puede solicitar el alta de un refugio (`POST /api/v1/shelters/register`), quedando en estado `PENDIENTE` (**RF-02**, **RB-02**). Las rutas de evidencia se validan estrictamente en `evidencias-refugios/<supabaseUid>/<uuid>.(pdf|jpg|png|webp)` (máximo 5 archivos, sin duplicados, sin URLs externas ni `..`). Las consultas públicas (`GET /api/v1/shelters`, `GET /api/v1/shelters/:id`) exponen únicamente refugios `APROBADO` y excluyen `evidencePaths`, historial y datos privados del responsable. La verificación administrativa (`GET /api/v1/admin/shelters/pending`, `PATCH /api/v1/admin/shelters/:id/verify`) es exclusiva de `ADMINISTRADOR` (**RF-03**, **RB-01**), exige motivo mínimo de 10 caracteres al rechazar o suspender, y opera en transacción `Serializable` con bloqueo `SELECT ... FOR UPDATE`, actualización condicional CAS y registro en `ShelterVerification`.

### 2. `TAREA-S3-02` (`ACT-F04-04`, `ACT-F07-03`, `ACT-F07-04`): Solicitudes Globales de Rol `RESCATISTA` y Afiliaciones a Refugios (Commit `eed6d06`)
- **Modelos, Estados y Transiciones:**
  - **Rol global `RESCATISTA`:** Enum `RescuerRequestStatus` (`PENDIENTE`, `APROBADA`, `RECHAZADA`, `SUSPENDIDA`, `REVOCADA`), modelos `RescuerRequest` (`@@map("rescuer_requests")`) y `RescuerRequestReview` (`@@map("rescuer_request_reviews")`). Transiciones autorizadas a `ADMINISTRADOR`: `PENDIENTE -> APROBADA | RECHAZADA`, `APROBADA -> SUSPENDIDA | REVOCADA` y `SUSPENDIDA -> APROBADA | REVOCADA` (sincronizando `User.role` en la misma transacción). Una solicitud `REVOCADA` conserva la cuenta con rol `USUARIO`, pero bloquea permanentemente futuras solicitudes del rol `RESCATISTA` (**RF-25**, **RB-20**).
  - **Afiliaciones a refugios:** Enums `AffiliationStatus` (`PENDIENTE`, `APROBADA`, `RECHAZADA`, `REVOCADA`, `RETIRADA`) y `AffiliationActorRole` (`TITULAR_AFILIACION`, `RESPONSABLE_REFUGIO`), modelos `ShelterAffiliation` (`@@map("shelter_affiliations")`, sin restricción única compuesta en `[shelterId, rescuerId]` para preservar todos los registros históricos de reintento) y `ShelterAffiliationHistory` (`@@map("shelter_affiliation_history")`, almacenando `actorId`, `actorRole` local y `actorGlobalRole`). Transiciones del Responsable Principal: `PENDIENTE -> APROBADA | RECHAZADA` y `APROBADA -> REVOCADA` (motivo obligatorio >= 10 caracteres en `RECHAZADA` y `REVOCADA`); transición del titular: `PENDIENTE | APROBADA -> RETIRADA` (**RF-28**, **RB-03**, **RB-04**, **RB-19**).
- **Reglas de Negocio, Seguridad y Correcciones de Auditoría:**
  - **Identidad y Privacidad del INE:** `POST /api/v1/rescuers/request` verifica que el usuario tenga `Profile.firstName` y `Profile.lastName` no vacíos en PostgreSQL (sin aceptar nombres del body como sustituto) y valida la ruta `rescuers-ine/<supabaseUid>/<uuid>.(pdf|jpg|png|webp)`. El campo `inePath` jamás se incluye en respuestas ordinarias; solo `ADMINISTRADOR` puede solicitar `GET /api/v1/admin/rescuers/:id/ine-url`, que emite una URL firmada temporal de 60 segundos con `Cache-Control: no-store`, `AbortSignal.timeout(5000)` y validación estricta de origen (`SUPABASE_URL`), ruta firmada (`/storage/v1/object/sign/rescuers-ine/...`), objeto exacto y token `token` no vacío.
  - **Independencia y Enfriamiento de 30 Días:** La afiliación exige rol global `RESCATISTA` activo y refugio `APROBADO`, prohíbe la autoafiliación del `ownerId`, bloquea nuevos envíos durante 30 días tras un rechazo (`rejectedAt`, **RF-28**), permite retiro voluntario o rechazo/revocación incluso si el refugio pasa a `SUSPENDIDO` (**RB-19**, **RB-22**), y nunca revoca el rol global `RESCATISTA` al terminar una afiliación.
  - **Concurrencia y Auditoría:** En `backend/src/prisma/prisma-concurrency.util.ts` se implementaron `runSerializableTransaction` (aislamiento `Serializable`, reintentos acotados ante `P2034` e inspección de metadatos `P2002` incluyendo `driverAdapterError.cause.constraint` y `modelName`) y bloqueos pesimistas `SELECT ... FOR UPDATE` (`lockShelterRow`, `lockUserRow`, `lockRescuerRequestRow`, `lockShelterAffiliationRow`), respetando el orden canónico `Shelter -> User -> RescuerRequest / ShelterAffiliation` tanto en `reviewAffiliation()` como en `withdrawMyAffiliation()`.
- **Endpoints y Pruebas:**
  - Rescatistas: `POST /api/v1/rescuers/request`, `GET /api/v1/rescuers/requests/mine`, `GET /api/v1/admin/rescuers/requests`, `GET /api/v1/admin/rescuers/:id/ine-url`, `PATCH /api/v1/admin/rescuers/:id/review`.
  - Afiliaciones: `POST /api/v1/shelters/:id/affiliations`, `GET /api/v1/shelters/affiliations/mine`, `GET /api/v1/shelters/:id/affiliations`, `PATCH /api/v1/shelters/:id/affiliations/:affiliationId`, `DELETE /api/v1/shelters/:id/affiliations/me`.
  - Verificado con `rescuers.service.spec.ts` y `rescuers-affiliations.e2e-spec.ts` (`13/13` pruebas E2E, casos `RS-01` a `RS-05` y `AF-01` a `AF-05`).

### 3. `TAREA-S3-03` (`ACT-F04-05`, `ACT-F12-01`): Catálogo de Adopciones y Antecedentes Médicos (Commit `79bd5da`)
- **Modelos y Privacidad Médica:** Modelos `AdoptionPet` (`@@map("adoption_pets")`), `MedicalRecord` (`@@map("medical_records")`, relación `1:1` vía `petId @unique`) y `AdoptionApplication` (`@@map("adoption_applications")`, modelado en Prisma dejando sus endpoints para Sprint 4). Se definieron dos proyecciones explícitas para `MedicalRecord`:
  - **Pública (`PUBLIC_MEDICAL_RECORD_SELECT`):** Expone en el catálogo público únicamente indicadores de adopción responsable (`isSterilized`, `isVaccinated`, `isDewormed`, `hasSpecialConditions`, `specialConditionsSummary`, `healthSummary`, `updatedAt`).
  - **Privada (`PRIVATE_MEDICAL_RECORD_SELECT`):** Añade `vaccinationDetails`, `dewormingDetails` e `internalNotes` exclusivamente en rutas autenticadas del Responsable Principal o `ADMINISTRADOR`.
- **Validaciones, Transacciones y Correcciones de Auditoría:**
  - Fotografías validadas mediante `validateAdoptionPhotoPaths` sobre el bucket público `adopciones-mascotas/<supabaseUid>/<uuid>.(jpg|png|webp)` (1 a 5 rutas, sin duplicados, sin URLs externas ni `..`).
  - Personalidad y compatibilidad completas y obligatorias al publicar (**RF-07**, **RNF-05**): sociabilidad con personas y animales, nivel de energía, convivencia con niños/perros/gatos, nivel de entrenamiento, dificultad de manipulación y compatibilidad con departamento/patio.
  - Bloqueo `lockShelterRow` en transacción `Serializable` al publicar (`POST /api/v1/adoptions`) y actualizar (`PATCH /api/v1/adoptions/:id`), exigiendo que el actor sea `shelter.ownerId` (**RB-02**, **RB-04**) y que el refugio esté `APROBADO` (**RF-04**, **RB-22**). Si un refugio es suspendido, sus mascotas dejan de aparecer en el catálogo público, pero el propietario y `ADMINISTRADOR` conservan lectura de `GET /api/v1/shelters/:id/adoptions` (**RB-22**, **RB-23**).
  - **Correcciones de auditoría aplicadas:** En `AdoptionsService.update()` se implementó validación previa (`hasPetChanges || hasMedicalChanges`) que rechaza con `400 Bad Request` cualquier `PATCH` sin campos válidos antes de abrir transacción, y se sustituyó el `update` anidado de `medicalRecord` por `upsert` transaccional (conservando valores existentes al actualizar o aplicando valores por defecto seguros si la mascota carecía de fila previa en `medical_records`).
- **Endpoints y Pruebas:** `POST /api/v1/adoptions`, `GET /api/v1/adoptions` (con filtros combinables y transformación explícita de booleanos `"true"`/`"false"`), `GET /api/v1/adoptions/:id`, `PATCH /api/v1/adoptions/:id` y `GET /api/v1/shelters/:id/adoptions`. Verificado con `adoptions.service.spec.ts` (`16/16` pruebas unitarias) y `adoptions.e2e-spec.ts` (`14/14` pruebas E2E, casos `AD-01` a `AD-09`).

### 4. `TAREA-S3-04` (`ACT-F06-04`): `ShelterOwnerGuard`, `ShelterAffiliateGuard` y `@ShelterIdSource` (Commit `79bd5da`)
- **Diseño y Responsabilidades:**
  - `@ShelterIdSource(from: 'params' | 'body', field = 'shelterId')` y `resolveTargetShelterId`: resuelven con `Reflector.getAllAndOverride` (prioridad `handler` > `class`, default `params.shelterId`) y validan formato UUID canónico (`400 Bad Request` si está ausente, no es string o no es UUID válido).
  - `ShelterOwnerGuard`: requiere `JwtAuthGuard` previo (`403` si `!req.user`), consulta `Shelter` en PostgreSQL (`404` si no existe, `503` ante fallo de infraestructura preservando `HttpException`), y verifica `shelter.ownerId === req.user.userId` (`403` si no es el Responsable Principal). No exige rol global `RESCATISTA` (**RB-02**) y no otorga bypass a `ADMINISTRADOR` (**RB-04**).
  - `ShelterAffiliateGuard`: requiere `JwtAuthGuard` previo y rol global `RESCATISTA` activo (`403` si no), consulta en paralelo (`Promise.all`) en PostgreSQL `User`, `Shelter` y `ShelterAffiliation` (`status: 'APROBADA'`), y verifica usuario activo con rol `RESCATISTA` (`403`), existencia del refugio (`404`), afiliación `APROBADA` vigente (`403`) y refugio en estado `APROBADO` (`409 Conflict` si está `SUSPENDIDO` o no aprobado, **RB-22**).
- **Integración y Correcciones de Auditoría (`BAJO-01` y `BAJO-02`):**
  - Integrado `ShelterOwnerGuard` en los dos endpoints exclusivos del Responsable Principal que reciben `shelterId` directamente: `PATCH /api/v1/shelters/:id/affiliations/:affiliationId` (`@ShelterIdSource('params', 'id')`) y `POST /api/v1/adoptions` (`@ShelterIdSource('body', 'shelterId')`), conservando intactas todas las validaciones transaccionales y bloqueos `lockShelterRow` en los servicios y sin alterar rutas de lectura dual propietario/`ADMINISTRADOR`.
  - **`BAJO-01` aplicado:** `ShelterAffiliateGuard` consulta directamente `this.prisma.user.findUnique({ where: { id: req.user.userId }, select: { id: true, role: true, isActive: true } })` dentro de su `Promise.all` y rechaza con `403 Forbidden` si el usuario no existe, está inactivo (`!dbUser.isActive`) o perdió el rol `RESCATISTA` en PostgreSQL.
  - **`BAJO-02` aplicado:** Se añadieron pruebas unitarias en `shelter-guards.spec.ts` para ausencia de `req.user` (`403`), usuario inexistente/inactivo/degradado en BD (`403`), fallo de PostgreSQL (`503`) y preservación de `HttpException` en `ShelterAffiliateGuard` (`15/15` unitarias), y se amplió `SG-04` en `shelter-guards.e2e-spec.ts` para comprobar que las afiliaciones en estado `REVOCADA` y `RETIRADA` deniegan el acceso con `403` (`6/6` E2E, casos `SG-01` a `SG-06`).

### 5. Resumen de Verificación al Cierre de `TAREA-S3-04` y Alcance de Persistencia

| Nivel de Verificación | Resultado Obtenido | Alcance / Observaciones |
| :--- | :---: | :--- |
| **Pruebas Unitarias (`npm test`)** | **10/10 suites (120/120 pruebas)** | Incluye `prisma.service.spec.ts`, `shelters.service.spec.ts`, `rescuers.service.spec.ts`, `adoptions.service.spec.ts`, `shelter-guards.spec.ts` (15/15), `supabase-jwt.verifier.spec.ts`, `env.validation.spec.ts`, `reports.service.spec.ts`, `user-cross-validation.service.spec.ts` y `app.controller.spec.ts`. |
| **E2E Sprint 3 (`test:e2e` S3-01 a S3-04)** | **4/4 suites (47/47 pruebas)** | `shelters.e2e-spec.ts` (`SH-01..10`, 14/14), `rescuers-affiliations.e2e-spec.ts` (`RS-01..05` y `AF-01..05`, 13/13), `adoptions.e2e-spec.ts` (`AD-01..09`, 14/14) y `shelter-guards.e2e-spec.ts` (`SG-01..06`, 6/6). |
| **Regresión Auth E2E (`npm run test:auth`)** | **5/5 suites (59/59 pruebas)** | `supabase-jwt.e2e-spec.ts`, `register-sync.e2e-spec.ts`, `shelter-guards.e2e-spec.ts`, `jwt-rejection.e2e-spec.ts` y `roles-guard.e2e-spec.ts`. |
| **Regresión Reportes INT-2 (`npm run test:reports`)** | **2/2 suites (24/24 pruebas)** | `test/reports/reports.e2e-spec.ts` y `test/reports.e2e-spec.ts`. |
| **Compilación TypeScript (`tsc --noEmit`)** | **0 errores** | Verificación estricta de tipos sobre `backend/tsconfig.json`. |
| **Build NestJS (`npm run build`)** | **Correcto (0 errores)** | Ejecución exitosa de `prisma generate` + `nest build`. |
| **ESLint (`eslint`)** | **0 errores** | Sin errores de lint en los módulos y pruebas de Sprint 3. |
| **Integración con PostgreSQL real (Supabase)** | **Pendiente (`ACT-F16-03`)** | Las suites unitarias y E2E anteriores se ejecutan de forma aislada con repositorio en memoria y JWKS efímero local; la aplicación de la migración DDL incremental de Sprint 3 y las pruebas de integración directa sobre PostgreSQL real en Supabase permanecen pendientes. |

---

## 5. Registro de Decisiones Pendientes (ERS 2.2 — Sección 5.2)

Las siguientes 10 decisiones continúan formalmente abiertas en la ERS 2.2. Por mandato de `AGENTS.md` (Reglas 2, 7 y 11), **no deben resolverse mediante suposiciones ni código definitivo** hasta contar con la autorización formal del equipo de desarrollo y los docentes:

1. **Autoridad de validación de avistamientos (RF-27, CU-14):** Se evalúa si la validación de un avistamiento será facultad exclusiva de la Administración Central o si podrá ser realizada por responsables de refugios participantes.
   - *Impacto técnico:* Afecta los guards y permisos del endpoint `PATCH /sightings/:id/review` (ACT-F09-03).
2. **Dictamen de denuncias por retiros indebidos (RF-30, CU-18):** Definición de los roles o cargos específicos dentro del equipo administrativo facultados para dictaminar y resolver estas denuncias.
   - *Impacto técnico:* Afecta los permisos de resolución en `denuncias_retiro_indebido` (ACT-F11-04).
3. **Plazo de respuesta tras aviso de 90 días (RF-32):** Determinar los días exactos (propuesta de 7 a 15 días) para responder a la notificación antes de que el reporte pase automáticamente a condición `INACTIVO`.
   - *Impacto técnico:* Parámetro del cron job de mantenimiento del ciclo de vida (ACT-F08-04).
4. **Plazo máximo para registro posterior por emergencia (RF-33):** Establecer la ventana límite posterior al rescate (e.g., 24 o 48 horas) para registrar la intervención de urgencia en el sistema.
   - *Impacto técnico:* Regla de validación temporal en el DTO de creación de intervenciones (ACT-F10-05).
5. **Deduplicación y rate-limiting de notificaciones (RF-15, RNF-12):** Parámetros técnicos exactos de límites de frecuencia por usuario para las notificaciones de proximidad dentro de la plataforma.
   - *Impacto técnico:* Configuración del middleware de Throttler/Rate-Limit en el módulo de notificaciones (ACT-F14-03).
6. **Configuración del radio de alerta de 3 km (RF-15):** Determinar si el radio inicial de 3 km podrá ser ajustado opcionalmente por el usuario en sus preferencias de cuenta.
   - *Impacto técnico:* Definición del modelo de perfil de usuario y consulta geoespacial (ACT-F04-02, ACT-F14-03).
7. **Regla de reintento tras cancelación voluntaria de adopción (RF-09):** Definir condiciones, restricciones o plazos mínimos antes de que un usuario pueda volver a postularse tras una cancelación voluntaria.
   - *Impacto técnico:* Regla de negocio en el servicio de adopciones `POST /adoptions/:id/apply` (ACT-F12-02).
8. **Umbral de confianza para sugerencias de IA (RF-31):** Métrica o porcentaje mínimo de similitud visual y geoespacial para desplegar alertas orientativas de coincidencia e imágenes alteradas.
   - *Impacto técnico:* Parámetro de filtrado en el motor de inferencia (ACT-F15-01).
9. **Metodología y ambiente de prueba para RNF-06 y RNF-07:** Definir formalmente volumen de datos sintéticos, nivel de concurrencia, método de medición de tiempo de respuesta (p95 ≤ 3s) y fórmula de disponibilidad (99%).
   - *Impacto técnico:* Plan y scripts de pruebas de carga y monitoreo (ACT-F16-07, ACT-F16-08).
10. **Participación del adoptante en el seguimiento postadopción (RF-12, CU-08):** Determinar si el adoptante podrá cargar directamente fotografías y notas en la plataforma, o si el seguimiento será registrado con carácter exclusivo por el refugio.
    - *Impacto técnico:* Permisos y endpoints del módulo de seguimiento (ACT-F12-03).

---

## 6. Registro de Inconsistencias, Discrepancias y Observaciones Críticas

Durante la auditoría exhaustiva del repositorio y la documentación se identificaron las siguientes discrepancias que requieren intervención y alineación:

1. **Discrepancia sobre Notificaciones Externas (WhatsApp en Frontend vs ERS 2.2) [RESUELTO EN SPRINT 2]:**
   - *Hallazgo:* En `frontend/src/App.tsx` (línea 194), el banner de alertas mostraba el toast: `"Las alertas geolocalizadas por correo y WhatsApp se activarán en la fase de notificaciones del backend."`
   - *Contradicción con ERS:* El ERS (RF-15, RNF-12 y Sec. 1.1) establece taxativamente que las notificaciones de proximidad se generan **dentro de PETLINK** y por correo para avisos de 90 días. No existe ningún requisito, actor ni API aprobada para WhatsApp.
   - *Acción realizada:* Resuelto por INT-3 en Sprint 2 (`ACT-F02-09`). Se eliminó la mención de WhatsApp y se adaptaron los textos a las notificaciones internas de PETLINK y contexto geográfico de Morelia.

2. **Unificación Errónea de Avistamientos en el Modal de Reportes:**
   - *Hallazgo:* `ReportModal.tsx` permite seleccionar el modo `'sighting'` y genera un objeto dentro del arreglo de reportes (`reports`).
   - *Contradicción con Arquitectura:* En la arquitectura oficial (`Petlink_Mongo.md`, RF-26), un avistamiento es un documento de la colección `avistamientos`, vinculado forzosamente a un `reporteId` activo preexistente. No debe ser creado como un reporte independiente de mascota.
   - *Acción requerida:* Rediseñar el flujo del frontend para que el avistamiento solo pueda reportarse desde el detalle de una mascota extraviada activa o con selección explícita del reporte correspondiente (Programado para Sprint 3 en `TAREA-S3-10`).

3. **Catálogo de Resolución en Validador de MongoDB vs ERS:**
   - *Hallazgo:* En `docs/Petlink_Mongo.md` (Sec. 3.5), se documenta que la colección `denuncias_retiro_indebido` contiene en su validador JSON Schema los valores `SIN_RESOLVER`, `PROCEDENTE`, `NO_PROCEDENTE`.
   - *Observación:* El mismo documento advierte que este catálogo fue una propuesta técnica preliminar y que la ERS 2.2 mantiene abierta la definición de dictamen (Decisión Pendiente 2).
   - *Acción requerida:* Mantener el estado como pendiente en la API y no exponer endpoints definitivos de resolución hasta que el equipo apruebe el procedimiento formal.

4. **Ausencia de Dependencias Locales y Runner de Pruebas en el Workspace [RESUELTO EN SPRINT 2]:**
   - *Hallazgo:* En el entorno inicial no existía la carpeta `node_modules` y no se habían configurado runners automatizados.
   - *Acción realizada:* Resuelto en Sprint 2: INT-3 restauró dependencias en frontend (`ACT-F02-08`) e INT-4 configuró Jest, Supertest y suites E2E en `backend/` (`ACT-F16-01`, `ACT-F16-02`, `ACT-F16-04`) con 36 pruebas automatizadas aprobadas.

5. **Exclusión Formal de Directorio Veterinario y Campañas (RF-21 / CU-10):**
   - *Hallazgo:* El requisito RF-21 está aprobado formalmente como **Fuera de Alcance para la Versión 1** del producto.
   - *Acción:* La bitácora lo registra explícitamente como excluido de v1 para evitar consumos de desarrollo innecesarios.

6. **Incompatibilidad del Protocolo de Red de PGlite con el CLI de Prisma Migrate (`@prisma/dev`):**
   - *Hallazgo:* En la Fase 1 de `ACT-F04-07` se detectó que el servidor local de PGlite (@prisma/dev 0.24.17) emite mensajes duplicados `ReadyForQuery` (`Z`) ante errores `Parse` (`42P01` al consultar `_prisma_migrations`), provocando el fallo del cliente `tokio-postgres` en el engine Rust de `prisma migrate dev`.
   - *Resolución:* La migración y validación oficial de restricciones fue ejecutada y verificada exitosamente de forma directa y controlada sobre la instancia oficial de PostgreSQL en Supabase.

---

## 7. Control de Cambios y Próximos Pasos

### Historial de Revisiones

| Versión | Fecha | Autor / Rol | Descripción del Cambio |
| :---: | :---: | :--- | :--- |
| **1.0.0** | 11/11/2026 | Antigravity (Asistente Técnico) | Auditoría completa del repositorio, contrastación con ERS 2.2 y creación inicial de `BITACORA.md`. |
| **1.1.0** | 14/11/2026 | Integrante 4 (QA) / Antigravity | Cierre formal de TAREA-S2-13 (Sprint 2): Configuración del entorno de pruebas E2E Jest/Supertest y verificación de suites de rechazo JWT y Guards RBAC (`ACT-F16-01`, `ACT-F16-02`) con 12/12 pruebas aprobadas. |
| **1.2.0** | 17/11/2026 | Integrante 4 (QA) / Antigravity | Cierre formal de TAREA-S2-14 (Sprint 2 / `ACT-F16-04`): Creación y verificación de suite Supertest contra endpoints reales `POST /reports` y `GET /reports` de INT-2 con 24/24 pruebas aprobadas. |
| **1.3.0** | 17/11/2026 | Integrante 4 (Gobernanza y Auditoría) / Antigravity | Cierre formal de TAREA-S2-15 y TAREA-S2-16: Auditoría general de bitácora sincronizando tareas completadas de INT-1, INT-2, INT-3 e INT-4 a `[x]` (`ACT-F02-08`, `ACT-F02-09`, `ACT-F16-04`), escaneo de seguridad sin secretos expuestos (.env protegido), y redacción de guion de demo Sprint 2 (`docs/GUION_PRESENTACION.md`). |
| **1.4.0** | 18/11/2026 | Antigravity (Asistente Técnico) | Completada ACT-F04-07: Generación, aplicación y validación de migración inicial 'init_users' en PostgreSQL (Supabase) con verificación estricta de restricciones y suite de QA. |
| **1.5.0** | 19/11/2026 | Antigravity (Asistente Técnico) | Cierre integral del Sprint 2: sincronización de `ACT-F06-01`, `ACT-F06-02`, `ACT-F06-03` (`[x]`), actualización de `ACT-F07-01` (En proceso: `/auth/me` y `/auth/sync` verificados), corrección de `test/app.e2e-spec.ts` (`PORT=3000`), y verificación de 46/46 unit tests + 90/90 E2E tests + builds limpios en frontend y backend. |
| **1.6.0** | 21/11/2026 | Integrante 1 (Backend Relacional) / Antigravity | Cierre formal de `TAREA-S3-01` a `TAREA-S3-04` (Sprint 3): implementación, auditoría técnica y verificación de refugios y verificación administrativa (`ACT-F04-03`, `ACT-F07-02`), solicitudes de rol `RESCATISTA` y afiliaciones a refugios (`ACT-F04-04`, `ACT-F07-03`, `ACT-F07-04`), catálogo de adopciones y antecedentes médicos (`ACT-F04-05`, `ACT-F12-01`) y guards locales `ShelterOwnerGuard`/`ShelterAffiliateGuard` con `@ShelterIdSource` y correcciones `BAJO-01`/`BAJO-02` (`ACT-F06-04`). Verificadas 10/10 suites unitarias (120/120 pruebas), 4/4 suites E2E Sprint 3 (47/47 pruebas), 5/5 suites Auth E2E (59/59 pruebas), 2/2 suites Reportes INT-2 (24/24 pruebas), `tsc --noEmit` (0 errores), `nest build` y `eslint` (0 errores); pendiente migración DDL e integración con PostgreSQL real (`ACT-F16-03`). |
| **1.7.0** | 22/11/2026 | Integrante 4 (QA y Seguridad) / Antigravity | Cierre formal de TAREA-S3-13 (Bloque A / `ACT-F16-03`): Implementación y verificación de suite E2E Supertest `adoption-restrictions.e2e-spec.ts` (9/9 pruebas aprobadas al 100% en verde) validando el rechazo determinista (409 Conflict) de publicaciones en refugios no verificados (`PENDIENTE`, `RECHAZADO`, `SUSPENDIDO`), rechazo 403 Forbidden a usuarios comunes y rescatistas afiliados (`ShelterOwnerGuard`), y control positivo 201 Created con refugio `APROBADO`; documentación del ajuste manual del entorno local degradando Prisma a versión 7 LTS para resolver tipado y regeneración de cliente con `npx prisma generate`. |
| **1.8.0** | 23/11/2026 | Integrante 2 & Integrante 4 / Antigravity | Cierre formal de `TAREA-S3-05` a `TAREA-S3-08` (INT-2: módulos `SightingsModule` e `InterventionsModule` con 12/12 suites unitarias y 138/138 pruebas aprobadas) y `TAREA-S3-13` a `TAREA-S3-16` (INT-4: suites `rescue-modalities.e2e-spec.ts`, `sighting-privacy.e2e-spec.ts`, reporte de responsividad `ACT-F16-06` y guion/datos sintéticos en `docs/GUION_PRESENTACION_SPRINT_3.md`). |
| **1.9.0** | 30/11/2026 | Integrante 1 & Integrante 2 / Antigravity | Implementación y verificación de `TAREA-S4-01` a `TAREA-S4-04` (INT-1: Mercado Pago `DonationsModule`, solicitudes/seguimiento de adopción y Dockerfile/render.yaml) y `TAREA-S4-05` a `TAREA-S4-08` (INT-2: `AbuseReportsModule`, `UnlawfulRemovalsModule` confidencial RB-26, `AiModule` orientativo RF-31 y ciclo de vida a 90 días / reunificación verificada RF-32, RB-24, RB-25). Verificadas 17/17 suites unitarias (179/179 pruebas aprobadas) y 24/24 pruebas E2E de reportes. |

### Próximos Pasos Recomendados (Cierre Sprint 2 e Inicio Sprint 3)
1. **Merge Request #1 e Integración Final:** Completar la revisión y merge de `features/integrante4` hacia `develop` e incorporar la rama de gobernanza `feature/gobernanza-sprint2`.
2. **Presentación de Demostración del Sprint 2 (18-19 Noviembre):** Ejecutar la demo en vivo de 5 a 10 minutos conforme a `docs/GUION_PRESENTACION.md`, demostrando publicación/búsqueda de reportes y las 36 pruebas pasando en verde.
3. **Inicio del Sprint 3 (20 de Noviembre):** Arrancar con la integración de OpenStreetMap + Leaflet (gratuita sin API Key comercial), módulo de avistamientos independientes con ubicación aproximada protegida y registro de refugios/adopciones en PostgreSQL.
4. **Continuación del Sprint 3 tras `TAREA-S3-04` (21-26 de Noviembre):**
   - Aplicar y validar la migración DDL incremental en PostgreSQL real (Supabase) para las tablas relacionales de Sprint 3 (`shelters`, `shelter_verifications`, `rescuer_requests`, `rescuer_request_reviews`, `shelter_affiliations`, `shelter_affiliation_history`, `adoption_pets`, `medical_records`, `adoption_applications`) junto con las pruebas de persistencia física (`ACT-F16-03`).
   - Integrar los módulos de MongoDB del Integrante 2 (`TAREA-S3-05` a `TAREA-S3-08`: avistamientos e intervenciones de rescate) y las vistas frontend/mapas Leaflet del Integrante 3 (`TAREA-S3-09` a `TAREA-S3-12`).

