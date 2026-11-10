# PETLINK --- Estrategia y marco de pruebas

**Fuente funcional:** ERS 2.2\
**Relacionado con:** `PETLINK_CONTEXTO_Y_REQUISITOS_BD.md` y
`PETLINK_AUDITORIA_Y_ACTUALIZACION_BD.md`\
**Estado:** estrategia propuesta. Verificar compatibilidad de
herramientas con el repositorio antes de instalarlas.

## 1. Objetivo y principios

Definir cómo comprobar esquema, migraciones, integridad, permisos,
privacidad y comportamiento de persistencia. Una migración exitosa no
demuestra por sí sola conformidad.

Principios: - Diseñar pruebas antes de modificar. - Probar estado actual
como línea base cuando sea posible. - Usar entornos aislados y datos
sintéticos/anonimizados. - No ejecutar limpieza contra producción. -
Cubrir casos positivos, negativos, límites y concurrencia. - Probar
autorización en backend y base de datos cuando corresponda. - Registrar
comando, entorno, versión, fecha, resultado y evidencia. - No marcar
como aprobado un requisito bloqueado por una decisión pendiente.

## 2. Herramientas propuestas

  -----------------------------------------------------------------------
  Área                    Herramienta candidata   Uso
  ----------------------- ----------------------- -----------------------
  PostgreSQL              pgTAP                   Pruebas SQL de
                                                  estructura,
                                                  restricciones,
                                                  funciones y permisos

  Prisma                  Prisma Migrate /        Migraciones y pruebas
                          cliente                 de esquema

  MongoDB                 Driver Node.js /        Documentos,
                          Mongoose                validadores, índices y
                                                  operaciones

  Backend                 Jest                    Unitarias e integración

  API NestJS              Supertest               Endpoints,
                                                  autenticación y
                                                  autorización

  Integración             PostgreSQL y MongoDB    Flujos que usan ambos
                          aislados                motores
  -----------------------------------------------------------------------

Primero inspeccionar `package.json`, lockfile y configuración actual. No
instalar todo automáticamente ni cambiar el runner existente sin
justificarlo. Las pruebas específicas de MongoDB deben ejecutarse contra
un MongoDB real de prueba, no solo mocks.

## 3. Entornos

Separar desarrollo, pruebas automatizadas, integración y producción.
Usar variables y credenciales independientes, mínimo privilegio y datos
sintéticos. No incluir secretos en Git, logs o reportes. Antes de cada
suite comprobar host/nombre de la base de pruebas. Producción queda
excluida de pruebas destructivas.

## 4. Niveles

1.  **Esquema:** tablas/colecciones, campos, tipos, enums, índices,
    validadores y restricciones.
2.  **Unitarias:** servicios y funciones aisladas; no sustituyen pruebas
    con motores reales.
3.  **Integración:** NestJS + Prisma/PostgreSQL + Mongoose/MongoDB,
    errores, fechas e IDs.
4.  **API:** endpoints, autenticación, autorización, validación y
    privacidad.
5.  **Migración:** aplicación, transformación, conservación,
    idempotencia y recuperación.
6.  **Seguridad:** mínimo privilegio, RLS/grants, aislamiento y
    protección de datos.
7.  **Rendimiento:** consultas e índices con carga y datos
    representativos.

## 5. Casos mínimos funcionales

### Usuarios y roles

-   Alta con nombre y correo válidos; rechazar duplicidad conforme al
    diseño de identidad.
-   Confirmar que contraseña no se almacena en tablas PETLINK.
-   Teléfono/foto opcionales; INE no requerido en registro general.
-   Solo roles globales `USUARIO`, `RESCATISTA`, `ADMINISTRADOR`;
    `COLABORADOR` no es rol global.
-   Responsable Principal es cargo de refugio, no rol global.
-   Bloquear operaciones administrativas a usuarios no autorizados.

### Refugios

-   Usuario autenticado puede solicitar registro sin ser RESCATISTA.
-   Refugio no verificado no se muestra como verificado ni habilita
    adopciones/donaciones.
-   Documentos sensibles no son públicos.
-   Cambios críticos siguen revisión administrativa.
-   Transferencia de responsable requiere solicitud, aceptación y
    aprobación; conserva historial.
-   Suspensión/pérdida de verificación aplica restricciones sin borrar
    historial ni solicitudes pendientes.

### Rescatistas y afiliaciones

-   Solicitud contiene campos definidos y protege referencia al INE.
-   Aprobación administrativa concede rol según flujo.
-   Suspensión no equivale a revocación definitiva.
-   Revocación definitiva conserva cuenta como USUARIO salvo bloqueo
    independiente y no permite reaplicar.
-   Afiliación se aprueba por refugio individualmente.
-   Rechazo conserva motivo y permite reintento después de 30 días.
-   Revocación no afecta otras afiliaciones ni rol global;
    intervenciones activas se reasignan.

### Reportes

-   Usuario registrado crea reporte perdido/encontrado.
-   Creador edita original; rescatista autorizado agrega seguimiento sin
    alterar original.
-   Separar estado del caso (`PERDIDA`, `ENCONTRADA`, `BAJO_RESGUARDO`,
    `REUNIDA_CON_SU_FAMILIA`) de condición de publicación (`ACTIVO`,
    `INACTIVO`, `CERRADO_POR_USUARIO`, `CERRADO_POR_ADMINISTRACION`).
-   Inactividad por falta de confirmación no equivale a reunificación.
-   Reporte con rescate activo permanece público.
-   Reunificación requiere confirmación de familia/entrega conforme a la
    regla aprobada.

### Fechas y avistamientos

-   `eventDate` es fecha declarada por usuario.
-   `capturedAt` lo genera el servidor al recibir avistamiento; rechazar
    confianza en valor impuesto por cliente.
-   `createdAt` registra creación de entidad.
-   Avistamiento asociado a reporte válido; conservar informante para
    auditoría.
-   Ubicación precisa no aparece en respuesta pública.
-   Estados `PENDIENTE`, `VALIDADO`, `DESCARTADO` diferenciados.
-   Validar avistamiento no cambia estado de reporte.
-   Ausencia de EXIF no equivale automáticamente a rechazo.
-   Probar coordenadas válidas e inválidas.

**Bloqueado:** autoridad de validación de avistamientos pendiente de
aprobación.

### Intervenciones

-   Rescate independiente individual.
-   Colaboración independiente exige invitación y aceptación.
-   Intervención de refugio requiere afiliación/autorización.
-   Rechazar tercer rescatista por intervención.
-   Rechazar más de dos rescatistas del mismo refugio por reporte.
-   Permitir refugios distintos en el mismo reporte.
-   Sustitución requiere autorización e historial.
-   Cierre sin éxito libera participantes y mantiene reporte activo.
-   Rol RESCATISTA no concede derecho a entrar a propiedad privada ni
    retirar/retener mascotas.

### Denuncias

-   Usuario registrado denuncia incluso a persona no miembro.
-   Contenido/evidencias solo para personal autorizado.
-   Denunciante ve estados generales, no datos sensibles de terceros.
-   Denuncia no sanciona automáticamente.
-   Conservar evidencia, decisión, motivo e historial.

**Bloqueado:** definición de personal administrativo autorizado
pendiente.

### Adopciones

-   Ficha contempla energía, sociabilidad, niños, entrenamiento,
    manipulación, compatibilidad departamento/patio y datos de
    salud/cuidados.
-   Estados: `PENDIENTE`, `EN_REVISION`, `APROBADA`, `RECHAZADA`,
    `CANCELADA`.
-   Solicitud privada para refugio responsable.
-   Refugio no verificado no publica adopciones.
-   Probar duplicidad sin asumir política definitiva de reintento tras
    cancelación.

**Bloqueado:** política de reintento tras cancelación pendiente.

### Donaciones

-   Solo refugios verificados reciben donaciones.
-   Respuesta del navegador no marca éxito.
-   Webhook verificado en servidor.
-   Webhooks duplicados no duplican efectos.
-   No almacenar tarjeta/CVV.
-   Probar estados aprobados, rechazados, pendientes y eventos repetidos
    según integración.

### IA

-   Resultado solo orientativo.
-   No confirma reunificación, no rechaza definitivamente evidencia y no
    sanciona.
-   Radio inicial de 3 km no impide registro/consulta fuera del radio.

**Bloqueado:** umbral IA y radio configurable pendientes.

## 6. Pruebas específicas por motor

### PostgreSQL

Verificar PK/FK, `NOT NULL`, `UNIQUE`, `CHECK`, enums, índices, reglas
referenciales, transacciones, RLS/grants, relación con Supabase Auth,
concurrencia en afiliaciones/solicitudes/estados y coherencia entre
Prisma y esquema real. Probar RLS con identidades de prueba no
privilegiadas, no solo con administrador.

### MongoDB

Verificar validadores/tipos BSON, campos requeridos, referencias,
índices `2dsphere`, consultas geoespaciales, índices compuestos según
consultas, actualizaciones atómicas, historial, scripts idempotentes y
documentos antiguos incompletos. No asumir que Mongoose valida
escrituras realizadas por otros clientes/procesos.

### Integración entre motores

Probar formato de IDs, referencias cruzadas desde backend, fallos
parciales, reintentos, idempotencia y referencias huérfanas. No afirmar
atomicidad distribuida entre PostgreSQL y MongoDB sin mecanismo
explícito.

## 7. Rendimiento y disponibilidad

**RNF-06:** objetivo 95 % de búsquedas ≤ 3 segundos, bajo condiciones
aún por definir. Antes de medir, acordar volumen/distribución de datos,
consultas, concurrencia, infraestructura/región, red, alcance del tiempo
medido, duración y repeticiones. Reportar p50/p95/p99 si es posible. No
declarar cumplimiento antes de aprobar condiciones.

**RNF-07:** objetivo 99 % de disponibilidad mensual excluyendo
mantenimiento programado. Definir ventana, indisponibilidad,
componentes, fuente de métricas y exclusiones. Una prueba local puntual
no demuestra disponibilidad mensual.

## 8. Pruebas de migración y recuperación

Antes: respaldo, restauración de prueba, conteos/metadatos de origen,
detección de duplicados/nulos/huérfanos/documentos inválidos y
confirmación de entorno.

Después: aplicar en entorno de prueba, verificar esquema destino,
comparar conteos y transformaciones, validar invariantes, ejecutar
regresión y comprobar compatibilidad. Documentar reversión/recuperación.
No usar rollback automático si elimina datos nuevos posteriores a la
migración; considerar restauración o migración compensatoria.

## 9. Matriz de trazabilidad

Antigravity debe construir matriz con IDs exactos de la ERS 2.2; no
inventar números.

  --------------------------------------------------------------------------------------------------------------------------------------
  Requisito ERS Componente             Caso de     Tipo                                                     Resultado        Estado
  (RF/RNF/RB)                          prueba                                                               esperado         
  ------------- ---------------------- ----------- -------------------------------------------------------- ---------------- -----------
  ID exacto     PostgreSQL/Mongo/API   ID único    Unidad/Integración/API/Migración/Seguridad/Rendimiento   Comportamiento   Pendiente
                                                                                                            verificable      

  --------------------------------------------------------------------------------------------------------------------------------------

Estados: pendiente de diseñar, bloqueado por decisión pendiente, listo
para ejecutar, aprobado, fallido o no aplicable (justificar).

Cada caso debe indicar ID, requisitos, precondiciones, datos sintéticos,
pasos, resultado esperado/obtenido, evidencia, entorno/versión, fecha y
estado.

## 10. Criterios de aceptación

Una actualización se acepta cuando: 1. Esquema coincide con diseño
aprobado. 2. Migraciones terminan correctamente en entorno objetivo. 3.
No hay pérdida/corrupción no autorizada. 4. Restricciones, índices y
validadores funcionan. 5. Permisos y privacidad pasan pruebas. 6.
Integración y regresión pasan. 7. Pendientes siguen identificados, no
asumidos. 8. Respaldo es recuperable. 9. Matriz de trazabilidad está
actualizada. 10. Fallos conocidos están documentados y aceptados
explícitamente.

## 11. Entregables

Plan de pruebas, catálogo de casos, matriz ERS-pruebas, datos
sintéticos, scripts/configuración, resultados, defectos, evidencia de
respaldo/restauración y lista de pendientes.

## 12. Instrucción inicial a Antigravity

Diseñar plan y matriz a partir de ERS 2.2 y esquema realmente
encontrado. En diagnóstico no instalar herramientas, modificar código,
crear migraciones ni ejecutar pruebas destructivas. Identificar pruebas
de solo lectura/entorno aislado y precondiciones de las demás. Marcar
como bloqueado todo lo que dependa de decisiones pendientes.
