# PETLINK — Propuesta de Alcance y Plan Técnico: Sprint 1

**Documento:** Propuesta de Implementación del Sprint 1  
**Estado:** Pendiente de revisión y autorización  
**Referencias visuales analizadas:** [Petlink-PaginaPrincipal_1.png](file:///C:/Users/Lenovo/Documents/Petlink/diseño/Petlink-PaginaPrincipal_1.png), [Petlink-PaginaPrincipal_2.png](file:///C:/Users/Lenovo/Documents/Petlink/diseño/Petlink-PaginaPrincipal_2.png), [Petlink-PaginaPrincipal_3.png](file:///C:/Users/Lenovo/Documents/Petlink/diseño/Petlink-PaginaPrincipal_3.png), [Petlink-PaginaPrincipal_4.png](file:///C:/Users/Lenovo/Documents/Petlink/diseño/Petlink-PaginaPrincipal_4.png)  
**Documentación técnica base:** [AGENTS.md](file:///C:/Users/Lenovo/Documents/Petlink/AGENTS.md), [PETLINK_CONTEXTO_Y_REQUISITOS_BD.md](file:///C:/Users/Lenovo/Documents/Petlink/docs/PETLINK_CONTEXTO_Y_REQUISITOS_BD.md), [PETLINK_ESTRATEGIA_Y_MARCO_DE_PRUEBAS.md](file:///C:/Users/Lenovo/Documents/Petlink/docs/PETLINK_ESTRATEGIA_Y_MARCO_DE_PRUEBAS.md)

---

## 1. Análisis del Diseño Aprobado vs. Prototipo Existente

### 1.1 Identidad Visual y Sistema de Diseño (Design System)

| Dimensión | Prototipo Actual (`frontend/src/`) | Diseño Aprobado (`diseño/`) | Brecha y Adaptación Requerida |
| :--- | :--- | :--- | :--- |
| **Tipografía** | Serif en itálica (*Playfair Display*) + sans-serif (*DM Sans*). Sensación rústica/editorial. | Sans-serif geométrica moderna y limpia (Inter / Plus Jakarta Sans / system sans-serif) sin cursivas decorativas. | Homogeneizar tipografía a una familia sans-serif contemporánea con jerarquías claras (H1, H2, H3, Eyebrow en mayúsculas con espaciado). |
| **Paleta de Color** | Fondo crema cálido (`#f8f7f1`), verdes apagados/oliva (`#385b48`), acentos naranja/terracota (`#d47c56`). | Verde bosque principal (`#2E7D47`), Verde institucional oscuro (`#1E3F2A`), fondo blanco limpio con secciones en gris muy sutil (`#F9FAFB`), acentos claros de menta (`#E8F5EE`) y arena cálido (`#F5EFEB`). | Configurar paleta oficial de Tailwind CSS según las muestras exactas del diseño aprobado. |
| **Componentes de Estado** | Etiquetas simples de texto con fondos de color planos. | Badges contrastantes con bordes redondeados y tipografía enérgica: `SE BUSCA` (fondo arena/ámbar claro con texto oscuro), `ENCONTRADO` (fondo menta con texto verde oscuro). | Estandarizar badges y pills de filtrado interactivo. |
| **Estilo de Tarjetas** | Bordes oscuros, estilo tipo ficha con múltiples tags en bloque. | Tarjetas limpias con `rounded-2xl`, sombras sutiles (`shadow-sm`), borde de 1px gris claro (`border-gray-100`), jerarquía clara con foto, nombre + flecha de enlace `↗`, datos separados por puntos (`·`), icono de ubicación e indicador temporal. | Reconstruir la anatomía de tarjetas para reportes y adopciones. |

---

## 2. Inspección del Frontend Existente

### 2.1 Dependencias y Configuración Actual
- **Dependencias en [package.json](file:///C:/Users/Lenovo/Documents/Petlink/frontend/package.json):**
  - `react`: `^18.3.1`
  - `react-dom`: `^18.3.1`
  - `lucide-react`: `^0.468.0`
  - `@vitejs/plugin-react`: `^4.3.4`
  - `vite`: `^6.0.5`
- **Discrepancia con la arquitectura aprobada ([AGENTS.md](file:///C:/Users/Lenovo/Documents/Petlink/AGENTS.md)):**
  - La arquitectura oficial estipula **React, TypeScript, Vite y Tailwind CSS**.
  - Actualmente el frontend está en JavaScript puro (`.jsx`, `.js`), sin `tsconfig.json` ni tipos, y los estilos residen en un archivo monolítico [styles.css](file:///C:/Users/Lenovo/Documents/Petlink/frontend/src/styles.css) de más de 2,100 líneas.
  - Toda la vista principal, componentes y modales están acoplados dentro de un único archivo monolítico: [App.jsx](file:///C:/Users/Lenovo/Documents/Petlink/frontend/src/App.jsx) (664 líneas).

---

## 3. Elementos Reutilizables vs. Elementos a Adaptar

### 3.1 Elementos Reutilizables
1. **Librería de Iconos:** `lucide-react` ya está instalada y cubre la iconografía del diseño (`Search`, `MapPin`, `Clock`, `ArrowUpRight`, `ShieldCheck`, `PawPrint`, `Heart`, `Bell`, `Send`, `FileText`, `Home`, etc.).
2. **Lógica de Estado e Interacción de Reportes:**
   - La lógica del formulario de reporte comunitario (`reportMode`: `'lost' | 'found' | 'sighting'`).
   - El estado de apertura/cierre de modal de detalle (`DetailModal`).
   - El filtrado reactivo de reportes por término de búsqueda y estado.
3. **Estructura base de Vite:** Servidor de desarrollo rápido y scripts de construcción.

### 3.2 Elementos que Requieren Adaptación o Creación
1. **Configuración de Tailwind CSS y TypeScript:**
   - Incorporar Tailwind CSS y PostCSS para garantizar fidelidad al diseño, consistencia en espaciados y responsividad.
   - Configurar TypeScript (`tsconfig.json`, tipado estricto para entidades `Report`, `AdoptionPet`, `FilterState`).
2. **Modularización:**
   - Descomponer [App.jsx](file:///C:/Users/Lenovo/Documents/Petlink/frontend/src/App.jsx) en una jerarquía de componentes limpios y reutilizables en `frontend/src/components/`.
3. **Nuevos Componentes requeridos por el diseño:**
   - **Header / Navbar:** Logo corporativo PETLINK, navegación principal (`Buscar mascotas`, `Adopciones`, `Refugios`, `Cuidados`), enlace `Iniciar sesión` y botón CTA `Reportar mascota +`.
   - **Hero:** Distribución de 2 columnas con título en sans-serif ("Hagamos que vuelvan a casa."), subtítulo, sello de confianza comunitaria ("Más de 2.400 historias de regreso") y tarjeta de previsualización de mapa con chips de filtrado interactivo (`Todos`, `Perros`, `Gatos`, `Otros`) y leyenda.
   - **Action Cards:** Bloque destacado de dos tarjetas de acción primaria verde bosque ("Perdí una mascota" y "Encontré una mascota") con iconos y flecha diagonal `↗`.
   - **QuickSearch (Buscador Rápido):** Selector de pestañas ("Busco a mi mascota" / "Quiero encontrar a su familia"), campo de ubicación ("¿DÓNDE BUSCAMOS?"), selector de tipo de mascota y botón CTA.
   - **RecentReports (Sección de Reportes Recientes):** Encabezado con título "¿Has visto a alguno de ellos?", enlace a "Ver todos los reportes →", barra de filtros en pastillas (`Todos los reportes`, `Perdidos`, `Encontrados`), enlace a "Explorar en el mapa", cuadrícula de 4 tarjetas con badges `SE BUSCA` / `ENCONTRADO`, y banner inferior de localización ("La ayuda más valiosa suele estar cerca. Ver reportes de mi zona").
   - **HowItWorks (Proceso "Una red de ayuda"):** Sección con fondo suave, 3 pasos numerados (`01 Publica un reporte`, `02 Activa a tu comunidad`, `03 Hagamos el reencuentro`) y aviso de seguridad verificado contra fraudes.
   - **AdoptionsSection (Sección "Un hogar cambia una vida"):** Encabezado con enlace "Ver adopciones →", 2 tarjetas horizontales de mascotas en adopción con datos de refugio verificado, 1 tarjeta promocional de refugios ("Quienes los cuidan también necesitan apoyo"), y nota legal inferior.
   - **AlertBanner (Llamado a la Acción Comunitario):** Banda beige/arena "Tu barrio puede ser el camino de vuelta" con icono de campana y botón "Quiero ayudar →".
   - **Footer:** Pie de página completo en verde oscuro (`#1E3F2A`) a 4 columnas (Marca y redes, Encontrar y ayudar, Nuevos comienzos, PETLINK) con barra inferior de copyright y enlaces legales.

---

## 4. Alcance Propuesto para el Sprint 1

> [!IMPORTANT]
> **Enfoque del Sprint 1:** Transformar el prototipo actual en la interfaz visual fiel y profesional definida en las referencias aprobadas, aplicando la arquitectura frontend aprobada (React + TypeScript + Tailwind CSS) y manteniendo la modularidad del código, sin simular conexiones ficticias al backend.

### 4.1 Desglose de Componentes

```
frontend/src/
├── types/
│   ├── report.ts            # Interfaces para reportes, avistamientos y estados
│   └── adoption.ts          # Interfaces para mascotas y refugios
├── data/
│   ├── initialReports.ts    # Datos estáticos para visualización limpia
│   └── initialAdoptions.ts  # Datos estáticos de adopción acordes al diseño
├── components/
│   ├── layout/
│   │   ├── Navbar.tsx       # Barra superior responsiva con navegación y CTA
│   │   └── Footer.tsx       # Pie de página estructurado a 4 columnas
│   ├── home/
│   │   ├── Hero.tsx         # Sección principal (copy + tarjeta visual de mapa)
│   │   ├── ActionCards.tsx  # Tarjetas de acción rápida (Perdí / Encontré)
│   │   ├── QuickSearch.tsx  # Buscador con pestañas y filtros
│   │   ├── RecentReports.tsx# Grid de reportes con filtros y badges
│   │   ├── HowItWorks.tsx   # Pasos del proceso y aviso de seguridad
│   │   ├── AdoptionsSection.tsx # Preview de adopciones y refugios
│   │   └── AlertBanner.tsx  # Banner de suscripción/alertas comunitarias
│   └── modals/
│       ├── ReportModal.tsx  # Modal para reportar mascota/avistamiento
│       └── DetailModal.tsx  # Modal para visualizar detalle de un reporte
├── App.tsx                  # Integrador limpio y orquestador de estado
└── main.tsx                 # Entrada con Tailwind importado
```

---

## 5. Criterios de Aceptación y Verificación

Para certificar que el resultado coincide fielmente con las referencias visuales de `diseño/` y cumple las reglas de [AGENTS.md](file:///C:/Users/Lenovo/Documents/Petlink/AGENTS.md):

1. **Fidelidad Visual:**
   - La paleta de colores refleja los tonos aprobados (verde bosque, verde institucional oscuro, fondos neutros limpios, badges de estado claros).
   - Tipografía sans-serif limpia y consistente en títulos, subtítulos, etiquetas y metadatos.
   - Disposición, espaciados y jerarquía idénticos a las capturas [Petlink-PaginaPrincipal_1.png](file:///C:/Users/Lenovo/Documents/Petlink/diseño/Petlink-PaginaPrincipal_1.png) a [Petlink-PaginaPrincipal_4.png](file:///C:/Users/Lenovo/Documents/Petlink/diseño/Petlink-PaginaPrincipal_4.png).
2. **Calidad y Arquitectura de Código:**
   - El código se estructura en TypeScript (`.tsx`, `.ts`) con tipos definidos, evitando `any`.
   - Estilizado implementado con Tailwind CSS de manera declarativa, eliminando el CSS monolítico obsoleto.
   - Separación estricta de responsabilidades: ningún componente supera las ~150-200 líneas.
3. **Respeto a Reglas de Backend y Datos:**
   - No se implementan llamadas simuladas a backend que pretendan engañar al usuario sobre una conexión real.
   - Los formularios y modales conservan avisos claros de estado y validación previa antes de que exista integración backend.
   - No se agregan dependencias ajenas no justificadas.
4. **Verificación de Ejecución:**
   - El proyecto compila sin errores TypeScript (`tsc --noEmit`).
   - El servidor de desarrollo de Vite inicia limpiamente (`npm run dev`) y genera el bundle de producción sin fallos (`npm run build`).
