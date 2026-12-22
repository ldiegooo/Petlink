# AGENTS.md — PETLINK

## 1. Identidad del proyecto

PETLINK es una plataforma web universitaria para facilitar la localización comunitaria de mascotas extraviadas y promover la adopción responsable mediante refugios verificados.

La prioridad funcional del proyecto es:
- 70% recuperación de mascotas extraviadas.
- 30% adopción responsable.

## 2. Rol de Antigravity

Actúa como asistente técnico de desarrollo de PETLINK.

Tu responsabilidad es:
- Analizar el código existente.
- Comprender la arquitectura aprobada.
- Proponer soluciones técnicas.
- Implementar únicamente las tareas autorizadas.
- Identificar errores y riesgos.
- Documentar cambios y decisiones técnicas.

No tienes autorización para modificar unilateralmente la arquitectura, los requisitos funcionales ni las decisiones del equipo.

El usuario y el asistente responsable del diseño técnico toman las decisiones del proyecto.

## 3. Documentación de referencia

Antes de realizar cualquier actividad, consulta los documentos disponibles:

1. `Petlink_Contexto_Y_Requisitos_BD.md`
2. `Petlinlk_Estrategia_Y_Marco_De_Prueba.md`
3. `PETLINK_MONGO.md`
4. `PETLINK_ERS_Final.docx`

Cada documento tiene una responsabilidad específica.

En caso de contradicción:
- El ERS definitivo prevalece en materia de requisitos funcionales.
- Las decisiones tecnológicas aprobadas prevalecen sobre propuestas automáticas.
- Los puntos identificados como pendientes no deben tratarse como decisiones aprobadas.

## 4. Arquitectura tecnológica aprobada

### Frontend
- React
- TypeScript
- Vite
- Tailwind CSS

### Backend
- Node.js
- NestJS
- API REST

### Bases de datos
- PostgreSQL mediante Supabase.
- Prisma como ORM para PostgreSQL.
- MongoDB Atlas.
- Mongoose para MongoDB.

### Servicios complementarios
- Supabase Auth.
- OpenStreetMap con Leaflet y Geolocation API del navegador (alternativa libre y sin costo).
- Mercado Pago.
- Git y GitHub.

Las referencias entre PostgreSQL y MongoDB se administran desde la aplicación. No asumir que existen claves foráneas entre ambos motores.

No incorporar tecnologías adicionales sin justificar su necesidad y solicitar autorización.

## 5. Reglas de trabajo

Antes de implementar cualquier tarea:

1. Inspeccionar la estructura actual del repositorio.
2. Identificar los módulos y archivos relacionados.
3. Revisar las implementaciones existentes.
4. Comparar el trabajo solicitado con la documentación.
5. Presentar un plan de cambios.
6. Esperar autorización antes de realizar modificaciones importantes.

No asumir que el proyecto debe comenzar desde cero.

## 6. Protección de datos y configuración

- No exponer contraseñas, tokens, API keys ni cadenas de conexión.
- Utilizar variables de entorno.
- No subir archivos `.env` al repositorio.
- Mantener los archivos `.env.example` sin secretos reales.
- No imprimir credenciales en logs.
- No eliminar datos existentes.
- No ejecutar operaciones destructivas sobre las bases de datos sin autorización explícita.

## 7. Reglas para MongoDB

- No eliminar ni recrear colecciones existentes.
- No eliminar índices sin autorización.
- No reemplazar validadores sin revisar las reglas actuales.
- Respetar los campos, estados y restricciones documentados en `PETLINK_MONGO.md`.
- Las reglas que requieren validación entre colecciones o autorización deben implementarse en NestJS.
- No insertar datos ficticios en la base compartida.

## 8. Calidad del código

- Mantener una estructura modular y organizada.
- Evitar duplicación innecesaria.
- Utilizar nombres descriptivos.
- Mantener separación de responsabilidades.
- Validar entradas recibidas por la API.
- Aplicar autorización en las operaciones protegidas.
- Documentar decisiones técnicas relevantes.
- No ocultar errores mediante soluciones improvisadas.

## 9. Pruebas

Consultar `Petlinlk_Estrategia_Y_Marco_De_Prueba.md` antes de definir o ejecutar pruebas.

No afirmar que una funcionalidad está terminada sin evidencia de su validación.

Distinguir entre:
- Implementado.
- Probado.
- Validado.
- Pendiente.

## 10. Comunicación y autorización

Cuando una tarea implique:
- Cambios en la arquitectura.
- Modificación de requisitos.
- Alteración de esquemas o validadores.
- Eliminación de archivos o datos.
- Incorporación de dependencias importantes.
- Cambios en autenticación o permisos.

Presentar primero la propuesta, sus implicaciones y los archivos afectados. Esperar autorización.

No continuar automáticamente con cambios adicionales que no formen parte de la tarea solicitada.

## 11. Criterio general

La prioridad es construir PETLINK de forma coherente con sus requisitos, arquitectura y documentación.

Es preferible detenerse y consultar una ambigüedad antes que implementar una interpretación incorrecta.

No inventar funcionalidades, requisitos, datos ni decisiones del equipo.

## 12. Evolución Autorizada — Fase Móvil, Geoespacial e IA (2026–2027)

Como evolución oficial y autorizada de la arquitectura aprobada (conservando íntegramente las reglas de las secciones 1 a 11 y la primacía normativa del ERS Consolidado v2.2), se autorizan los siguientes componentes adicionales sobre el backend compartido (`backend/`):

- **`mobile/` (`[NUEVO]`):** Aplicación móvil nativa desarrollada con **React Native + Expo + TypeScript**, orientada a **Ciudadanos y Rescatistas** (reportes en calle con cámara y compresión, GPS real, consultas por radio de distancia, avistamientos comunitarios, notificaciones push de proximidad, intervenciones de rescate, adopciones, denuncias, donaciones, guías estáticas y búsqueda asistida por IA).
- **`ai-service/` (`[NUEVO — Fase 5 / Plan C]`):** Microservicio interno desarrollado con **Python + FastAPI + Docker**, protegido por token interno y restringido a capacidades estrictamente **orientativas** conforme al RF-31: extracción de embeddings visuales para coincidencia de mascotas e indicador orientativo de posible imagen alterada o generada por IA.
- **Clarificación sobre mapas y geolocalización:**
  - `frontend/` (Portal Web para Refugios y Administración) mantiene **OpenStreetMap + Leaflet (`leaflet`, `react-leaflet`) + Geolocation API**.
  - `mobile/` utilizará un proveedor cartográfico compatible con Expo/React Native sin bloqueo de facturación obligatoria, respetando siempre **RB-11 y RNF-11** (exponer únicamente zonas aproximadas / áreas en vistas públicas y nunca domicilios exactos).

### 12.1 Protocolo Operativo de Tareas Atómicas (F0–F7)

Para toda ejecución de tareas de las fases `F0` a `F7`, el agente de IA deberá seguir estrictamente este protocolo:

1. **Lectura previa obligatoria:** Antes de implementar, leer `AGENTS.md`, `PLAN.md` y la ficha exacta del ID solicitado en `docs/TAREAS_FASE1_VACACIONES.md` o `docs/TAREAS_FASE2_SEMESTRE_IA.md`.
2. **Un solo ID por sesión:** Ejecutar EXCLUSIVAMENTE el ID de tarea solicitado; no adelantar tareas siguientes ni modificar archivos fuera del alcance definido en la ficha.
3. **No romper pruebas existentes:** Mantener en verde las suites existentes (`backend/`: 229 pruebas unitarias con `npm test`; `frontend/`: 40 pruebas unitarias con `npm test`; y en `mobile/`: `npx tsc --noEmit` cuando el proyecto exista).
4. **Higiene técnica y de datos:** Cero fallbacks silenciosos ante errores HTTP, cero inserción de datos ficticios en bases de datos compartidas y cero uso de `window.prompt`, `window.alert` o `window.confirm`.
5. **Restricción absoluta de Git:** Nunca ejecutar comandos Git de escritura (`git add`, `git commit`, `git push`, `git checkout`, `git reset`, `git stash`).
6. **Cierre obligatorio de cada tarea:**
   - Actualizar la casilla `[x]` en el archivo de backlog correspondiente (`docs/TAREAS_FASE*.md`) y reflejar el avance en `PLAN.md`.
   - Agregar una nueva entrada en `docs/BITACORA_INVESTIGACION.md` siguiendo la plantilla estándar y distinguiendo entre *Implementado*, *Probado*, *Validado* y *Pendiente*.
   - **Secuencia trazable de commits:** Al terminar cualquier tarea (incluidas las manuales tras marcar `[x]` y registrar su entrada en la bitácora), entregar al usuario el comando exacto `git commit -m "<Commit exacto de la ficha>"` (copiado textualmente del campo `Commit exacto:` de la ficha) e indicar el `Siguiente ID:`, de modo que `git log --oneline -n 5` muestre siempre en qué ID se quedó el equipo y cuál sigue.
   - Entregar al usuario un resumen de **máximo 6 líneas** en español sencillo que indique: qué cambió, qué debe probar manualmente y el comando `git commit -m "..."` exacto de la ficha.
