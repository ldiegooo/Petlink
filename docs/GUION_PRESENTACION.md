# GUION DE PRESENTACIÓN Y DEMOSTRACIÓN — SPRINT 2
## Plataforma PETLINK: Red Unificada de Adopción y Localización de Mascotas

**Institución:** Tecnológico Nacional de México — Campus Morelia  
**Carrera:** Ingeniería en Sistemas Computacionales  
**Equipo de Desarrollo:** 4 Integrantes (INT-1, INT-2, INT-3, INT-4)  
**Periodo Evaluado:** Sprint 2 (12 al 19 de Noviembre de 2026)  
**Duración Objetivo:** 8 a 10 minutos (Formato ágil con demo técnica en vivo)  
**Línea Base Normativa:** IEEE 29148 (ERS v2.2), `AGENTS.md` y `BITACORA.md` v1.3.0  

---

## 1. Ficha Técnica y Preparativos Previos a la Demo

### 1.1 Checklist de Entorno y Servicios (30 minutos antes)
Para evitar retrasos o fallas en vivo ("efecto demo"), cada integrante debe verificar su entorno:

- [ ] **Servidor Backend (NestJS):** Levantado en `http://localhost:3000` con prefijo `/api/v1`.
  - Comando: `npm run start:dev` (en carpeta `backend/`).
  - Terminal limpia lista para mostrar logs en vivo.
- [ ] **Frontend (React + Vite):** Levantado en `http://localhost:5173`.
  - Comando: `npm run dev` (en carpeta `frontend/`).
  - Pestaña de navegador abierta e incógnita/limpia.
- [ ] **Base de Datos NoSQL (MongoDB Atlas):** Colección `reportes_mascotas` en cluster `petlink_mongo` conectada vía Mongoose.
  - Pestaña de MongoDB Atlas abierta o MongoDB Compass listo con filtro `{}`.
- [ ] **Suite de Pruebas QA (Jest + Supertest):** Terminal exclusiva de INT-4 lista en `backend/`.
  - Scripts listos: `npm run test:auth` y `npm run test:reports`.
- [ ] **Documentación y Bitácora:** Pestaña con `BITACORA.md` y `PLAN_SPRINTS.md` visible para auditoría.

### 1.2 Reparto de Roles y Tiempos

| Bloque | Minuto | Responsable | Rol / Módulo | Objetivo Principal |
| :---: | :---: | :--- | :--- | :--- |
| **1** | 0:00 - 1:00 | **INT-1** (Arquitectura & Backend Base) | Apertura y Visión General | Contexto del problema, enfoque 70/30 y arquitectura híbrida. |
| **2** | 1:00 - 2:30 | **INT-1** & **INT-3** (Auth & Frontend) | Seguridad y Autenticación | Login con Supabase Auth, JWT Bearer e interceptor Axios. |
| **3** | 2:30 - 5:30 | **INT-2** & **INT-3** (Reportes & Persistencia) | Demo Core de Reportes | Flujo completo POST y GET, inmutabilidad de timestamps y Mongo Atlas. |
| **4** | 5:30 - 7:30 | **INT-4** (QA & Testing Automatizado) | Aseguramiento de Calidad | Ejecución en vivo de 36 pruebas Supertest pasando en verde (100%). |
| **5** | 7:30 - 9:00 | **INT-4** (Gobernanza & Seguridad) | Auditoría de Bitácora | Cero secretos en Git, trazabilidad ERS 2.2 y métrica del 29.3%. |
| **6** | 9:00 - 10:00 | **Equipo Completo** | Conclusión y Sprint 3 | Próximos pasos (OpenStreetMap + Leaflet, Avistamientos, Refugios). |

---

## 2. Minuto a Minuto de la Presentación

```
[00:00 - 01:00] INT-1: Introducción, Enfoque 70/30 y Arquitectura Desacoplada
[01:00 - 02:30] INT-1 & INT-3: Autenticación JWT y Conexión Frontend
[02:30 - 05:30] INT-2 & INT-3: Publicación (POST) y Consulta Filtrada (GET) de Reportes en Atlas
[05:30 - 07:30] INT-4: Suite de Pruebas de Integración (Jest + Supertest: 36/36 tests)
[07:30 - 09:00] INT-4: Gobernanza, Auditoría de Secretos (.env) y Métrica de Avance
[09:00 - 10:00] EQUIPO: Cierre, Conclusiones y Transición a Sprint 3
```

---

## 3. Guion Detallado de Diálogos y Acciones

### BLOQUE 1: Introducción, Enfoque y Arquitectura (0:00 - 1:00)
**Voz principal:** Integrante 1 (INT-1)  
**Pantalla compartida:** Diapositiva inicial o diagrama arquitectónico de `PLAN_SPRINTS.md`.

> **INT-1:**  
> "Buenos días profesor y compañeros. Hoy el equipo de desarrollo de **PETLINK** presenta la entrega y demostración funcional del **Sprint 2**.  
>  
> Como recordatorio de la línea base IEEE 29148 consolidada en nuestra ERS 2.2, PETLINK es una plataforma web colaborativa estructurada bajo una premisa estricta:  
> - Un **70% de esfuerzo orientado a la localización comunitaria ágil de mascotas extraviadas**, y  
> - Un **30% a la adopción responsable** mediante refugios verificados.  
>  
> Durante este segundo sprint nos enfocamos en consolidar el núcleo de esta promesa: una arquitectura desacoplada y robusta compuesta por un **Frontend en React 18 con TypeScript y Tailwind CSS**, un **Backend modular en NestJS 10**, y una estrategia de **Persistencia Híbrida** que combina PostgreSQL en Supabase para identidad y perfiles relacionales, con **MongoDB Atlas y Mongoose** para la persistencia geoespacial inmutable de los reportes de mascotas.  
>  
> Todo el desarrollo se realizó sin credenciales hardcodeadas, utilizando validación estricta de variables de entorno mediante `@nestjs/config` y `class-validator`. A continuación, veamos el flujo de autenticación y conexión."

---

### BLOQUE 2: Seguridad, JWT y Conexión Frontend (1:00 - 2:30)
**Voz principal:** Integrante 1 (INT-1) y luego Integrante 3 (INT-3)  
**Pantalla compartida:** Navegador mostrando la aplicación React en `localhost:5173`.

> **INT-1:**  
> "Para cumplir con el requisito no funcional RNF-01 de control de acceso y seguridad, delegamos la autenticación en Supabase Auth mediante tokens JWT firmados criptográficamente.  
> En el backend, implementamos la estrategia de Passport `JwtAuthGuard` y el decorador `@CurrentUser()`, asegurando que ninguna operación protegida pueda ejecutarse sin un token íntegro y vigente."

*(Pasa la palabra a INT-3)*

> **INT-3:**  
> *(Acción en pantalla: abre la interfaz web de PETLINK, hace clic en 'Iniciar Sesión', abre el modal y muestra la sesión activa)*  
> "En el frontend, durante este Sprint 2 restauramos dependencias, garantizamos compilación limpia y configuramos un cliente HTTP centralizado con **Axios**.  
>  
> Como pueden observar en la pestaña de red de las herramientas de desarrollador, nuestro interceptor inyecta de forma transparente la cabecera `Authorization: Bearer <token>` obtenida de la sesión activa de Supabase.  
>  
> Además, completamos la limpieza semántica del sistema (TAREA-S2-09): erradicamos referencias no autorizadas a plataformas externas como WhatsApp en estricto apego al requisito RF-15 (que mandata que las alertas se gestionen internamente en PETLINK), y contextualizamos la plataforma a nuestra región, sustituyendo datos ficticios por colonias y referencias de Morelia, Michoacán."

---

### BLOQUE 3: Demostración Core — Publicación (POST) y Búsqueda (GET) de Reportes (2:30 - 5:30)
**Voz principal:** Integrante 3 (INT-3) y luego Integrante 2 (INT-2)  
**Pantalla compartida:** Navegador con formulario de reporte + MongoDB Compass / Atlas + Terminal de NestJS.

> **INT-3:**  
> *(Acción en pantalla: clic en el botón 'Perdí una mascota' en ActionCards. Se despliega el modal `ReportModal.tsx`)*  
> "Ahora pasamos a la funcionalidad estelar del Sprint 2: el reporte de mascotas extraviadas.  
> Vamos a registrar un caso real de prueba:  
> - **Nombre:** 'Max'  
> - **Especie:** Perro (Labrador dorado)  
> - **Estado del caso:** PERDIDA  
> - **Ubicación:** Centro Histórico, Morelia (con coordenadas geoespaciales reales: longitud -101.1923, latitud 19.7028)  
> - **Fecha del suceso:** Declarada por el usuario como el día de ayer.  
>  
> Al hacer clic en 'Publicar Reporte', el payload viaja con tipado estricto hacia nuestra API REST."

*(Pasa la palabra a INT-2)*

> **INT-2:**  
> *(Acción en pantalla: muestra los logs del backend en NestJS y cambia a MongoDB Atlas / Compass)*  
> "Desde la perspectiva del backend, la petición ingresa al endpoint `POST /api/v1/reports`.  
>  
> Aquí operan tres salvaguardas arquitectónicas críticas:  
> 1. **Validación de Integridad Referencial Cruzada (ACT-F05-08):** Nuestro `UserCrossValidationService` valida que el `usuarioId` del JWT exista en la base relacional antes de permitir persistir en MongoDB.  
> 2. **Inmutabilidad y Marcas de Servidor (Regla RB-07 / RF-24):** Aunque el usuario declare la fecha del extravío (`eventDate`), los timestamps `creadoEn` y `actualizadoEn` son generados de manera obligatoria e inmutable por el servidor. Ningún cliente puede falsificar la antigüedad de un reporte.  
> 3. **Estado de Publicación Seguro:** El sistema fuerza automáticamente `estadoPublicacion: ACTIVO`, evitando manipulaciones externas.  
>  
> *(Muestra el documento insertado en MongoDB Compass)*  
> Como ven aquí en MongoDB Atlas, el documento se ha creado en la colección `reportes_mascotas` con su índice geoespacial `2dsphere` listo para búsquedas espaciales, y los campos inmutables de auditoría protegidos."

> **INT-2 & INT-3:**  
> *(Acción en pantalla: regresa al navegador y prueba los filtros en `RecentReports` y `QuickSearch`)*  
> "Para el consumo público, desarrollamos el endpoint `GET /api/v1/reports` (RF-14, CU-06).  
> Soporta paginación estructurada (`page`, `limit`) y filtros combinables:  
> - Filtro por tipo: `lost` (mascotas perdidas) o `found` (encontradas).  
> - Filtro por especie: `Perro`, `Gato`, `Otro`.  
> - Búsqueda textual: filtrando por palabras clave como 'Labrador' o 'Centro'.  
>  
> Observen cómo la cuadrícula responde en milisegundos devolviendo la información estructurada, lista para la integración con los mapas en el siguiente sprint."

---

### BLOQUE 4: Aseguramiento de Calidad, QA y Pruebas E2E (5:30 - 7:30)
**Voz principal:** Integrante 4 (INT-4) — QA & Governance Lead  
**Pantalla compartida:** Terminal de comandos en `backend/`.

> **INT-4:**  
> "Buenas tardes. Como Integrante 4, mi rol está enfocado en el **Aseguramiento de Calidad (QA), Pruebas Automatizadas y Gobernanza del Código**, garantizando que ninguna funcionalidad se dé por terminada sin evidencia técnica reproducible.  
>  
> En cumplimiento estricto del estándar IEEE 29148 y el documento `PETLINK_ESTRATEGIA_Y_MARCO_DE_PRUEBAS.md`, configuramos un entorno de pruebas de integración E2E con **Jest y Supertest** en el backend.  
>  
> Para este Sprint 2 desarrollamos dos suites completas de pruebas automatizadas:  
>  
> **1. Suite de Autenticación y Control de Acceso (TAREA-S2-13 / ACT-F16-01, ACT-F16-02):**  
> *(Acción en consola: ejecuta `npm run test:auth`)*  
> Verificamos 12 casos de prueba:  
> - Rechazo sistemático HTTP 401 Unauthorized ante ausencia de token, cabecera Bearer malformada, firma criptográfica alterada o token expirado.  
> - Verificación estricta de RolesGuard: comprobando rechazo HTTP 403 Forbidden a usuarios con rol común que intentan acceder a endpoints reservados para rescatistas o administradores.  
> *(Señala la salida de Jest: 12 passed, 100% verde)*.  
>  
> **2. Suite de Endpoints de Reportes y Validación Mongoose (TAREA-S2-14 / ACT-F16-04):**  
> *(Acción en consola: ejecuta `npm run test:reports`)*  
> Esta suite ejecuta 24 pruebas de integración directamente contra los controladores y servicios reales desarrollados por INT-2:  
> - Validación de DTOs con `ValidationPipe`: rechazo HTTP 400 cuando faltan coordenadas o especie, y rechazo de campos no autorizados mediante `forbidNonWhitelisted: true`.  
> - Verificación matemática de inmutabilidad: se comprueba que el servidor sobrescribe cualquier intento malicioso de inyectar timestamps pasados en `creadoEn`.  
> - Validación cruzada: simulación de error 404 cuando el usuario del token no existe en PostgreSQL.  
> - Consultas públicas GET: paginación, ordenamiento cronológico descendente y filtrado multicriterio.  
> *(Señala la salida de Jest: 24 passed, 100% verde)*.  
>  
> En resumen: **36 de 36 pruebas de integración aprobadas al 100%**, ejecutadas en un entorno seguro y reproducible."

---

### BLOQUE 5: Gobernanza, Auditoría de Secretos y Bitácora (7:30 - 9:00)
**Voz principal:** Integrante 4 (INT-4)  
**Pantalla compartida:** Visual Studio Code mostrando `BITACORA.md` y `.gitignore`.

> **INT-4:**  
> "En paralelo a las pruebas técnicas, ejecutamos la **TAREA-S2-15 de Gobernanza y Auditoría de Bitácora**:  
>  
> **1. Auditoría de Seguridad de Secretos (Regla 1 de AGENTS.md):**  
> Realizamos un escaneo exhaustivo en todo el repositorio. Confirmamos formalmente que:  
> - **Cero contraseñas o llaves privadas existen en el historial de Git.**  
> - Tanto `backend/.env` como `frontend/.env` están protegidos de raíz por la regla `.env` y `.env.*` de nuestro archivo `.gitignore`.  
> - Solo se versionan archivos `.env.example` con variables dummy explicativas.  
>  
> **2. Actualización de la Bitácora General de Desarrollo (v1.3.0):**  
> *(Muestra la tabla de la Sección 1 en `BITACORA.md`)*  
> En PETLINK mantenemos una política metodológica rigurosa: ninguna tarea pasa a `[x]` sin código funcional Y evidencia técnica comprobada.  
>  
> Con el trabajo consolidado en este Sprint 2:  
> - Elevamos las actividades **Completadas y Verificadas a 27 de 92 (29.3% del sistema global)**.  
> - Se auditaron y marcaron formalmente con `[x]` las actividades de NestJS base (`ACT-F03-01`, `02`), Mongoose y MongoDB Atlas (`ACT-F05-02`, `03`, `08`), endpoints de reportes (`ACT-F08-01`, `02`), saneamiento del frontend (`ACT-F02-08`, `09`) y las suites de calidad QA (`ACT-F16-01`, `02`, `04`).  
> - Mantenemos **10 actividades formalmente bloqueadas** asociadas a las decisiones abiertas de la Sección 5.2 del ERS 2.2, garantizando que el equipo no cometa el error de implementar suposiciones no autorizadas."

---

### BLOQUE 6: Conclusiones y Transición a Sprint 3 (9:00 - 10:00)
**Voz principal:** Integrante 1 (INT-1) y cierre con todo el equipo.  
**Pantalla compartida:** Sección del Sprint 3 en `PLAN_SPRINTS.md`.

> **INT-1:**  
> "Para concluir, el Sprint 2 cierra habiendo cumplido todos sus objetivos contractuales y técnicos:  
> 1. Frontend conectado con autenticación y UI limpia adaptada a Morelia.  
> 2. Backend en NestJS estable, modular y con persistencia real en MongoDB Atlas.  
> 3. Suite de QA con 36 pruebas automatizadas aprobadas.  
> 4. Bitácora de gobernanza auditada y repositorio 100% libre de secretos expuestos.  
>  
> A partir de mañana iniciamos el **Sprint 3 (20 al 26 de noviembre)**, donde abordaremos:  
> - La integración de mapas interactivos y visualización de reportes mediante **OpenStreetMap y Leaflet con Geolocation API**, seleccionada por ser 100% abierta y sin costos de facturación.  
> - El módulo de avistamientos independientes con ubicación aproximada protegida para evitar fraudes (Privacy Offset).  
> - El modelado en PostgreSQL para la verificación de refugios y el catálogo de adopciones.  
>  
> Quedamos a su disposición para resolver cualquier pregunta o inquietud sobre la implementación. Muchas gracias."

---

## 4. Banco de Respuestas a Preguntas Frecuentes (FAQ Técnico)

Prepárense para estas preguntas probables del profesor o revisores técnicos:

### P1: ¿Por qué eligieron una arquitectura híbrida con dos bases de datos (PostgreSQL y MongoDB) en lugar de una sola?
- **Respuesta recomendada (Cualquier integrante):**  
  *"Por diseño de dominio y requisitos funcionales de la ERS 2.2. MongoDB Atlas es ideal para el 70% del sistema: documentos altamente dinámicos como reportes de mascotas, avistamientos e intervenciones, que requieren indexación geoespacial nativa `2dsphere` y donde la estructura de atributos puede evolucionar. En contraste, PostgreSQL (con Supabase y Prisma) es la opción adecuada para el 30% restante: gestión de identidades, roles RBAC, verificación formal de refugios, solicitudes de adopción y donaciones monetarias con Mercado Pago, donde la consistencia transaccional ACID y la integridad referencial estricta son indispensables."*

### P2: ¿Cómo evitan que queden datos huérfanos entre MongoDB y PostgreSQL si no hay Foreign Keys físicas?
- **Respuesta recomendada (INT-2 o INT-4):**  
  *"Mediante nuestra capa de Integridad y Validación Cruzada en NestJS (`ACT-F05-08`). Implementamos el servicio `UserCrossValidationService` que, antes de cualquier inserción o consulta sensible en MongoDB, intercepta la petición y valida la existencia y vigencia del `usuarioId` en la capa de datos relacionales. Si el usuario no existe, la petición es rechazada inmediatamente con un error 404 Not Found antes de escribir en MongoDB."*

### P3: ¿Por qué OpenStreetMap + Leaflet en lugar de Google Maps API?
- **Respuesta recomendada (INT-1 o INT-3):**  
  *"Es una decisión estratégica de arquitectura y viabilidad del proyecto. Google Maps API exige tarjetas de crédito activas y genera costos por consumo de teselas que pondrían en riesgo la continuidad de un proyecto académico y comunitario sin fines de lucro. OpenStreetMap junto con la biblioteca Leaflet y la Geolocation API del navegador nos brinda una solución 100% abierta, gratuita, sin límites de facturación y con soporte total para capas de marcadores interactivos y círculos de aproximación."*

### P4: ¿Por qué las marcas temporales (`creadoEn`, `capturedAt`) deben ser generadas obligatoriamente por el servidor y no tomadas del cliente?
- **Respuesta recomendada (INT-2 o INT-4):**  
  *"Por la Regla de Negocio RB-07 y el requisito RF-24. La fecha declarada por el usuario (`eventDate`) indica cuándo ocurrió el hecho, pero el momento en que ingresa al sistema (`creadoEn`) debe ser inmutable y certificado por el servidor para efectos legales, auditoría de denuncias, ordenamiento cronológico verídico y el cálculo del ciclo de vida de 90 días (RF-32). En nuestras pruebas con Supertest comprobamos que si un cliente intenta inyectar un timestamp manipulado, el backend lo sobrescribe de forma determinista."*

### P5: ¿Cómo garantizan que no se hayan subido credenciales reales a GitHub?
- **Respuesta recomendada (INT-4):**  
  *"A través de nuestra auditoría de gobernanza (TAREA-S2-15). Verificamos las reglas de exclusión en `.gitignore` donde `.env` y `.env.*` están excluidos estrictamente. Comprobamos con `git check-ignore` que las rutas están bloqueadas por Git, y realizamos un escaneo recursivo que verificó que solo existen plantillas `.env.example` con valores de muestra."*

---

## 5. Recomendaciones Prácticas para el Ensayo

1. **Ensayo con cronómetro en mano:** El guion está calibrado para durar entre 8:30 y 9:30 minutos. Hablen a ritmo pausado y claro.
2. **Coordinación de cambios de pantalla:** Quien hable debe coordinar con quien tenga el control de la pantalla para no hablar sobre una ventana que no corresponde.
3. **Plan de Respaldo (Fallback):**
   - Si la conexión a MongoDB Atlas tiene lag de red: muestren el Compass local o la terminal de Jest ejecutando los tests.
   - Si el frontend no carga por un puerto ocupado: tengan previamente verificado que ningún otro proceso use los puertos 3000 o 5173.
4. **Tono institucional:** Usar la terminología formal de los documentos: "Línea base IEEE 29148", "Regla de Negocio RB-07", "Requisito No Funcional RNF-01", "Pruebas de Integración E2E con Supertest".

