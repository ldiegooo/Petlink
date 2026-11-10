# PETLINK — Guía técnica de MongoDB para Antigravity

**Sprint 1 · Línea base de implementación · Noviembre de 2026**

## 1. Propósito

Este documento describe el estado actual de la base de datos MongoDB de PETLINK y establece las instrucciones para integrarla con el backend sin alterar las decisiones aprobadas por el equipo.

La base de datos es `petlink_mongo`. Actualmente contiene cinco colecciones. Las tres colecciones originales se conservaron y se añadieron dos colecciones nuevas.

**Importante:** este documento no sustituye al ERS. Ante cualquier diferencia, prevalece el ERS definitivo proporcionado por el equipo. No inventar requisitos ni convertir decisiones pendientes en reglas definitivas.

## 2. Estado verificado de la base de datos

Las cinco colecciones existen y todas pasaron la validación de MongoDB con los siguientes resultados:

- `valid: true`
- `repaired: false`
- Sin advertencias ni errores.
- `nInvalidDocuments: 0`
- `nNonCompliantDocuments: 0`
- Todos los índices reportados como válidos.

| Colección | Índices actuales (incluido `_id_`) | Documentos comprobados |
|---|---:|---:|
| `reportes_mascotas` | 4 | 0 |
| `avistamientos` | 5 | 0 |
| `reportes_maltrato` | 4 | 0 |
| `intervenciones_rescate` | 5 | 0 |
| `denuncias_retiro_indebido` | 4 | 0 |
| **Total** | **22** | **0** |

Los conteos en cero corresponden al estado observado durante la validación. No insertar datos ficticios en la base compartida para simular actividad.

## 3. Colecciones y responsabilidad funcional

### 3.1. `reportes_mascotas`

Almacena reportes de mascotas perdidas o encontradas.

**Campos principales del validador actual:**

- `usuarioId`
- `tipoReporte`
- `mascota`
- `fechaEvento`
- `ubicacion`
- `estadoCaso`
- `estadoPublicacion`
- `creadoEn`
- `actualizadoEn`
- `versionEsquema`

**Estados separados:**

`estadoCaso`:
- `PERDIDA`
- `ENCONTRADA`
- `BAJO_RESGUARDO`
- `REUNIDA_CON_SU_FAMILIA`

`estadoPublicacion`:
- `ACTIVO`
- `INACTIVO`
- `CERRADO_POR_USUARIO`
- `CERRADO_POR_ADMINISTRACION`

No confundir `tipoReporte` (tipo original del reporte) con `estadoCaso` (situación actual de la mascota).

**Índices actuales:**

- `_id_`
- `ubicacion_2dsphere`
- `usuarioId_1_creadoEn_-1`
- `tipoReporte_1_estadoCaso_1_estadoPublicacion_1_fechaEvento_-1`

**Observaciones técnicas:**

- El validador actual contiene `versionEsquema`, pero debe comprobarse su obligatoriedad antes de modificarlo.
- El historial completo de cambios de estado requerido por el RNF-10 debe implementarse y verificarse.
- Las consultas por características físicas deben revisarse durante la implementación para determinar si requieren índices adicionales.
- El backend debe proteger los timestamps y controlar quién puede editar el reporte.

### 3.2. `avistamientos`

Almacena avistamientos asociados obligatoriamente a un reporte de mascota activo.

**Campos principales:**

- `reporteId`: obligatorio, BSON `ObjectId`.
- `usuarioId`
- `observacion`
- `caracteristicasObservadas` (opcional).
- `ubicacion`
- `eventDate`: obligatorio, BSON `Date`; fecha y hora declaradas por el usuario.
- `capturedAt`: obligatorio, BSON `Date`; momento en que el servidor recibe el avistamiento.
- `evidencia`: arreglo con al menos un elemento según el validador actual.
- `estadoRevision`
- `revisadoPor`
- `fechaRevision`
- `observacionesRevision`
- `creadoEn`
- `versionEsquema`

**Estados de revisión permitidos:**

- `PENDIENTE`
- `VALIDADO`
- `DESCARTADO`

**Distinción temporal obligatoria:**

- `eventDate`: fecha declarada del evento.
- `capturedAt`: momento de recepción por el servidor.
- `creadoEn`: creación del documento en el sistema.

`capturedAt` y `creadoEn` deben generarse en el servidor y no aceptar valores confiables enviados por el cliente.

El backend debe comprobar que `reporteId` exista y que el reporte esté activo antes de registrar el avistamiento. El validador JSON Schema de MongoDB no comprueba por sí solo relaciones entre colecciones.

**Índices actuales:**

- `_id_`
- `ubicacion_2dsphere`
- `reporteId_1_capturedAt_-1`
- `usuarioId_1_capturedAt_-1`
- `estadoRevision_1_capturedAt_-1`

La validación de un avistamiento no modifica automáticamente el estado del reporte ni demuestra una reunificación.

### 3.3. `reportes_maltrato`

Almacena reportes de posible maltrato, abandono, agresión o falta de cuidados.

Esta colección es independiente de las denuncias por posible retiro o traslado indebido de mascotas.

**Campos principales observados en el validador:**

- `usuarioId`
- `descripcion`
- `tipoSituacion` (opcional en el validador actual).
- `ubicacion`
- `fechaReporte`
- `evidencias`
- `estadoRevision`
- `moderacion`
- `creadoEn`
- `actualizadoEn`
- `versionEsquema`

**Estados:**

- `PENDIENTE`
- `EN_REVISION`
- `ATENDIDO`
- `DESCARTADO`

**Índices actuales:**

- `_id_`
- `ubicacion_2dsphere`
- `estadoRevision_1_fechaReporte_-1`
- `usuarioId_1_creadoEn_-1`

### 3.4. `intervenciones_rescate`

Almacena intervenciones de rescate ordinarias y registros posteriores a una emergencia.

Una intervención es un documento independiente.

**Campos definidos en el validador creado:**

- `reporteId`
- `intervencionOrigenId` (ObjectId o null).
- `modalidad`: `INDEPENDIENTE`, `COLABORACION`, `REFUGIO`.
- `tipoRegistro`: `ORDINARIO`, `POSTERIOR_EMERGENCIA`.
- `responsableId`
- `refugioId` (string o null).
- `rescatistas` (máximo dos elementos).
- `invitaciones`
- `sustituciones`
- `estado`
- `descripcion`
- `resultado`
- `motivoCancelacion`
- `fechaEvento`
- `motivoRegistroPosterior`
- `evidencias`
- `historial`
- `creadoEn`
- `actualizadoEn`
- `versionEsquema`

**Estados:**

- `ACTIVA`
- `CERRADA_CON_EXITO`
- `CERRADA_SIN_EXITO`
- `CANCELADA`

**Reglas de negocio acordadas:**

1. La cancelación solo se permite antes de comenzar actividades.
2. Solo el responsable puede cerrar la intervención.
3. Una intervención cerrada con éxito o sin éxito requiere un `resultado`.
4. Una cancelación requiere `motivoCancelacion`.
5. Un registro posterior a una emergencia puede crearse directamente con estado final, sin simular un paso por `ACTIVA`.
6. El registro posterior debe contener fecha y hora declaradas del evento, identidad del rescatista, reporte relacionado, descripción y evidencias.
7. Se permite un máximo de dos rescatistas por intervención.
8. El responsable debe formar parte de los participantes.
9. Las invitaciones no cuentan como participantes hasta ser aceptadas.
10. Las sustituciones deben conservar quién sale, quién entra, quién autoriza, la fecha y el motivo.
11. El cierre sin éxito libera participantes y no cierra el reporte.
12. El cierre exitoso tampoco equivale por sí mismo a una reunificación.
13. Una intervención independiente puede solicitar apoyo a un refugio. Si se acepta, se registra una intervención `REFUGIO` separada, relacionada mediante `intervencionOrigenId`, sin sustituir automáticamente la independiente.
14. Se permiten intervenciones simultáneas de distintos refugios en un mismo reporte, respetando el máximo de dos rescatistas por refugio y reporte.

**Índices actuales:**

- `_id_`
- `reporteId_1_estado_1_creadoEn_-1`
- `responsableId_1_creadoEn_-1`
- `refugioId_1_estado_1_creadoEn_-1`
- `intervencionOrigenId_1`

**Validaciones que requieren backend:**

- Coherencia entre modalidad y `refugioId`.
- Responsable incluido en los participantes.
- Máximo de dos participantes activos por intervención.
- Límites por refugio y reporte.
- Aceptación de invitaciones.
- Autorización de sustituciones.
- Transiciones válidas de estado.
- Obligación condicional de resultado, motivo, fecha y evidencias.
- Liberación de participantes al cerrar una intervención.

El validador JSON Schema actual no garantiza por sí solo todas estas condiciones.

### 3.5. `denuncias_retiro_indebido`

Colección separada para las denuncias privadas del RF-30: posibles retiros o traslados sospechosos de una mascota.

No mezclar esta colección con `reportes_maltrato`.

**Campos definidos en el validador creado:**

- `denuncianteId`
- `personaSenalada` (puede incluir `usuarioId` nullable y descripción).
- `descripcion`
- `fechaEvento`
- `ubicacion`
- `evidencias`
- `estadoRecepcion`
- `estadoRevision`
- `estadoResolucion`
- `revision`
- `creadoEn`
- `actualizadoEn`
- `versionEsquema`

**Estados de recepción y revisión creados:**

`estadoRecepcion`:
- `RECIBIDA`

`estadoRevision`:
- `PENDIENTE`
- `EN_REVISION`

**Precaución sobre resolución:**

El catálogo `SIN_RESOLVER`, `PROCEDENTE`, `NO_PROCEDENTE` fue una propuesta técnica inicial, no una decisión definitiva del ERS. Confirmar con el equipo antes de usarlo como catálogo funcional definitivo o exponerlo en la API.

**Privacidad:**

- El contenido y las evidencias son accesibles únicamente a personal autorizado.
- El denunciante puede consultar el estado, pero no los datos sensibles de terceros ni los detalles reservados.
- La persona señalada puede no tener una cuenta PETLINK.
- El ERS deja pendiente qué perfiles administrativos pueden dictaminar estas denuncias. No asumir permisos definitivos.

**Índices actuales:**

- `_id_`
- `ubicacion_2dsphere`
- `denuncianteId_1_creadoEn_-1`
- `estadoRevision_1_creadoEn_-1`

## 4. Reglas transversales para NestJS

1. Utilizar la identidad autenticada de Supabase/JWT. No confiar en `usuarioId`, `responsableId` o identificadores de actor enviados por el cliente sin autorización.
2. Aplicar autorización por rol, verificación de rescatista, afiliación vigente y permisos del refugio según corresponda.
3. Generar en el servidor los timestamps de recepción y creación. Rechazar o ignorar timestamps de servidor enviados por el cliente.
4. Mantener historial de cambios de estado y acciones relevantes, con marcas temporales generadas por el servidor.
5. No permitir que un avistamiento cambie automáticamente el estado del reporte.
6. No declarar reunificación por un avistamiento ni por el cierre de una intervención. Aplicar la confirmación de entrega/familia definida en el ERS.
7. Mantener protegidas la ubicación precisa y la identidad del informante. Exponer solo ubicaciones aproximadas en vistas públicas, según permisos.
8. Aplicar deduplicación y límites de frecuencia a las notificaciones cuando se implemente RF-15/RNF-12. Los parámetros concretos siguen pendientes.
9. Validar referencias entre PostgreSQL y MongoDB en la capa de aplicación. No existen claves foráneas relacionales entre ambos motores.
10. Restringir las operaciones administrativas y registrar quién ejecuta cada revisión o cambio.

## 5. Decisiones del ERS que siguen pendientes

No resolver mediante código ni documentar como aprobadas las siguientes decisiones:

- Autoridad que valida avistamientos.
- Perfiles administrativos facultados para dictaminar denuncias de retiro o traslado indebido.
- Plazo adicional después del aviso de confirmación de reportes a los 90 días.
- Plazo máximo para registrar una intervención posterior a una emergencia.
- Límites de frecuencia de notificaciones.
- Si el radio de 3 km será ajustable por el usuario.
- Reintento tras cancelación de adopción.
- Umbral de confianza de IA.
- Parámetros de pruebas de rendimiento y disponibilidad.
- Participación del adoptante en seguimiento posterior.

## 6. Instrucciones de trabajo para Antigravity

### 6.1. Antes de modificar

1. Inspeccionar la configuración real de MongoDB y los validadores vigentes mediante `getCollectionInfos()`.
2. Inspeccionar los índices mediante `getIndexes()`.
3. Comparar el estado real con este documento y el ERS definitivo.
4. No asumir que un ejemplo o documento de respaldo refleja el estado actual de la base.

### 6.2. Restricciones

- No ejecutar `dropDatabase`, `drop`, `dropIndexes` ni recrear colecciones existentes.
- No reemplazar validadores completos sin preservar las reglas actuales.
- No eliminar ni renombrar campos existentes sin autorización expresa.
- No insertar documentos ficticios o datos de demostración en la base compartida.
- No modificar el ERS ni tomar decisiones sobre puntos pendientes.
- No añadir colecciones o tecnologías sin justificarlas y solicitar aprobación.
- No almacenar secretos en el repositorio ni imprimirlos en logs.
- No considerar que un validador MongoDB sustituye la autorización o la lógica de negocio del backend.

### 6.3. Entrega técnica esperada

- Integración de la conexión MongoDB en NestJS mediante la configuración acordada por el proyecto.
- Modelos y esquemas de aplicación coherentes con los validadores vigentes.
- Servicios y validaciones de negocio para las operaciones que entren en el alcance del sprint.
- Manejo seguro de variables de entorno.
- Pruebas de validación y autorización sin insertar datos ficticios en la base compartida.
- Documentación de cualquier discrepancia detectada, sin corregirla unilateralmente.

## 7. Comandos de verificación

Seleccionar la base:

```javascript
use petlink_mongo
```

Listar colecciones:

```javascript
db.getCollectionNames()
```

Inspeccionar índices:

```javascript
db.reportes_mascotas.getIndexes()
db.avistamientos.getIndexes()
db.reportes_maltrato.getIndexes()
db.intervenciones_rescate.getIndexes()
db.denuncias_retiro_indebido.getIndexes()
```

Validar colecciones:

```javascript
[
  "reportes_mascotas",
  "avistamientos",
  "reportes_maltrato",
  "intervenciones_rescate",
  "denuncias_retiro_indebido"
].forEach(nombre => {
  print("\n========== " + nombre + " ==========");
  printjson(db.runCommand({ validate: nombre }));
});
```

Contar documentos:

```javascript
[
  "reportes_mascotas",
  "avistamientos",
  "reportes_maltrato",
  "intervenciones_rescate",
  "denuncias_retiro_indebido"
].forEach(nombre => {
  print(nombre + ": " + db.getCollection(nombre).countDocuments({}));
});
```

## 8. Criterio de cierre de esta línea base

La estructura inicial de las cinco colecciones y sus 22 índices fue creada y pasó la validación estructural de MongoDB en el entorno revisado. Al momento de la comprobación, las cinco colecciones tenían cero documentos.

Esto acredita la existencia y validez estructural de la base, pero no acredita todavía pruebas funcionales completas, integridad referencial entre colecciones, autorización, transiciones de estado ni integración terminada con NestJS.

Estas actividades deben verificarse como parte de la implementación del sprint.
