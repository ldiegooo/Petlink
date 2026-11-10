# PETLINK — prototipo React + Vite

## Ejecutar localmente en Windows
1. Abre una terminal. Si PowerShell bloquea `npm.ps1`, usa los comandos `npm.cmd` de abajo.
2. Ejecuta `npm.cmd install`.
3. Ejecuta `npm.cmd run dev`.
4. Abre la dirección que muestre Vite, normalmente `http://localhost:5173/`.
5. Para detenerlo, vuelve a la terminal y pulsa `Ctrl+C`.

## Estructura
- `src/App.jsx`: interfaz, reportes de demostración, filtros y formularios visuales.
- `src/styles.css`: diseño responsive.
- `src/main.jsx`: punto de entrada de React.

## Enfoque actual
La página prioriza la recuperación de mascotas: reportar una mascota perdida, reportar una encontrada, registrar un avistamiento, explorar reportes y ver una demostración visual de alertas de posibles coincidencias. La adopción permanece como sección secundaria.

## Importante: prototipo visual
Los reportes son ficticios. Los formularios no guardan ni envían información; las alertas no son reales y no se ejecuta análisis de imágenes con IA. La versión funcional requerirá API backend, persistencia, controles de privacidad y un componente de comparación visual validado. La IA debe sugerir posibles coincidencias, no confirmar identidades automáticamente.

## Arquitectura prevista
React → API backend (por ejemplo Node.js + Express) → PostgreSQL (usuarios/roles, refugios y verificación, mascotas, solicitudes y donaciones/resultados) y MongoDB (reportes perdidos/encontrados, características, ubicación aproximada, fechas y estado). Esta división es una propuesta de arquitectura; el ERS contempla las funcionalidades, pero no impone explícitamente estos motores.
