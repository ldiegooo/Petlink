# PETLINK --- Contexto y requisitos para las bases de datos

**Fuente funcional:** ERS 2.2. **Estado:** documento de referencia; no
autoriza cambios por sí mismo.

## 1. Autoridad y alcance

La ERS 2.2 es la fuente de verdad funcional. Este documento consolida
decisiones conocidas para orientar la auditoría de PostgreSQL y MongoDB.
Antigravity debe cotejarlo con la ERS disponible, señalar discrepancias
y no resolver contradicciones ni pendientes por su cuenta. Si no puede
consultar la ERS 2.2, debe solicitarla y no inventar requisitos.

PETLINK es una plataforma comunitaria enfocada principalmente en
recuperar mascotas perdidas/encontradas y reunirlas con sus familias
(prioridad aproximada 70 %); la adopción responsable es el objetivo
complementario (30 %). La página principal da protagonismo al buscador,
con navegación mixta y dirección visual natural.

## 2. Arquitectura tecnológica seleccionada

  Componente             Tecnología
  ---------------------- ---------------------------------------
  Frontend               React, TypeScript, Vite, Tailwind CSS
  Backend/API REST       Node.js, NestJS, TypeScript
  Base relacional        PostgreSQL en Supabase
  ORM                    Prisma
  Base documental        MongoDB Atlas
  ODM                    Mongoose
  Autenticación          Supabase Auth
  Archivos               Supabase Storage
  Mapas                  OpenStreetMap, Leaflet y Geolocation API (libre/gratuito)
  Pagos                  Mercado Pago
  Control de versiones   Git/GitHub

No cambiar tecnologías sin autorización. Inspeccionar versiones y
dependencias reales antes de proponer instalaciones o actualizaciones.

## 3. Responsabilidad de cada base

### PostgreSQL

Persistencia relacional y transaccional: perfiles de usuario y roles,
solicitudes/verificación de rescatistas, refugios, responsables y
afiliaciones, mascotas en adopción, solicitudes de adopción y
donaciones/referencias de pago.

### MongoDB

Persistencia documental y geoespacial: reportes de mascotas,
avistamientos, intervenciones de rescate y denuncias por
retiro/traslado/retención presuntamente indebidos.

Las referencias entre motores se validan desde la aplicación; no son
claves foráneas SQL. Documentar formato/tipo de identificadores,
serialización, validación de referencias y tratamiento de huérfanos. No
renombrar ni convertir identificadores sin revisar datos y código.

## 4. Usuarios y roles

Los únicos roles globales aprobados son `USUARIO`, `RESCATISTA` y
`ADMINISTRADOR`. No existe `COLABORADOR` como rol global. Una persona
utiliza una cuenta.

**Responsable Principal** es un cargo/vinculación dentro de un refugio,
no un rol global. Cualquier usuario autenticado puede solicitar
registrar un refugio; no necesita ser RESCATISTA. Al verificarse el
refugio, el solicitante aceptado puede asumir ese cargo.

El rol RESCATISTA es global y se concede tras verificación
administrativa. Su verificación es independiente de las afiliaciones a
refugios. Un rescatista puede afiliarse a varios refugios, y cada
refugio aprueba su propia afiliación.

### Registro general

-   Nombre obligatorio y correo único obligatorio.
-   Contraseña administrada por Supabase Auth; no guardar contraseñas en
    tablas PETLINK.
-   Teléfono y fotografía opcionales.
-   Verificación de correo para operaciones que la requieran y
    recuperación por email.
-   No solicitar INE, domicilio exacto ni fecha de nacimiento para
    registro general.
-   INE únicamente en el proceso de verificación RESCATISTA.
-   Revisar la relación entre el identificador de Supabase Auth y el
    perfil PETLINK.

## 5. Refugios y afiliaciones

La verificación del refugio considera existencia real,
identidad/contacto del responsable, ubicación/actividades,
documentos/evidencias y prevención de duplicados. Solicitudes
incompletas requieren corrección; sospecha de fraude requiere
investigación; fraude confirmado exige sanción fundamentada y limitada a
implicados.

Perfil público verificado: nombre, descripción, ubicación, contacto,
fotos, actividades e indicador de verificación. Documentos e identidad
sensibles son privados. Cambios ordinarios los edita el responsable;
cambios críticos requieren revisión administrativa.

Responsable Principal: administra perfil, afiliaciones, publicaciones de
adopción e intervenciones del refugio. Rescatista afiliado: participa en
intervenciones autorizadas y consulta datos operativos; no administra
perfil ni miembros.

Transferencia de responsable: solicitud del actual, aceptación del nuevo
y aprobación administrativa; conservar historial y retirar facultades de
gestión al anterior sin eliminar su cuenta.

Suspensión temporal: bloquear nuevas afiliaciones, publicaciones de
adopción y donaciones; intervenciones activas concluyen o se reasignan;
permitir aclaraciones. Pérdida definitiva de verificación: retirar
listado verificado, ocultar temporalmente adopciones, pausar solicitudes
pendientes sin borrarlas, deshabilitar futuras donaciones y conservar
historial. Recuperación temporal puede revisarse; fraude/infracción
grave confirmada puede impedir nueva solicitud.

### Rescatistas

Solicitud de rol: nombre, teléfono, INE, motivo y experiencia opcional.
Administración aprueba/rechaza. Conservar solicitud, estado, evidencia y
referencia protegida al documento. La estructura/retención exacta de
evidencias requiere revisión.

Suspensión durante investigación no es revocación definitiva. Infracción
grave probada puede causar revocación permanente. La cuenta puede
continuar como USUARIO salvo causa independiente de bloqueo. No
reaplicar tras revocación definitiva.

Afiliación: solicitud, aprobación/rechazo motivado por responsable,
retiro voluntario o revocación motivada, historial conservado. Tras
rechazo, reintento después de 30 días. Revocación elimina acceso a
nuevas actividades de ese refugio; intervenciones activas se reasignan;
no afecta otras afiliaciones ni rol global.

## 6. Reportes, avistamientos e intervenciones

Cualquier usuario registrado publica reporte perdido/encontrado. El
creador edita el original; administración modera; rescatista autorizado
agrega avances sin alterar el original.

Estados del caso: `PERDIDA`, `ENCONTRADA` (ubicada), `BAJO_RESGUARDO`,
`REUNIDA_CON_SU_FAMILIA`.

Condición de publicación: `ACTIVO`, `INACTIVO`, `CERRADO_POR_USUARIO`,
`CERRADO_POR_ADMINISTRACION`. A los 90 días se solicita confirmación.
Sin respuesta tras un plazo adicional pendiente, pasa a inactivo y sale
de búsquedas activas; se conserva historial. Inactividad no significa
reunificación. Reactivación posible salvo cierre definitivo por
reunificación o moderación. Reportes con rescate activo siguen públicos.
Otros refugios pueden pedir participar hasta confirmación de
reunificación.

La familia/confirmación de entrega permite registrar reunificación. Un
avistamiento validado no cambia automáticamente el reporte.

### Fechas

Distinguir: - `eventDate`: fecha/hora declarada por usuario sobre el
evento. - `capturedAt`: momento en que el servidor recibe el registro de
avistamiento; lo genera el servidor, no el cliente. - `createdAt`:
momento de creación de la entidad correspondiente.

### Avistamientos

Cualquier usuario registra avistamiento asociado a reporte. Conservar
usuario informante para auditoría aunque sea anónimo públicamente,
observación, ubicación, `capturedAt`, evidencias y estado de validación.
Estados: `PENDIENTE`, `VALIDADO`, `DESCARTADO`. Ubicación precisa
interna; pública aproximada. Ausencia de EXIF no equivale
automáticamente a falsedad. La autoridad que valida avistamientos sigue
pendiente.

### Intervenciones

Modalidades aprobadas: 1. Rescate independiente individual. 2.
Colaboración independiente con invitación y aceptación obligatoria de
otro rescatista. 3. Intervención organizada por refugio, con afiliación
y autoridad del refugio.

Máximo dos rescatistas por intervención y máximo dos del mismo refugio
por reporte. Varios refugios pueden intervenir en un reporte, sin
exclusividad global. Cada integrante de modalidad refugio debe estar
autorizado individualmente; sustitución requiere autorización e
historial. Si un refugio acepta ayudar a un rescatista independiente,
registra su intervención sin invalidar la original. Intervenciones
activas visibles para reducir duplicidades. Cierre sin éxito libera
participantes y mantiene reporte activo. Registro posterior por
emergencia puede justificarse, pero plazo/procedimiento siguen
pendientes.

El rol RESCATISTA no autoriza por sí solo ingresar a propiedad privada,
retirar o retener mascotas. Todas las modalidades siguen las mismas
normas de conducta/supervisión.

### Denuncias

Cualquier usuario registrado puede denunciar sospecha de retiro,
traslado o retención indebida, incluso contra no miembros. Incluir
descripción, fecha, ubicación y evidencia. Contenido privado, accesible
solo a personal administrativo autorizado. Denunciante consulta estado
general (recibida, en revisión, concluida), sin datos sensibles de
terceros. Sospecha no es prueba; investigar antes de sancionar.
Conservar evidencia, decisión, motivos e historial. Autoridad
administrativa específica pendiente.

## 7. Adopciones y donaciones

Fichas de adopción: energía, sociabilidad con personas/animales,
convivencia con niños, entrenamiento, manipulación, compatibilidad
departamento/patio, salud, vacunas, desparasitación, esterilización y
cuidados.

Estados de solicitud: `PENDIENTE`, `EN_REVISION`, `APROBADA`,
`RECHAZADA`, `CANCELADA`. Solicitudes privadas para refugio responsable.
Política de reintento tras cancelación voluntaria pendiente; revisar
restricciones únicas actuales antes de proponer cambios.

Donaciones mediante Mercado Pago y solo para refugios verificados. Éxito
únicamente después de verificar webhook en servidor, no por respuesta
del navegador. No almacenar tarjeta ni CVV. Conservar
referencias/estados necesarios para conciliación sin datos sensibles.
Detalles de webhook/reconciliación requieren definición técnica.

## 8. IA y requisitos no funcionales

IA puede comparar imágenes, rasgos, ubicación y fechas y sugerir
coincidencias/manipulaciones. Es orientativa: no identifica
concluyentemente, no rechaza evidencia por sí sola, no confirma
recuperación ni toma decisiones administrativas. Proximidad inicial
considerada: 3 km; no limita registro/consulta. Radio configurable y
umbral IA pendientes.

RNF-06: objetivo 95 % de búsquedas ≤ 3 s bajo condiciones de prueba por
definir. RNF-07: disponibilidad mensual objetivo 99 %, excluido
mantenimiento programado; método de medición pendiente. RNF-08: dos
últimas versiones estables de Chrome, Edge, Firefox y Safari,
escritorio/móvil. RNF-02: donaciones solo para refugios verificados.

## 9. Decisiones pendientes --- no implementar por inferencia

1.  Autoridad que valida avistamientos.
2.  Personal autorizado para denuncias.
3.  Plazo adicional tras los 90 días sin confirmación.
4.  Plazo/procedimiento de registro posterior por emergencia.
5.  Parámetros de rate limit y deduplicación de notificaciones.
6.  Radio configurable de proximidad.
7.  Reintento de adopción después de cancelación.
8.  Umbral de coincidencia IA.
9.  Metodología RNF-06 y RNF-07.
10. Participación del adoptante en seguimiento postadopción.

Cotejar esta lista con la sección de pendientes de la ERS 2.2 antes de
cerrar auditoría.

## 10. Principios de diseño

-   Integridad referencial y validación de datos.
-   Trazabilidad de acciones relevantes.
-   Privacidad por defecto para INE, denuncias, evidencias y ubicación
    precisa.
-   Mínimo privilegio.
-   Separar estado del caso, revisión, publicación y pago.
-   No inferir reunificación, fraude o aprobación a partir de señales
    insuficientes.
-   Migraciones respaldadas, revisables y reversibles/recuperables.
-   Compatibilidad con API, frontend, Prisma y Mongoose.
-   Decisiones no definidas se reportan como pendientes.

## 11. Entregables esperados

Mapa de requisitos por motor, referencias exactas RF/RNF/RB de la ERS,
discrepancias, pendientes y riesgos. Leer este documento no autoriza
ningún cambio.
