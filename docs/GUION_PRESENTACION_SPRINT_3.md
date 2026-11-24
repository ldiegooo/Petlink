# GUION DE PRESENTACIÓN Y DATOS SINTÉTICOS DE PRUEBA — SPRINT 3 (PETLINK)

**Fechas de Presentación:** 26 - 27 de noviembre de 2026  
**Duración estimada:** 12 a 15 minutos  
**Responsable de Coordinación (TAREA-S3-16):** Integrante 4 (QA, Seguridad y Gobernanza)

> [!IMPORTANT]
> **Regla de Protección de Base de Datos Compartida (`AGENTS.md` Sec. 7):**  
> Los datos sintéticos documentados a continuación están diseñados para utilizarse en las suites de pruebas aisladas y durante la demostración controlada, **sin poblar masivamente ni alterar colecciones/tablas existentes** en los entornos compartidos.

---

## 1. Estructura y Tiempos de la Demostración en Vivo

### Bloque 1: Arquitectura Híbrida y Módulos Relacionales (INT-1 — 3 min)
1. Mostrar en `backend/prisma/schema.prisma` las entidades del Sprint 3 en PostgreSQL:
   - `Shelter` y `ShelterVerification` (ciclo de vida `PENDIENTE` -> `APROBADO` / `RECHAZADO` / `SUSPENDIDO`).
   - `RescuerRequest`, `RescuerRequestReview`, `ShelterAffiliation` y `ShelterAffiliationHistory` (enfriamiento de 30 días tras rechazo y URL firmada de 60s para INE).
   - `AdoptionPet`, `MedicalRecord` (relación 1:1) y `AdoptionApplication`.
2. Demostrar los Guards locales `ShelterOwnerGuard` y `ShelterAffiliateGuard`:
   - Un refugio en estado `PENDIENTE` intenta publicar una mascota en adopción -> **HTTP 409 Conflict**.
   - El `ADMINISTRADOR` aprueba el refugio (`PATCH /api/v1/admin/shelters/:id/verify`) -> **HTTP 200 OK**.
   - El Responsable Principal publica la mascota con su ficha médica (`POST /api/v1/adoptions`) -> **HTTP 201 Created**.

### Bloque 2: Avistamientos Comunitarios y Privacidad Geográfica (INT-2 & INT-3 — 4 min)
1. Mostrar el mapa interactivo con **OpenStreetMap + Leaflet + Geolocation API** (100% libre y sin costo de facturación).
2. Registrar un avistamiento asociado a un reporte activo (`POST /api/v1/sightings`).
3. Consultar públicamente los avistamientos del reporte (`GET /api/v1/reports/:id/sightings`) y evidenciar:
   - **Anonimización del informante (RB-10, RNF-11):** No se exponen `usuarioId` ni `revisadoPor`.
   - **Ubicación aproximada (RB-11):** Coordenadas redondeadas a 2 decimales (~1.1 km) en `ubicacionAproximada`, mientras la coordenada exacta permanece resguardada en MongoDB Atlas.
4. Moderar el avistamiento como `ADMINISTRADOR` (`PATCH /api/v1/sightings/:id/review` -> `VALIDADO`) y comprobar que el reporte original **mantiene su `estadoCaso: PERDIDA`** sin declarar reunificación automática (RF-27, RB-08, RB-24).

### Bloque 3: Intervenciones de Rescate y Límites de Participación (INT-2 — 3 min)
1. Registrar una intervención en modalidad `COLABORACION` con 2 rescatistas (`POST /api/v1/interventions`) -> **HTTP 201 Created**.
2. Intentar registrar una intervención con **3 rescatistas** o superar el límite de **2 rescatistas activos del mismo refugio** en el mismo reporte -> **HTTP 400 Bad Request** (RB-16).
3. Cerrar la intervención sin éxito (`PATCH /api/v1/interventions/:id/close` -> `CERRADA_SIN_EXITO`) y demostrar que los rescatistas quedan liberados mientras el reporte continúa `ACTIVO` (RB-18).
4. Mostrar un registro `POSTERIOR_EMERGENCIA` con `motivoRegistroPosterior`, `resultado` y `evidencias` (RF-33).

### Bloque 4: Evidencia Automatizada de QA y Bitácora (INT-4 — 3 min)
1. Ejecutar en terminal:
   ```bash
   npm --prefix backend test
   npm --prefix backend run test:e2e
   ```
2. Mostrar las **12 suites unitarias (138/138 pruebas)** y las suites E2E de restricciones de adopción, modalidades de rescate y privacidad de avistamientos pasando en verde.
3. Presentar `docs/BITACORA.md` (v1.8.0) y `PLAN_SPRINTS.md` sincronizados.

---

## 2. Catálogo de Datos Sintéticos de Prueba (Sprint 3)

### 2.1 Solicitud de Registro de Refugio (`POST /api/v1/shelters/register`)
```json
{
  "name": "Refugio Huellitas de Morelia A.C.",
  "description": "Asociación civil dedicada al rescate, rehabilitación y adopción responsable en Morelia.",
  "phone": "4433124567",
  "email": "contacto@huellitasmorelia.org.mx",
  "address": "Av. Francisco I. Madero Poniente 1250, Centro Histórico",
  "city": "Morelia",
  "state": "Michoacán",
  "evidenceUrls": [
    "https://nsjlovkdkxndogmmcqwa.supabase.co/storage/v1/object/public/evidencias-refugios/usr-owner-01/acta-constitutiva.pdf"
  ]
}
```

### 2.2 Publicación de Mascota en Adopción (`POST /api/v1/adoptions`)
```json
{
  "shelterId": "00000000-0000-4000-8000-000000000101",
  "name": "Milo",
  "species": "PERRO",
  "breed": "Mestizo Mediano",
  "sex": "MACHO",
  "ageMonths": 18,
  "size": "MEDIANO",
  "energyLevel": "MODERADO",
  "goodWithKids": true,
  "goodWithDogs": true,
  "goodWithCats": false,
  "housingCompatibility": "CASA_CON_PATIO",
  "description": "Perro dócil, rescatado en zona centro y rehabilitado.",
  "photos": [
    "https://nsjlovkdkxndogmmcqwa.supabase.co/storage/v1/object/public/adopciones-mascotas/00000000-0000-4000-8000-000000000101/milo-1.jpg"
  ],
  "medicalRecord": {
    "vaccinated": true,
    "sterilized": true,
    "dewormed": true,
    "healthSummary": "Esquema completo de vacunación quíntuple y rabia vigentes.",
    "specialCare": "Ninguno"
  }
}
```

### 2.3 Registro de Avistamiento Comunitario (`POST /api/v1/sightings`)
```json
{
  "reporteId": "673b9a1f4c8e2a1b3c4d5e6f",
  "observacion": "Avistado bebiendo agua junto a la fuente de Las Tarascas, se ve desorientado pero sin heridas visibles.",
  "caracteristicasObservadas": "Collar rojo de tela y mancha blanca en el pecho",
  "ubicacion": {
    "type": "Point",
    "coordinates": [-101.179451, 19.702384]
  },
  "eventDate": "2026-11-23T17:30:00.000Z",
  "evidencia": [
    "https://nsjlovkdkxndogmmcqwa.supabase.co/storage/v1/object/public/reportes-fotos/usr-informante-01/avistamiento-tarascas.jpg"
  ]
}
```
- **Respuesta pública esperada en `GET /api/v1/reports/:id/sightings`:**
  - `usuarioId`: *(omitido por anonimización RB-10)*
  - `ubicacionAproximada.coordinates`: `[-101.18, 19.7]` *(protección de ubicación exacta RB-11)*

### 2.4 Intervención de Rescate y Registro Posterior por Emergencia (`POST /api/v1/interventions`)

**Caso A — Intervención Colaborativa Ordinaria (2 rescatistas):**
```json
{
  "reporteId": "673b9a1f4c8e2a1b3c4d5e6f",
  "modalidad": "COLABORACION",
  "tipoRegistro": "ORDINARIO",
  "rescatistas": [
    "00000000-0000-4000-8000-000000000201",
    "00000000-0000-4000-8000-000000000202"
  ],
  "descripcion": "Búsqueda coordinada en cuadrante Bosque Cuauhtémoc.",
  "fechaEvento": "2026-11-23T18:00:00.000Z"
}
```

**Caso B — Registro Posterior a Emergencia (`POSTERIOR_EMERGENCIA`, RF-33):**
```json
{
  "reporteId": "673b9a1f4c8e2a1b3c4d5e6f",
  "modalidad": "INDEPENDIENTE",
  "tipoRegistro": "POSTERIOR_EMERGENCIA",
  "estado": "CERRADA_CON_EXITO",
  "descripcion": "Rescate de emergencia en Libramiento Norte por riesgo inminente de atropellamiento.",
  "resultado": "Ejemplar asegurado y trasladado a valoración veterinaria temporal.",
  "motivoRegistroPosterior": "Intervención inmediata en vía rápida sin posibilidad de registro previo.",
  "evidencias": [
    "https://nsjlovkdkxndogmmcqwa.supabase.co/storage/v1/object/public/reportes-fotos/usr-rescuer-01/rescate-emergencia.jpg"
  ],
  "fechaEvento": "2026-11-23T16:15:00.000Z"
}
```
