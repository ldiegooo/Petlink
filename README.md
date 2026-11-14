# PETLINK — Plataforma Unificada de Adopción y Reporte de Extravíos

**Institución:** Tecnológico Nacional de México — Campus Morelia  
**Carrera:** Ingeniería en Sistemas Computacionales  
**Asignatura:** Ingeniería de Software  
**Equipo de Desarrollo:** 4 Integrantes  
**Línea Base Funcional:** Especificación de Requisitos de Software (IEEE 29148) — Revisión 2.2  

---

## 1. Identidad y Enfoque del Proyecto

PETLINK es una plataforma web orientada a solucionar de forma comunitaria y organizada la problemática de animales extraviados y la adopción responsable. Su prioridad funcional se divide en:

- **70% — Recuperación comunitaria de mascotas extraviadas:** Publicación rápida de reportes (perdidas/encontradas), mapas interactivos con ubicación aproximada protegida, avistamientos comunitarios con informante anónimo e intervenciones de rescate coordinadas (individual, colaborativa y refugio).
- **30% — Adopción responsable y apoyo a refugios:** Catálogo público de adopciones con antecedentes médicos y conducta, solicitudes privadas de adopción, verificación de refugios y donaciones monetarias directas.

---

## 2. Arquitectura Tecnológica Aprobada

El sistema se compone de una arquitectura desacoplada y moderna:

### Frontend
- **React 18** con **TypeScript**.
- **Vite 6** como empaquetador y servidor de desarrollo ultrarrápido.
- **Tailwind CSS 3** con paleta institucional verde bosque y neutros.
- **Lucide React** para iconografía.

### Backend y API REST
- **Node.js** con **NestJS** (TypeScript).
- Arquitectura modular basada en servicios, controladores, DTOs y Guards de autorización.
- Pipes de validación global con `class-validator` y `class-transformer`.

### Persistencia Híbrida
- **PostgreSQL en Supabase:** Persistencia relacional para usuarios, roles globales (`USUARIO`, `RESCATISTA`, `ADMINISTRADOR`), perfiles, refugios, rescatistas afiliados, catálogo de adopción y donaciones. Gestionado mediante **Prisma ORM**.
- **MongoDB Atlas (`petlink_mongo`):** Persistencia documental y geoespacial para reportes de mascotas, avistamientos, intervenciones de rescate, reportes de maltrato y denuncias privadas. Gestionado mediante **Mongoose ODM**.
- *Nota arquitectónica:* Las referencias entre PostgreSQL y MongoDB se administran a nivel de aplicación NestJS, sin claves foráneas físicas.

### Servicios Complementarios
- **Autenticación:** **Supabase Auth** (delegación de credenciales, tokens JWT y control de acceso RBAC).
- **Mapas y Geolocalización:** **OpenStreetMap + Leaflet (`react-leaflet`, `leaflet`) + Geolocation API del navegador**.
  > **Decisión técnica del equipo:** Se utiliza OpenStreetMap y Leaflet junto a la Geolocation API nativa en sustitución de Google Maps API, ya que es una solución 100% de código abierto, confiable y sin costos de facturación ni cuotas de uso de tarjeta de crédito.
- **Pasarela de Pagos:** **Mercado Pago API & Webhooks** (exclusivo para refugios verificados con conciliación segura en servidor y sin almacenamiento de tarjetas bancarias).
- **Control de Versiones:** Git y GitLab / GitHub.

---

## 3. Estructura del Repositorio

```
petlink/
├── AGENTS.md                  # Reglas de gobernanza y directrices técnicas para Antigravity / IA
├── BITACORA.md                # Bitácora general de seguimiento del ciclo de vida (92 actividades)
├── PLAN_SPRINTS.md            # Planificación y asignación de tareas de los Sprints 2, 3 y 4
├── README.md                  # Documentación general del repositorio
├── backend/                   # Código fuente de la API REST en NestJS
├── docs/                      # Documentación de ingeniería de software
│   ├── PETLINK_ERS_Final.docx # ERS IEEE 29148 Consolidado v2.2
│   ├── PETLINK_PRD_v1.0.md    # Product Requirements Document v1.0
│   ├── PLAN_SPRINTS.md        # Copia de la planeación de sprints
│   ├── PETLINK_CONTEXTO_Y_REQUISITOS_BD.md
│   ├── Petlink_Mongo.md       # Estado validado de colecciones e índices MongoDB
│   ├── PETLINK_ESTRATEGIA_Y_MARCO_DE_PRUEBAS.md
│   ├── propuesta_sprint_1.md
│   └── informe_implementacion_sprint_1.md
├── diseño/                    # Capturas y referencias visuales aprobadas
└── frontend/                  # Aplicación web cliente en React + Vite + Tailwind
    ├── src/
    │   ├── components/        # Componentes modulares (layout, home, modals)
    │   ├── data/              # Datos locales de demostración (Sprint 1)
    │   ├── types/             # Definiciones TypeScript de entidades
    │   ├── App.tsx            # Orquestador principal de estado
    │   └── main.tsx
    ├── package.json
    └── tailwind.config.js
```

---

## 4. Calendario de Sprints y Presentaciones

| Hito | Periodo | Fecha de Presentación / Demo | Enfoque |
| :--- | :---: | :---: | :--- |
| **Sprint 1 (Concluido)** | 1 al 10 de nov | 10 de noviembre de 2026 | Línea base frontend, UI/UX fiel a diseño y validación estructural en MongoDB Atlas. |
| **Sprint 2** | 14 al 18 de nov | **18 - 19 de noviembre de 2026** | Núcleo NestJS, Supabase Auth (JWT/RBAC), persistencia híbrida y reportes reales en Atlas. |
| **Sprint 3** | 20 al 26 de nov | **26 - 27 de noviembre de 2026** | Avistamientos, intervenciones de rescate, refugios, catálogo de adopciones y mapas con OpenStreetMap/Leaflet. |
| **Sprint 4 (Entrega Final)** | 28 nov al 2 dic | **2 - 3 de diciembre de 2026** | Donaciones con Mercado Pago, solicitudes, denuncias, asistencia IA, pruebas E2E y despliegue final. |

Para el detalle de asignación de tareas por integrante, consultar [`PLAN_SPRINTS.md`](PLAN_SPRINTS.md).  
Para el estado puntual de avance y criterios de verificación, consultar [`BITACORA.md`](BITACORA.md).

---

## 5. Instrucciones de Ejecución Local

### Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Acceder en el navegador a `http://localhost:5173`. Para compilar a producción: `npm run build`.

### Backend (NestJS)
```bash
cd backend
npm install
npm run start:dev
```
La API REST escucha en `http://localhost:3000`. Para ejecutar pruebas: `npm test`.

---

## 6. Seguridad y Protección de Datos

- **Sin secretos en el repositorio:** Los archivos `.env` están rigurosamente excluidos en `.gitignore`. Utilizar `.env.example` como plantilla.
- **Privacidad de ubicaciones:** Las coordenadas exactas de avistamientos e intervenciones son privadas para la coordinación del rescate; las vistas públicas despliegan únicamente zonas aproximadas calculadas con Leaflet y OpenStreetMap.
- **Protección financiera:** PETLINK no almacena números de tarjeta, CVV ni datos bancarios.
