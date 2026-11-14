# PETLINK — Frontend (React + TypeScript + Vite + Tailwind CSS)

Aplicación cliente de la plataforma **PETLINK**, desarrollada bajo una arquitectura desacoplada para interactuar con la API REST en NestJS.

## 1. Ejecución Local en Windows

1. Abrir terminal en la carpeta `frontend/`:
   ```bash
   cd frontend
   npm install
   ```
2. Iniciar el servidor de desarrollo Vite:
   ```bash
   npm run dev
   ```
3. Abrir en el navegador: `http://localhost:5173/`.
4. Para generar el empaquetado y verificar tipos:
   ```bash
   npm run build
   ```

## 2. Tecnologías y Librerías Frontend

- **React 18** y **TypeScript 5**.
- **Vite 6** como bundler y dev server.
- **Tailwind CSS 3** con paleta oficial de PETLINK (`#2E7D47`, `#1E3F2A`, tonos arena y menta).
- **Lucide React** para iconografía.
- **Mapas y Geolocalización:** **OpenStreetMap con Leaflet (`leaflet`, `react-leaflet`) y Geolocation API del navegador** (alternativa 100% de código abierto y gratuita, elegida en reemplazo de Google Maps API para eliminar costos de facturación).
- **Consumo de API:** Axios con interceptor para tokens JWT de Supabase Auth.

## 3. Estructura de Componentes

```
frontend/src/
├── api/             # Cliente HTTP Axios y endpoints
├── components/
│   ├── home/        # Componentes de la página principal (Hero, QuickSearch, RecentReports, etc.)
│   ├── layout/      # Navbar responsiva y Footer institucional
│   └── modals/      # Modales de reporte de mascotas y detalle
├── data/            # Datos locales de demostración (Sprint 1)
├── types/           # Interfaces TypeScript (report, adoption, user)
├── App.tsx          # Orquestador principal de estado reactivo
├── main.tsx         # Punto de entrada
└── styles.css       # Directivas Tailwind CSS
```

## 4. Enfoque del Proyecto

La plataforma prioriza en un **70% la recuperación comunitaria de mascotas extraviadas** (reportes, avistamientos con informante anónimo e intervenciones de rescate en 3 modalidades) y en un **30% la adopción responsable** y apoyo a refugios verificados.
