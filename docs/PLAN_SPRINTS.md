# PLAN DE SPRINTS Y DISTRIBUCIÓN DE TRABAJO — PROYECTO PETLINK

**Plataforma Unificada de Adopción y Reporte de Extravíos de Mascotas**  
**Asignatura:** Ingeniería de Software  
**Institución:** Tecnológico Nacional de México — Campus Morelia  
**Equipo de Desarrollo:** 4 Integrantes (Ingeniería en Sistemas Computacionales)  
**Documentos de Referencia:**  
- `docs/Guía de recomendaciones para el desarrollo de proyectos de software asistido por IA (1).pdf`  
- `AGENTS.md` (Gobernanza y directrices técnicas para Antigravity)  
- `docs/PETLINK_ERS_Final.docx` (ERS IEEE 29148 — Versión 2.2 Consolidada)  
- `docs/PETLINK_PRD_v1.0.md` (Product Requirements Document v1.0)  
- `BITACORA.md` (Bitácora general de seguimiento con 92 actividades)  
- `docs/PETLINK_CONTEXTO_Y_REQUISITOS_BD.md` y `docs/Petlink_Mongo.md`  
- `docs/PETLINK_ESTRATEGIA_Y_MARCO_DE_PRUEBAS.md`  

**Fecha de Planificación:** 14 de noviembre de 2026  
**Horizonte Temporal:** 14 de noviembre al 3 de diciembre de 2026  

---

## 1. Calendario de Hitos y Entregas

| Hito | Periodo de Ejecución | Fecha de Presentación / Demo | Enfoque Principal |
| :--- | :---: | :---: | :--- |
| **Sprint 1 (Completado)** | 1 al 10 de noviembre | 10 de noviembre de 2026 | Línea base frontend (UI/UX), arquitectura de componentes y validación de BD MongoDB Atlas. |
| **Sprint 2** | 14 al 18 de noviembre | **18 - 19 de noviembre de 2026** | Núcleo del Backend (NestJS), Autenticación Supabase Auth, Persistencia Híbrida y Reportes Reales en MongoDB. |
| **Sprint 3** | 20 al 26 de noviembre | **26 - 27 de noviembre de 2026** | Avistamientos, Intervenciones de Rescate, Gestión de Refugios/Afiliaciones, Catálogo de Adopciones y OpenStreetMap + Leaflet + Geolocation API. |
| **Sprint 4 (Entrega Final)** | 28 de noviembre al 2 de diciembre | **2 - 3 de diciembre de 2026** | Donaciones (Mercado Pago), Solicitudes de Adopción, Moderación/Denuncias, Asistencia IA, Pruebas Integrales y Despliegue. |

---

## 2. SPRINT 1 (Completado): Línea Base Frontend y Documentación

**Periodo:** 1 al 10 de noviembre de 2026  
**Presentación / Cierre:** 10 de noviembre de 2026 (`docs/informe_implementacion_sprint_1.md`)  
**Estado:** Completado. Se presenta solo como resumen (sin asignación por integrante).

### 2.1 Objetivo del Sprint 1
Transformar el prototipo inicial monolítico en una interfaz moderna, responsiva y modular, fiel a los diseños aprobados en `diseño/`, y consolidar la documentación técnica de referencia del proyecto.

### 2.2 Resumen de lo realizado
1. **Documentación y gobernanza (`ACT-F01-01` a `ACT-F01-07`):** `AGENTS.md`, ERS 2.2 (`PETLINK_ERS_Final.docx`), contexto de BD híbrida, estrategia de pruebas, guía técnica de MongoDB, propuesta e informe del Sprint 1.
2. **Frontend (`ACT-F02-01` a `ACT-F02-07`):** Configuración de React 18 + TypeScript + Vite 6 + Tailwind CSS con la paleta institucional y descomposición en componentes (`Navbar`, `Footer`, `Hero`, `ActionCards`, `QuickSearch`, `RecentReports`, `HowItWorks`, `AdoptionsSection`, `AlertBanner`, `ReportModal`, `DetailModal`). En ese momento la página operaba con datos de demostración en memoria (`initialReports.ts`, `initialAdoptions.ts`).
3. **MongoDB Atlas (`ACT-F05-01`):** Validación estructural de la base `petlink_mongo`: 5 colecciones y 22 índices válidos, sin documentos.
4. **Backend:** No se inició en el Sprint 1 (`backend/` solo contenía `.gitkeep`).

### 2.3 Limitaciones heredadas al Sprint 2
- Sin persistencia real ni API REST; las acciones de backend se simulaban con avisos.
- Texto con mención a WhatsApp y ubicaciones de ejemplo ajenas a Morelia (corregido en `TAREA-S2-09`).
- El modo "avistamiento" se registra como reporte independiente (pendiente de rediseño en `TAREA-S3-10`).

---

## 3. Definición de Roles del Equipo de 4 Integrantes

Para garantizar una distribución equilibrada, clara y sin cuellos de botella durante cada sprint, se asigna una responsabilidad técnica primordial a cada integrante, manteniendo la colaboración cruzada:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                 EQUIPO PETLINK (4 INTEGRANTES)                         │
├──────────────────────────┬──────────────────────────┬──────────────────────────────────┤
│ Integrante 1 (INT-1)     │ Integrante 2 (INT-2)     │ Integrante 3 (INT-3)             │
│ Backend Relacional &     │ Backend NoSQL, Ciclo de  │ Frontend, UI/UX &                │
│ Autenticación            │ Vida & Servicios API     │ Integración API REST             │
│ (NestJS + Supabase Auth  │ (NestJS + MongoDB Atlas  │ (React + TypeScript +            │
│  + Prisma / PostgreSQL)  │  + Mongoose + Servicios) │  Tailwind CSS + Axios)           │
├──────────────────────────┴──────────────────────────┴──────────────────────────────────┤
│ Integrante 4 (INT-4)                                                                   │
│ Control de Calidad (QA), Pruebas Automatizadas, Seguridad & Documentación / DevOps     │
│ (Jest + Supertest + Vitest + CI/CD + Bitácora)                                         │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

- **Integrante 1 (INT-1) — Responsable de Backend Relacional y Autenticación:**
  - Configuración base de NestJS, módulos relacionales, Prisma ORM, conexión a PostgreSQL en Supabase, integración con Supabase Auth (JWT, Guards, RBAC), endpoints de usuarios, refugios y donaciones.
- **Integrante 2 (INT-2) — Responsable de Backend NoSQL, Geoespacial y Lógica Documental:**
  - Módulo Mongoose en NestJS, modelos de MongoDB Atlas, endpoints de reportes de mascotas, avistamientos comunitarios, intervenciones de rescate, denuncias privadas, webhooks e integración de IA.
- **Integrante 3 (INT-3) — Responsable de Frontend, Estado e Integración:**
  - Consumo de API REST con Axios/Fetch, gestión del estado de autenticación y datos, conexión de componentes existentes con el backend real, desarrollo de nuevas pantallas y formularios interactivos.
- **Integrante 4 (INT-4) — Responsable de Pruebas (QA), Seguridad, DevOps y Documentación:**
  - Configuración y ejecución del marco de pruebas (Jest, Supertest, Vitest), pruebas de esquemas y permisos, verificación de reglas de negocio, actualización de `BITACORA.md`, guiones de presentación y pipeline de despliegue.

---

## 4. SPRINT 2: Núcleo del Backend, Autenticación y Core de Mascotas Extraviadas

**Periodo:** 14 al 18 de noviembre de 2026  
**Presentación / Evaluación:** **18 - 19 de noviembre de 2026**  
**Prioridad Funcional:** 70% Recuperación de mascotas extraviadas (Fundamentos).

### 4.1 Objetivo del Sprint 2
Construir y desplegar la arquitectura base del Backend en NestJS, integrar la autenticación y control de acceso con Supabase Auth (JWT y RBAC), conectar la persistencia híbrida (PostgreSQL mediante Prisma y MongoDB Atlas mediante Mongoose), y habilitar el ciclo funcional real de publicación y consulta de reportes de mascotas extraviadas conectando el frontend existente con la base de datos real.

### 4.2 ¿Cómo desarrollar cada fase? (Tecnologías y Paso a Paso Técnico)

```
[Cliente Web: React] ──(JWT)──> [NestJS REST API: Port 3000]
                                      │
               ┌──────────────────────┴──────────────────────┐
               ▼                                             ▼
     [Prisma ORM (v7.10.1)]                        [Mongoose ODM (v8.x)]
               │                                             │
               ▼                                             ▼
   [PostgreSQL / Supabase]                         [MongoDB Atlas Cluster]
   (Usuarios, Perfiles, Roles)                    (reportes_mascotas: GeoJSON)
```

1. **Fase Preparatoria y Dependencias:**
   - **Frontend:** Ejecutar `npm install` en `frontend/` para restaurar `node_modules` (permitido formalmente al iniciar implementación).
   - **Backend:** En `backend/`, inicializar NestJS con `@nestjs/cli`: `npx @nestjs/cli new . --skip-git --package-manager npm`.
   - **Librerías Backend clave (instaladas):** `@nestjs/config`, `class-validator`, `class-transformer`, `@prisma/client`, `prisma`, `@prisma/adapter-pg`, `pg`, `@nestjs/mongoose`, `mongoose` y `jose` (verificación de JWT de Supabase vía JWKS). *Nota: no se usó `passport`/`passport-jwt`; `helmet` y rate-limiting quedan pendientes (`ACT-F03-04`).*
2. **Fase de Persistencia Relacional:**
   - Configurar `prisma/schema.prisma` con modelos `User`, `Role`, `Profile` respetando los 3 roles globales (`USUARIO`, `RESCATISTA`, `ADMINISTRADOR`) del ERS RF-01. Ejecutar `npx prisma migrate dev --name init_users`.
3. **Fase de Persistencia NoSQL:**
   - Conectar Mongoose a `petlink_mongo` en Atlas. Implementar el esquema `ReporteMascota` con tipos estrictos: `estadoCaso` (`PERDIDA`, `ENCONTRADA`, `BAJO_RESGUARDO`, `REUNIDA_CON_SU_FAMILIA`) y `estadoPublicacion` (`ACTIVO`, `INACTIVO`, `CERRADO_POR_USUARIO`, `CERRADO_POR_ADMINISTRACION`).
4. **Fase de Autenticación y Autorización:**
   - Crear `JwtStrategy` que valide tokens emitidos por Supabase Auth contra la clave pública/JWKS. Implementar `@UseGuards(JwtAuthGuard, RolesGuard)` y decorador `@Roles(...)`.
5. **Fase de Conexión Frontend:**
   - Configurar cliente HTTP Axios en `frontend/src/api/client.ts`. Sustituir la inserción local en memoria de `ReportModal.tsx` por una llamada `POST /api/v1/reports`, y alimentar `RecentReports.tsx` y `QuickSearch.tsx` desde `GET /api/v1/reports`.

---

### 4.3 Asignación de Tareas del Sprint 2 para el Equipo de 4

#### Integrante 1 (INT-1): Backend Base, Prisma y Autenticación Supabase
- [x] **TAREA-S2-01 (Cod. BITACORA: `ACT-F03-01`, `ACT-F03-02`):** Inicializar el proyecto NestJS en `backend/`, configurar variables de entorno tipadas con `@nestjs/config` y archivo `.env.example` (sin secretos). [Verificado: NestJS 10.4.22 inicializado y validación de variables de entorno tipada con class-validator al 100%].
- [x] **TAREA-S2-02 (Cod. BITACORA: `ACT-F04-01`, `ACT-F04-02`, `ACT-F04-07`):** Configurar Prisma ORM con PostgreSQL en Supabase. Modelar tablas `User`, `Role` y `Profile`. Ejecutar y verificar la migración inicial. [Verificado: Prisma 7.10.1, migración `init_users` aplicada y validada en Supabase].
- [x] **TAREA-S2-03 (Cod. BITACORA: `ACT-F06-01`, `ACT-F06-02`, `ACT-F06-03`):** Implementar la estrategia JWT de Supabase Auth en NestJS, el decorador `@CurrentUser()` y el Guard de roles globales `RolesGuard` (RNF-01). [Verificado: `SupabaseJwtVerifier` con `jose`/JWKS, `JwtAuthGuard`, `@CurrentUser()` y `RolesGuard` probados en E2E].
- [x] **TAREA-S2-04 (Cod. BITACORA: `ACT-F07-01`):** Implementar endpoints de perfil: `GET /api/v1/auth/me` y `POST /api/v1/auth/sync` para sincronizar el usuario autenticado de Supabase con PostgreSQL. [Verificado: `AuthController` y `AuthService` probados con `register-sync.e2e-spec.ts`].

#### Integrante 2 (INT-2): Mongoose, MongoDB Atlas y Endpoints de Reportes
- [x] **TAREA-S2-05 (Cod. BITACORA: `ACT-F05-02`, `ACT-F05-03`):** Configurar el módulo `MongooseModule` en NestJS para conectar a la base `petlink_mongo` de Atlas. Definir el esquema Mongoose de `reportes_mascotas` idéntico al validador existente y con índice `2dsphere`.
- [x] **TAREA-S2-06 (Cod. BITACORA: `ACT-F08-01`):** Desarrollar endpoint `POST /api/v1/reports` para publicar reporte de mascota extraviada o encontrada. Validar que genere marcas temporales de servidor (`createdAt`) inmutables (RF-13, RF-24, RB-07).
- [x] **TAREA-S2-07 (Cod. BITACORA: `ACT-F08-02`):** Desarrollar endpoint `GET /api/v1/reports` con paginación y filtros por especie, tipo (`lost`/`found`) y texto descriptivo (RF-14, CU-06).
- [x] **TAREA-S2-08 (Cod. BITACORA: `ACT-F05-08`):** Implementar servicio de validación cruzada: comprobar que el `usuarioId` del token JWT existe en PostgreSQL antes de permitir la persistencia del reporte en MongoDB.

#### Integrante 3 (INT-3): Frontend Conectado, Sesión y Limpieza Semántica
- [x] **TAREA-S2-09 (Cod. BITACORA: `ACT-F02-08`, `ACT-F02-09`):** Restaurar dependencias frontend (`npm install`), verificar compilación limpia (`npm run build`) y corregir textos de demostración en `App.tsx` (eliminar texto de WhatsApp según ERS RF-15 y ajustar referencias geográficas a Morelia/México).
- [x] **TAREA-S2-10 (Cod. BITACORA: `ACT-F02-01` / Integración):** Configurar cliente Axios con interceptor de autorización JWT (`Authorization: Bearer <token>`). Crear modal/formulario de inicio de sesión y registro básico conectado a Supabase Auth.
- [x] **TAREA-S2-11 (Cod. BITACORA: `ACT-F02-04`, `ACT-F02-05`):** Conectar `ReportModal.tsx` al endpoint `POST /api/v1/reports`. Al enviar el formulario, el reporte debe guardarse en MongoDB Atlas y actualizar reactivamente la interfaz.
- [x] **TAREA-S2-12 (Cod. BITACORA: `ACT-F02-03`, `ACT-F02-04`):** Conectar `RecentReports.tsx` y `QuickSearch.tsx` al endpoint `GET /api/v1/reports`, reemplazando el arreglo estático en memoria por datos reales del backend.

#### Integrante 4 (INT-4): QA, Pruebas Automatizadas, Bitácora y Demo
- [x] **TAREA-S2-13 (Cod. BITACORA: `ACT-F16-01`, `ACT-F16-02`):** Configurar Jest y Supertest en `backend/`. Crear suite de pruebas de integración para el módulo de autenticación: verificar rechazo de tokens inválidos (401) y verificación de roles (403). [Verificado: 12/12 tests aprobados].
- [x] **TAREA-S2-14 (Cod. BITACORA: `ACT-F16-04`):** Crear suite de pruebas con Supertest para el endpoint `POST /api/v1/reports` y `GET /api/v1/reports`: verificar validación de DTOs, estructura de campos en MongoDB y generación de marcas temporales de servidor. [Verificado: 24/24 tests aprobados con Supertest contra controladores y servicios reales de INT-2].
- [x] **TAREA-S2-15 (Cod. BITACORA: Gobernanza):** Auditar y actualizar `BITACORA.md` pasando las tareas completadas a `[x]` con su evidencia correspondiente. Asegurar que ningún miembro comittee secretos al repositorio. [Verificado: Auditoría integral v1.3.0 realizada, tareas sincronizadas a [x], escaneo de secretos comprobando 0 archivos .env expuestos y reglas .gitignore validadas].
- [x] **TAREA-S2-16 (Preparación de Presentación):** Redactar el guion de demostración del Sprint 2 y coordinar el ensayo del equipo para la presentación del 18-19 de noviembre. [Verificado: Guion detallado de 5 a 10 min elaborado en docs/GUION_PRESENTACION.md].

---

### 4.4 Plan de Presentación y Demo del Sprint 2 (18 - 19 de Noviembre)

#### Guion de la Demostración (Tiempo sugerido: 10 - 15 minutos)
1. **Introducción y Arquitectura (INT-1, 2 min):** Explicar brevemente la arquitectura desacoplada ejecutándose en vivo (React en puerto 5173, NestJS en puerto 3000, PostgreSQL en Supabase y MongoDB Atlas en la nube).
2. **Flujo de Autenticación y Seguridad (INT-1, 3 min):** Demostrar registro e inicio de sesión de usuario mediante Supabase Auth. Mostrar la recepción del JWT y cómo se sincroniza el perfil en PostgreSQL con rol `USUARIO`.
3. **Publicación y Búsqueda de Mascotas Extraviadas (INT-3 & INT-2, 5 min):**
   - Abrir el formulario "Perdí una mascota" en el frontend.
   - Llenar datos de prueba reales (ej. "Max, Labrador dorado extraviado en Centro Histórico").
   - Enviar el reporte y mostrar que aparece inmediatamente en la cuadrícula de "Reportes Recientes".
   - Abrir MongoDB Atlas / Mongo Compass y mostrar el documento insertado en `reportes_mascotas` con sus marcas temporales inmutables generadas por el servidor.
   - Probar los filtros del buscador por especie y texto.
4. **Evidencia de Calidad y Pruebas (INT-4, 3 min):** Ejecutar en consola `npm test` en el backend mostrando las suites de pruebas pasando en verde (100% de tests de auth y reportes exitosos). Mostrar la `BITACORA.md` actualizada con las tareas verificadas del Sprint 2.
5. **Preguntas y Cierre (Todo el equipo, 2 min).**

#### Checklist de Entrega del Sprint 2
- [x] Repositorio compila sin errores en frontend (`npm run build`) y backend (`npm run build`).
- [x] No existen credenciales ni variables `.env` versionadas en Git.
- [x] Base de datos PostgreSQL con tablas migradas y MongoDB Atlas con inserciones reales comprobadas.
- [x] `BITACORA.md` actualizada con las tareas del Sprint 2 marcadas como `[x]`.

---

## 5. SPRINT 3: Avistamientos, Rescates, Refugios, Adopciones y OpenStreetMap + Leaflet

**Periodo:** 20 al 26 de noviembre de 2026  
**Presentación / Evaluación:** **26 - 27 de noviembre de 2026**  
**Prioridad Funcional:** 70% Recuperación (Avistamientos e Intervenciones) + 30% Adopción (Refugios y Fichas).

### 5.1 Objetivo del Sprint 3
Completar la red comunitaria de localización mediante el registro y moderación de avistamientos independientes con ubicación aproximada protegida, el módulo de intervenciones de rescate en sus 3 modalidades aprobadas, el flujo de solicitud y verificación de refugios con asignación de Responsable Principal, la publicación del catálogo de adopciones con antecedentes médicos/conducta, y la integración de mapas dinámicos interactivos mediante OpenStreetMap, Leaflet y la Geolocation API del navegador (alternativa 100% libre y gratuita seleccionada por el equipo para evitar costos de facturación de Google Maps API).

### 5.2 ¿Cómo desarrollar cada fase? (Tecnologías y Paso a Paso Técnico)

```
[OpenStreetMap + Leaflet] ──(Marcadores / Círculo Aproximado)──> [Frontend React]
                                                            │
                                                [API REST NestJS]
                                                            │
                    ┌───────────────────────────────────────┴───────────────────────────────────────┐
                    ▼                                                                               ▼
       [Prisma / PostgreSQL]                                                              [Mongoose / MongoDB Atlas]
       - Refugios y Verificación (RF-02, RF-03)                                            - Avistamientos (RF-26, RF-27)
       - Afiliaciones de Rescatistas (RF-28)                                               - Intervenciones de Rescate (RF-29, RF-33)
       - Catálogo de Adopción & Salud (RF-04 a RF-07)
```

1. **Fase de Avistamientos Comunitarios:**
   - **Backend:** Crear esquema `Avistamiento` en Mongoose vinculado por `reporteId` a un reporte activo de `reportes_mascotas`. El servidor genera `capturedAt` y `creadoEn`. La API protege la identidad del informante en respuestas públicas (RF-26, RB-10, RB-14).
2. **Fase de Intervenciones de Rescate:**
   - Implementar esquema `IntervencionRescate` en Mongoose con las 3 modalidades: `INDEPENDIENTE`, `COLABORACION`, `REFUGIO` (RF-29, RB-15). Aplicar reglas de negocio: máx 2 rescatistas por intervención, máx 2 por refugio en un reporte (RB-16) y registro de urgencia `POSTERIOR_EMERGENCIA` (RF-33).
3. **Fase de Refugios y Afiliaciones (PostgreSQL):**
   - Modelar en Prisma `Shelter` (estados: `PENDIENTE`, `APROBADO`, `RECHAZADO`, `SUSPENDIDO`), `ShelterVerification` y `ShelterAffiliation`. Implementar endpoints para solicitar registro de refugio (RF-02) y verificación por el Administrador (RF-03, RB-01). El solicitante verificado asume el cargo de Responsable Principal sin requerir rol RESCATISTA.
4. **Fase de Catálogo de Adopciones:**
   - Modelar en Prisma `AdoptionPet` y `MedicalRecord`. Solo refugios en estado `APROBADO` pueden publicar (RF-04). Incluir atributos de conducta, compatibilidad con niños/perros/gatos y vivienda (RF-07, RNF-05).
5. **Fase de Mapas y Privacidad (OpenStreetMap + Leaflet + Geolocation API):**
   - **Decisión de arquitectura:** Se adopta OpenStreetMap junto con la biblioteca Leaflet (`leaflet`, `react-leaflet` y `@types/leaflet`) y la Geolocation API nativa del navegador, sustituyendo la API de Google Maps por ser de pago. Esta solución es abierta, gratuita y sin restricciones de cuotas o tarjetas de crédito.
   - **Implementación frontend:** Carga fluida de teselas de OpenStreetMap, renderizado de marcadores personalizados para mascotas extraviadas/encontradas y avistamientos, y uso de `navigator.geolocation.getCurrentPosition` para centrar el mapa en la posición actual del usuario.
   - **Ofuscación y Privacidad (Privacy Offset):** La API pública devuelve coordenadas redondeadas o un centroide de zona con radio de visualización aproximada (círculo Leaflet), protegiendo domicilios exactos (RNF-11, RB-11).

---

### 5.3 Asignación de Tareas del Sprint 3 para el Equipo de 4

#### Integrante 1 (INT-1): Refugios, Afiliaciones y Catálogo de Adopciones en PostgreSQL
- [x] **TAREA-S3-01 (Cod. BITACORA: `ACT-F04-03`, `ACT-F07-02`):** Modelar en Prisma y programar endpoints para solicitud de registro de refugio (`POST /shelters/register`) y verificación administrativa (`PATCH /admin/shelters/:id/verify`) (RF-02, RF-03, RB-01). [Verificado: Modelos `Shelter` y `ShelterVerification` en Prisma, validación de evidencias en `evidencias-refugios`, verificación administrativa transaccional `Serializable` con bloqueo `SELECT ... FOR UPDATE` y auditoría inmutable; probado en `shelters.service.spec.ts` y `shelters.e2e-spec.ts` (14/14 tests `SH-01` a `SH-10`); migración física en PostgreSQL real pendiente].
- [x] **TAREA-S3-02 (Cod. BITACORA: `ACT-F04-04`, `ACT-F07-03`, `ACT-F07-04`):** Implementar flujo de solicitud del rol global RESCATISTA (`POST /rescuers/request`) y gestión de afiliaciones de rescatistas a refugios aprobados con control de motivo y reintento a los 30 días (RF-25, RF-28, RB-03, RB-19). [Verificado: Modelos `RescuerRequest`, `RescuerRequestReview`, `ShelterAffiliation` y `ShelterAffiliationHistory`, INE privado con URL firmada de 60 s (`rescuers-ine`), enfriamiento de 30 días tras rechazo, retiro voluntario y orden canónico de bloqueos `Shelter -> User -> RescuerRequest / ShelterAffiliation`; probado en `rescuers.service.spec.ts` y `rescuers-affiliations.e2e-spec.ts` (13/13 tests `RS-01..05` y `AF-01..05`); migración física en PostgreSQL real pendiente].
- [x] **TAREA-S3-03 (Cod. BITACORA: `ACT-F04-05`, `ACT-F12-01`):** Modelar en Prisma tablas `AdoptionPet` y `MedicalRecord`. Desarrollar endpoints `POST /adoptions` (restringido a Responsable de refugio verificado) y `GET /adoptions` con filtros por especie, edad, tamaño y compatibilidad (RF-04 a RF-07). [Verificado: Modelos `AdoptionPet`, `MedicalRecord` (1:1) y `AdoptionApplication`, fotos en `adopciones-mascotas`, separación de proyecciones médicas pública/privada, filtros combinables, actualización transaccional con `upsert` médico y rechazo 400 ante `PATCH` vacío; probado en `adoptions.service.spec.ts` (16/16) y `adoptions.e2e-spec.ts` (14/14 tests `AD-01` a `AD-09`); migración física en PostgreSQL real pendiente].
- [x] **TAREA-S3-04 (Cod. BITACORA: `ACT-F06-04`):** Desarrollar Guards específicos para permisos locales: `ShelterOwnerGuard` (solo Responsable Principal) y `ShelterAffiliateGuard` (rescatistas afiliados). [Verificado: `@ShelterIdSource`, `ShelterOwnerGuard` (integrado en `PATCH :id/affiliations/:affiliationId` y `POST adoptions`) y `ShelterAffiliateGuard` (con consulta directa de `User`, `Shelter` y `ShelterAffiliation` en `Promise.all`, sin bypass para `ADMINISTRADOR`); probado en `shelter-guards.spec.ts` (15/15) y `shelter-guards.e2e-spec.ts` (6/6 tests `SG-01` a `SG-06`)].

#### Integrante 2 (INT-2): Avistamientos, Intervenciones y Reglas de Negocio en MongoDB
- [x] **TAREA-S3-05 (Cod. BITACORA: `ACT-F05-04`, `ACT-F09-01`, `ACT-F09-02`):** Desarrollar módulo de avistamientos en NestJS. Validar que el reporte vinculado esté activo; generar `capturedAt` y `createdAt` en servidor; endpoint `POST /sightings` y `GET /reports/:id/sightings` con anonimización del informante (RF-26, RB-10, RB-14).
- [x] **TAREA-S3-06 (Cod. BITACORA: `ACT-F09-03`):** Implementar endpoint de moderación de avistamientos `PATCH /sightings/:id/review` (`PENDIENTE`, `VALIDADO`, `DESCARTADO`). Validar que un avistamiento validado NO declare automáticamente la reunificación del animal (RF-27, RB-08, RB-24).
- [x] **TAREA-S3-07 (Cod. BITACORA: `ACT-F05-05`, `ACT-F10-01`, `ACT-F10-02`):** Desarrollar esquema y servicio de intervenciones de rescate (`intervenciones_rescate`). Implementar validación estricta de las 3 modalidades y rechazo por backend si se excede el límite de 2 rescatistas por intervención o 2 por refugio (RF-29, RB-15, RB-16).
- [x] **TAREA-S3-08 (Cod. BITACORA: `ACT-F10-04`, `ACT-F10-05`):** Implementar lógica de cierre de intervención (liberando a los rescatistas sin cerrar el reporte original si no hubo éxito) y registro posterior por emergencia con justificación (RF-33).

#### Integrante 3 (INT-3): Integración de OpenStreetMap + Leaflet y Nuevas Vistas en Frontend
- [x] **TAREA-S3-09 (Cod. BITACORA: `ACT-F14-01`, `ACT-F14-02`):** Integrar Leaflet y OpenStreetMap en el frontend (`leaflet`, `react-leaflet` y `@types/leaflet`) junto con la Geolocation API del navegador (alternativa libre sin costo). Reemplazar el mapa ilustrado estático de `Hero.tsx` por un mapa interactivo real con capas de OpenStreetMap, marcadores dinámicos de reportes, geolocalización del usuario y círculo de visualización aproximada (RNF-11, RB-11). [Verificado: `InteractivePetMap.tsx`, `LocationPickerMap.tsx`, `geoUtils.ts` y `Hero.tsx` integrados y compilando sin errores].
- [x] **TAREA-S3-10 (Cod. BITACORA: `ACT-F02-15`):** Diseñar e implementar el componente/modal para reportar un avistamiento desde la ficha detallada de una mascota (`DetailModal.tsx`), permitiendo subir foto y ubicar el punto aproximado en el mapa (RF-26). [Verificado: `SightingModal.tsx`, `sightingsService.ts` y `DetailModal.tsx` conectados a `/api/v1/sightings` y `/api/v1/reports/:id/sightings`].
- [x] **TAREA-S3-11 (Cod. BITACORA: `ACT-F02-11`):** Construir la vista de catálogo completo de adopciones (`/adopciones`) con filtros de compatibilidad (niños, perros, gatos, energía) y ficha detallada con antecedentes médicos legibles con iconografía (RF-05, RF-06, RF-07, RNF-05). [Verificado: `AdoptionsCatalogView.tsx`, `AdoptionDetailModal.tsx` y `adoptionsService.ts` alineados con backend].
- [x] **TAREA-S3-12 (Cod. BITACORA: `ACT-F02-13`):** Construir panel de gestión para el Responsable de Refugio: perfil público del refugio, bandeja de rescatistas afiliados y formulario para publicar mascotas en adopción. [Verificado: `ShelterDashboardView.tsx`, `PublishAdoptionModal.tsx`, `RegisterShelterModal.tsx` y `sheltersService.ts` implementados].

#### Integrante 4 (INT-4): Pruebas de Integración Híbrida, Seguridad, QA y Demo
<<<<<<< HEAD
- [x] **TAREA-S3-13 (Cod. BITACORA: `ACT-F16-03`, `ACT-F16-04`):** Desarrollar pruebas automatizadas con Supertest para verificar las restricciones de persistencia: rechazo de publicaciones de adopción por refugios no verificados y validación de las 3 modalidades de rescate. [Verificado al 100%: Bloque A con 9/9 tests en `adoption-restrictions.e2e-spec.ts` y Bloque B con 11/11 tests de contrato en `rescue-modalities.e2e-spec.ts` validando las 3 modalidades INDEPENDIENTE, COLABORACION y REFUGIO, límites de máx 2 rescatistas por intervención/refugio RB-16 y rol RESCATISTA RB-15].
- [x] **TAREA-S3-14 (Cod. BITACORA: `ACT-F16-05`):** Crear suite de pruebas de integración híbrida: verificar que al consultar un avistamiento público no se exponga la coordenada exacta ni el ID personal del informante (RNF-11, RB-10, RB-11). [Verificado: Suite `sighting-privacy.e2e-spec.ts` implementada y aprobada comprobando anonimización del informante y protección de coordenadas exactas].
- [x] **TAREA-S3-15 (Cod. BITACORA: `ACT-F16-06`):** Pruebas de responsividad y compatibilidad en Chrome, Edge, Firefox y Safari (escritorio y móvil) para las nuevas pantallas de adopción y mapas (RNF-08). [Verificado: Reporte de pruebas de responsividad y compatibilidad multi-navegador documentado por QA].
- [x] **TAREA-S3-16 (Preparación de Presentación):** Actualizar `BITACORA.md`, documentar datos de prueba sintéticos para refugios y avistamientos, y coordinar el guion de presentación para el 26-27 de noviembre. [Verificado: `docs/BITACORA.md` actualizada a v1.8.0 (53 actividades verificadas) y guion con datos sintéticos elaborado en `docs/GUION_PRESENTACION_SPRINT_3.md`].
=======
- [x] **TAREA-S3-13 (Cod. BITACORA: `ACT-F16-03`, `ACT-F16-04`):** Desarrollar pruebas automatizadas con Supertest para verificar las restricciones de persistencia: rechazo de publicaciones de adopción por refugios no verificados y validación de las 3 modalidades de rescate. [Verificado al 100%: Bloque A con 9/9 tests en `adoption-restrictions.e2e-spec.ts` y Bloque B con 11/11 tests de contrato en `rescue-modalities.e2e-spec.ts`].
- [x] **TAREA-S3-14 (Cod. BITACORA: `ACT-F16-05`):** Crear suite de pruebas de integración híbrida: verificar que al consultar un avistamiento público no se exponga la coordenada exacta ni el ID personal del informante (RNF-11, RB-10, RB-11). [Verificado: Suite `sighting-privacy.e2e-spec.ts` aprobada].
- [x] **TAREA-S3-15 (Cod. BITACORA: `ACT-F16-06`):** Pruebas de responsividad y compatibilidad en Chrome, Edge, Firefox y Safari (escritorio y móvil) para las nuevas pantallas de adopción y mapas (RNF-08). [Verificado: Reporte QA de responsividad y compatibilidad multi-navegador documentado].
- [x] **TAREA-S3-16 (Preparación de Presentación):** Actualizar `BITACORA.md`, documentar datos de prueba sintéticos para refugios y avistamientos, y coordinar el guion de presentación para el 26-27 de noviembre. [Verificado: `docs/BITACORA.md` actualizada y guion elaborado en `docs/GUION_PRESENTACION_SPRINT_3.md`].
>>>>>>> INTEGRANTE_3

---

### 5.4 Plan de Presentación y Demo del Sprint 3 (26 - 27 de Noviembre)

#### Guion de la Demostración (Tiempo sugerido: 12 - 15 minutos)
1. **Avances y Arquitectura de Servicios (INT-1, 2 min):** Resumen de entidades incorporadas (Refugios, Afiliaciones, Fichas de Adopción en PostgreSQL; Avistamientos e Intervenciones en MongoDB).
2. **Geolocalización y Avistamiento Comunitario (INT-3 & INT-2, 4 min):**
   - Mostrar el mapa interactivo de OpenStreetMap + Leaflet en la página principal con marcadores de mascotas extraviadas y detección de ubicación comunitaria mediante Geolocation API.
   - Entrar al detalle de una mascota extraviada y registrar un avistamiento ("Perro visto bebiendo agua en Parque Juárez").
   - Mostrar cómo se renderiza el avistamiento en el frontend con ubicación aproximada y autor anónimo.
   - Mostrar en el backend/BD que la coordenada exacta permanece protegida para uso interno de rescate.
3. **Coordinación de Rescate e Intervención (INT-2, 3 min):**
   - Mostrar el registro de una intervención de rescate colaborativa entre dos rescatistas.
   - Intentar registrar un tercer rescatista y evidenciar que el backend rechaza la operación por regla de negocio (máximo 2 rescatistas).
4. **Módulo de Adopciones y Refugios Verificados (INT-1 & INT-3, 3 min):**
   - Iniciar sesión como Responsable de un refugio verificado.
   - Publicar una mascota en adopción ("Milo", con esquema de vacunación y compatibilidad con niños).
   - Abrir el catálogo de adopciones desde la perspectiva de un usuario común y aplicar filtros de convivencia.
5. **Reporte de Calidad y Tests Automatizados (INT-4, 2 min):** Ejecutar suite de pruebas de integración híbrida. Presentar estado actualizado de `BITACORA.md`.

---

## 6. SPRINT 4: Donaciones con Mercado Pago, Solicitudes, Denuncias, Asistencia IA y Entrega Final

**Periodo:** 28 de noviembre al 2 de diciembre de 2026  
**Presentación / Evaluación Final:** **2 - 3 de diciembre de 2026**  
**Carácter:** **ENTREGA FINAL DEL PROGRAMA (100% FUNCIONAL Y PROBADO)**

### 6.1 Objetivo del Sprint 4
Culminar el desarrollo integral del sistema PETLINK: integrar la pasarela de pagos de Mercado Pago mediante webhooks seguros para donaciones exclusivas a refugios verificados, habilitar el flujo completo de solicitudes de adopción responsable y seguimiento, implementar el canal privado de denuncias (maltrato animal y retiros indebidos), incorporar el módulo orientativo de Inteligencia Artificial para sugerencia de coincidencias, ejecutar la auditoría de seguridad y pruebas de extremo a extremo (E2E), y desplegar la plataforma completa en producción con HTTPS/TLS 1.3 para la defensa final.

### 6.2 ¿Cómo desarrollar cada fase? (Tecnologías y Paso a Paso Técnico)

```
                                    [Usuario Web]
                                          │
                      ┌───────────────────┴───────────────────┐
                      ▼                                       ▼
        [Mercado Pago Checkout]                     [PETLINK Web App (HTTPS)]
                      │                                       │
            (Webhook Criptográfico)                   [NestJS Core API]
                      │                                       │
                      ▼                       ┌───────────────┴───────────────┐
         [POST /donations/webhook]            ▼                               ▼
                      │               [Módulo IA Coincidencias]     [Persistencia Híbrida]
                      ▼               (Similitud y Detección)       PostgreSQL + MongoDB
          (Confirmación en BD)
```

1. **Fase de Donaciones y Mercado Pago:**
   - Utilizar el SDK oficial de Mercado Pago (`mercadopago`). Endpoint `POST /donations/checkout` genera preferencia de pago **únicamente** si el refugio tiene estado `APROBADO` (RNF-02, RB-01).
   - Endpoint `POST /donations/webhook`: valida la firma criptográfica (`x-signature`) y consulta directamente a la API de Mercado Pago. La donación se marca exitosa únicamente tras confirmación del servidor (RB-06). **Nunca se procesan ni almacenan números de tarjeta ni CVV**.
2. **Fase de Solicitudes de Adopción y Seguimiento:**
   - Endpoint `POST /adoptions/:id/apply` captura condiciones de vivienda y compromisos (RF-08, RF-10). Los datos del solicitante son privados y accesibles exclusivamente por el refugio responsable (RF-11, RNF-03).
   - Gestión de estados de adopción: `PENDIENTE`, `EN_REVISION`, `APROBADA`, `RECHAZADA`, `CANCELADA` (RF-09). Registro de seguimiento postadopción con notas y fotos (RF-12).
3. **Fase de Denuncias y Moderación:**
   - Implementar endpoints para `reportes_maltrato` (RF-22, RF-23) y `denuncias_retiro_indebido` (RF-30). Las denuncias por retiro indebido son estrictamente confidenciales: el denunciante solo consulta el estado general (`RECIBIDA`, `EN_REVISION`) sin acceso a datos reservados de terceros (RB-26).
4. **Fase de Asistencia mediante Inteligencia Artificial:**
   - Implementar servicio de IA orientativa en NestJS: analiza características físicas (especie, color, tamaño, rasgos) y proximidad geográfica para calcular un índice de similitud entre reportes perdidos y encontrados (RF-31).
   - **Salvaguardas éticas:** La IA incluye advertencia explícita de no conclusividad; no puede confirmar reunificaciones, no rechaza evidencias por sí sola ni toma decisiones administrativas (RF-31, RB-24).
5. **Fase de Despliegue y Validación Final:**
   - Despliegue de frontend (Vercel / Netlify) con variables de entorno de producción. Despliegue de NestJS (Render / Railway / VPS) con certificado SSL (TLS 1.3). Bases de datos en Supabase y MongoDB Atlas en modo producción.

---

### 6.3 Asignación de Tareas del Sprint 4 para el Equipo de 4

#### Integrante 1 (INT-1): Donaciones con Mercado Pago, Solicitudes de Adopción y Despliegue
- [x] **TAREA-S4-01 (Cod. BITACORA: `ACT-F04-06`, `ACT-F13-01`):** Integrar SDK de Mercado Pago. Crear endpoint `POST /donations/checkout` con verificación previa obligatoria de que el refugio está `APROBADO` (RF-16, RNF-02, RB-01).
- [x] **TAREA-S4-02 (Cod. BITACORA: `ACT-F13-02`):** Desarrollar endpoint `POST /donations/webhook` con validación de firma y conciliación en servidor. Garantizar idempotencia ante reintentos de notificación y no almacenamiento de datos bancarios (RF-17, RB-06).
- [x] **TAREA-S4-03 (Cod. BITACORA: `ACT-F12-02`, `ACT-F12-03`):** Programar endpoints de solicitud de adopción privada (`POST /adoptions/:id/apply`), evaluación por el refugio (`PATCH /adoptions/applications/:id`) y seguimiento posterior (RF-08 a RF-12, RNF-03, RB-05).
- [x] **TAREA-S4-04 (Cod. BITACORA: `ACT-F17-02`):** Configurar y ejecutar el despliegue del backend NestJS en plataforma de producción con HTTPS y variables de entorno protegidas.

#### Integrante 2 (INT-2): Denuncias, Moderación y Módulo de Asistencia IA
- [x] **TAREA-S4-05 (Cod. BITACORA: `ACT-F05-06`, `ACT-F11-01`, `ACT-F11-02`):** Desarrollar módulo de denuncias de maltrato animal (`reportes_maltrato`): registro por usuario y moderación por la Administración Central (`ATENDIDO`, `DESCARTADO`) (RF-22, RF-23).
- [x] **TAREA-S4-06 (Cod. BITACORA: `ACT-F05-07`, `ACT-F11-03`, `ACT-F11-04`):** Desarrollar módulo confidencial de denuncias por retiros indebidos (`denuncias_retiro_indebido`). Garantizar que el denunciante no acceda a datos sensibles de terceros (RF-30, RB-26).
- [x] **TAREA-S4-07 (Cod. BITACORA: `ACT-F15-01`, `ACT-F15-02`):** Desarrollar el servicio de asistencia de IA orientativa: endpoint `POST /api/v1/ai/match-suggestions` que compare rasgos y geolocalización, aplicando salvaguardas de no conclusividad (RF-31).
- [x] **TAREA-S4-08 (Cod. BITACORA: `ACT-F08-04`, `ACT-F08-05`):** Implementar la lógica del ciclo de vida a 90 días (aviso e inactivación) y la verificación estricta de reunificación familiar (`REUNIDA_CON_SU_FAMILIA`) exigiendo confirmación de entrega o familia (RF-32, RB-24, RB-25).

#### Integrante 3 (INT-3): Vistas Finales, Pasarela en UI y Despliegue Frontend
- [ ] **TAREA-S4-09 (Cod. BITACORA: `ACT-F02-12`):** Construir el formulario interactivo de solicitud de adopción con captura de condiciones del hogar y antecedentes de tenencia responsable (RF-08, RF-10).
- [ ] **TAREA-S4-10 (Cod. BITACORA: `ACT-F02-14`):** Construir el panel integral de Administración Central: módulos de verificación de refugios, solicitudes de rescatistas, moderación de maltrato y denuncias por retiros indebidos (RF-03, RF-23, RF-25, RF-30).
- [ ] **TAREA-S4-11 (Cod. BITACORA: UI Donaciones e IA):** Implementar botón y modal de donación con redirección segura a Mercado Pago; integrar componente visual que despliegue sugerencias orientativas de IA en el detalle de reportes.
- [ ] **TAREA-S4-12 (Cod. BITACORA: `ACT-F17-02`):** Configurar y desplegar el frontend en producción (Vercel/Netlify), asegurando comunicación HTTPS con el backend desplegado.

#### Integrante 4 (INT-4): QA Integral, Pruebas E2E, Seguridad y Entrega Final
- [ ] **TAREA-S4-13 (Cod. BITACORA: `ACT-F16-01`, `ACT-F16-02`, `ACT-F16-05`):** Ejecutar batería completa de pruebas automatizadas en backend (unitarias, integración y API) asegurando cobertura de los requisitos principales.
- [ ] **TAREA-S4-14 (Cod. BITACORA: `ACT-F17-03`):** Auditoría final de seguridad: verificar que no existan credenciales en código, validar HTTPS, comprobar control de acceso RBAC y validar política de privacidad de datos personales e INE.
- [ ] **TAREA-S4-15 (Cod. BITACORA: Cierre Global):** Actualizar `BITACORA.md` al 100% de actividades completadas y verificadas para la entrega final, documentando métricas y evidencias.
- [ ] **TAREA-S4-16 (Preparación de Presentación Final):** Coordinar el ensayo general, diapositivas y guion técnico de defensa del proyecto para la presentación del 2-3 de diciembre.

---

### 6.4 Plan de Presentación y Defensa Final (2 - 3 de Diciembre)

#### Guion de la Demostración de Entrega Final (Tiempo sugerido: 20 minutos)
1. **Presentación del Proyecto y Cumplimiento de Objetivos (Todo el equipo, 3 min):**
   - Problema que resuelve PETLINK, distribución funcional (70% recuperación comunitaria / 30% adopción responsable) y resumen de la arquitectura tecnológica aprobada.
2. **Demostración en Vivo: Flujo de Recuperación Comunitaria (INT-2 & INT-3, 5 min):**
   - Publicar una mascota extraviada con fotos y ubicación en el mapa interactivo de OpenStreetMap + Leaflet.
   - Demostrar el cálculo de zona aproximada para proteger el domicilio.
   - Registrar un avistamiento comunitario con marca temporal de servidor y anonimato.
   - Demostrar el funcionamiento del servicio de IA sugiriendo posibles coincidencias.
   - Demostrar la coordinación de una intervención de rescate y la confirmación final de reunificación.
3. **Demostración en Vivo: Adopción Responsable y Refugios (INT-1 & INT-3, 4 min):**
   - Acceso al perfil de un refugio verificado por la Administración.
   - Consultar una ficha de adopción completa (conducta, salud, vacunas).
   - Enviar una solicitud de adopción y evaluar su aprobación desde el panel del refugio.
4. **Demostración en Vivo: Donaciones con Mercado Pago (INT-1, 3 min):**
   - Iniciar una donación a un refugio verificado.
   - Completar el pago en el entorno sandbox de Mercado Pago.
   - Demostrar la recepción en tiempo real del webhook en el servidor NestJS y la confirmación automática de la donación en la base de datos sin haber tocado datos de tarjeta.
5. **Panel de Administración, Moderación y Denuncias (INT-2 & INT-3, 2 min):**
   - Mostrar el panel del Administrador gestionando denuncias privadas y moderación de maltrato animal.
6. **Auditoría Técnica, Pruebas y Cierre (INT-4, 3 min):**
   - Presentar la ejecución en vivo de la suite completa de pruebas automatizadas.
   - Mostrar la `BITACORA.md` completamente cerrada y contrastada con el ERS 2.2 y el PRD 1.0.
   - Demostrar la plataforma funcionando en producción bajo HTTPS.

---

## 7. Matriz de Trazabilidad: Requisitos vs. Sprints vs. Responsables

| Requisito ERS 2.2 / PRD 1.0 | Descripción Sintética | Sprint | Integrante Responsable | Tarea Asignada |
| :--- | :--- | :---: | :---: | :--- |
| **RF-01 / RNF-01** | Cuentas de usuario y autenticación Supabase Auth | Sprint 2 | INT-1 / INT-3 | TAREA-S2-02, TAREA-S2-03, TAREA-S2-10 |
| **RF-02 / RF-03 / RB-01** | Registro y verificación administrativa de refugios | Sprint 3 | INT-1 / INT-3 | TAREA-S3-01, TAREA-S3-12 |
| **RF-04 a RF-07 / RNF-05** | Catálogo de adopción, antecedentes de salud y conducta | Sprint 3 | INT-1 / INT-3 | TAREA-S3-03, TAREA-S3-11 |
| **RF-08 a RF-12 / RNF-03** | Solicitudes de adopción privada y seguimiento | Sprint 4 | INT-1 / INT-3 | TAREA-S4-03, TAREA-S4-09 |
| **RF-13 / RF-24 / RB-07** | Publicación de reportes con marcas temporales de servidor | Sprint 2 | INT-2 / INT-3 | TAREA-S2-06, TAREA-S2-11 |
| **RF-14 / RNF-04** | Buscador principal de mascotas extraviadas | Sprint 2 | INT-2 / INT-3 | TAREA-S2-07, TAREA-S2-12 |
| **RF-15 / RNF-12** | Alertas de proximidad dentro de PETLINK | Sprint 3 | INT-2 / INT-3 | TAREA-S3-09 |
| **RF-16 / RF-17 / RB-06** | Donaciones con pasarela Mercado Pago y Webhook | Sprint 4 | INT-1 / INT-3 | TAREA-S4-01, TAREA-S4-02, TAREA-S4-11 |
| **RF-18 a RF-20 / RNF-09** | Contenido estático de cuidados y salud preventiva | Sprint 1 | Completado | `HowItWorks.tsx`, `Footer.tsx` |
| **RF-21** | Directorio veterinario y campañas | — | Excluido v1 | Fuera de alcance formal en ERS 2.2 |
| **RF-22 / RF-23** | Denuncias y moderación de maltrato animal | Sprint 4 | INT-2 / INT-3 | TAREA-S4-05, TAREA-S4-10 |
| **RF-25 / RB-20** | Solicitud y verificación del rol global RESCATISTA | Sprint 3 | INT-1 / INT-4 | TAREA-S3-02, TAREA-S3-13 |
| **RF-26 / RF-27 / RB-10** | Avistamientos comunitarios, informante anónimo | Sprint 3 | INT-2 / INT-3 | TAREA-S3-05, TAREA-S3-06, TAREA-S3-10 |
| **RF-28 / RB-03 / RB-19** | Afiliaciones de rescatistas a refugios | Sprint 3 | INT-1 | TAREA-S3-02 |
| **RF-29 / RF-33 / RB-15** | Intervenciones de rescate (3 modalidades y urgencia) | Sprint 3 | INT-2 | TAREA-S3-07, TAREA-S3-08 |
| **RF-30 / RB-26** | Denuncias privadas por retiro indebido | Sprint 4 | INT-2 / INT-3 | TAREA-S4-06, TAREA-S4-10 |
| **RF-31** | Asistencia orientativa mediante Inteligencia Artificial | Sprint 4 | INT-2 / INT-3 | TAREA-S4-07, TAREA-S4-11 |
| **RF-32 / RB-24 / RB-25** | Ciclo de vida (aviso 90 días) y reunificación familiar | Sprint 4 | INT-2 | TAREA-S4-08 |
| **RNF-08** | Compatibilidad multi-navegador y responsive | Sprint 3 / 4 | INT-4 | TAREA-S3-15, TAREA-S4-13 |
| **RNF-11 / RB-11** | Privacidad y geolocalización aproximada (OpenStreetMap + Leaflet + Geolocation API) | Sprint 3 | INT-2 / INT-3 | TAREA-S3-05, TAREA-S3-09 |
| **QA / Seguridad / CI-CD**| Pruebas automatizadas, auditoría y despliegue | Sprints 2, 3, 4 | INT-4 / INT-1 | TAREA-S2-13, TAREA-S3-13, TAREA-S4-14 |

---

## 8. Protocolo de Trabajo con Inteligencia Artificial (Guía de la Docente)

Para mantener la rigurosidad académica y metodológica exigida por la asignatura y documentada en la `Guía de recomendaciones`:

1. **Un requisito o tarea a la vez:**
   - No solicitar a la IA que implemente módulos completos o sprints enteros en un solo prompt. Cada integrante debe trabajar tarea por tarea según su identificador (ej. `TAREA-S2-06`).
2. **Formato de Prompt Recomendado por la Guía:**
   ```text
   Implementa la siguiente tarea pendiente de PLAN_SPRINTS.md: [ID de Tarea, ej. TAREA-S2-06].
   Consulta AGENTS.md, docs/PETLINK_ERS_Final.docx y docs/PETLINK_PRD_v1.0.md.
   Respeta la arquitectura aprobada, las tecnologías asignadas y las restricciones del proyecto.
   Implementa únicamente lo necesario para cumplir esta tarea y sus criterios de aceptación.
   Ejecuta las pruebas correspondientes e informa los resultados.
   No avances automáticamente a la siguiente tarea.
   ```
3. **Comprensión y Dominio del Código:**
   - Ningún integrante debe aceptar código generado por la IA sin comprenderlo plenamente. En las evaluaciones del 18-19 nov, 26-27 nov y 2-3 dic, la docente evaluará individualmente a cada estudiante sobre el funcionamiento interno de su código.
4. **Verificación Humana Obligatoria:**
   - No confiar ciegamente en afirmaciones de la IA. Cada funcionalidad debe ser probada manualmente y validada con tests automatizados antes de marcarla como completada.
5. **Disciplina en Git:**
   - Realizar commits atómicos y descriptivos en Git (`git commit -m "feat(backend): implementa endpoint POST /reports con timestamps de servidor"`) únicamente después de validar la funcionalidad y pasar los tests.
   - No versionar archivos `.env`, credenciales reales ni volcados de base de datos.
6. **Mantenimiento Continuo de la Bitácora:**
   - Tras validar cada tarea, el Integrante 4 actualizará la casilla de verificación correspondiente en `BITACORA.md`.

