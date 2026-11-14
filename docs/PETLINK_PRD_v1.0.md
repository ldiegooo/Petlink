# PETLINK --- Product Requirements Document (PRD)

**Versión:** 1.0\
**Fecha:** 14 de noviembre de 2026\
**Estado:** Borrador basado en el ERS Consolidado v2.2 y el contexto
proporcionado\
**Producto:** PETLINK --- Plataforma Unificada de Adopción y Reporte de
Extravíos

------------------------------------------------------------------------

## Control del documento

  -----------------------------------------------------------------------
  Elemento                            Descripción
  ----------------------------------- -----------------------------------
  Tipo de documento                   Product Requirements Document (PRD)

  Producto                            PETLINK

  Fuente principal de requisitos      PETLINK --- ERS Consolidado v2.2
                                      (noviembre de 2026)

  Fuente de contexto técnico          AGENTS.md --- PETLINK

  Referencia visual                   Captura de la página principal
                                      proporcionada

  Estado                              Borrador para revisión y aprobación
                                      del equipo
  -----------------------------------------------------------------------

> **Nota de alcance documental:** Este PRD organiza los requisitos del
> producto desde la perspectiva de su propósito, usuarios, capacidades y
> experiencia. No sustituye al ERS. Cuando se requiere precisión
> normativa o técnica, se conserva la referencia al requisito funcional
> (RF), requisito no funcional (RNF) o regla de negocio (RB)
> correspondiente. Los asuntos que el ERS identifica como pendientes se
> mantienen como pendientes y no se presentan como decisiones aprobadas.

# 1. Resumen del producto

PETLINK es una plataforma web universitaria que busca facilitar la
localización comunitaria de mascotas extraviadas y promover la adopción
responsable de animales bajo el cuidado de refugios verificados.

El producto centraliza reportes de mascotas perdidas y encontradas,
avistamientos comunitarios, intervenciones de rescate, publicaciones de
adopción, solicitudes de adopción, donaciones a refugios verificados y
contenido informativo sobre cuidados animales.

La prioridad funcional del producto se distribuye de la siguiente
manera:

-   **70 % --- Recuperación de mascotas extraviadas.**
-   **30 % --- Adopción responsable.**

PETLINK pretende mejorar la organización, comunicación, registro y
supervisión de estas actividades. No sustituye a las autoridades ni
garantiza físicamente la seguridad de los animales.

# 2. Problema y oportunidad

La información sobre mascotas extraviadas, animales encontrados y
adopciones suele difundirse de manera dispersa en redes sociales. Como
consecuencia, las publicaciones pueden perder visibilidad, quedar
desactualizadas o resultar difíciles de localizar para las personas que
necesitan consultarlas.

PETLINK busca responder a esta problemática mediante un espacio
centralizado donde la comunidad pueda:

-   Publicar y consultar reportes de mascotas perdidas o encontradas.
-   Compartir avistamientos relacionados con reportes activos.
-   Consultar información de ubicación con medidas de privacidad.
-   Coordinar y documentar intervenciones de rescate.
-   Consultar mascotas disponibles para adopción en refugios
    verificados.
-   Enviar y gestionar solicitudes de adopción.
-   Apoyar a refugios verificados mediante donaciones.
-   Consultar guías de cuidado animal.

# 3. Visión del producto

Ser una plataforma comunitaria que facilite el encuentro entre mascotas
extraviadas y sus familias, y que complemente ese propósito con
herramientas para la adopción responsable y el apoyo a refugios
verificados.

La experiencia principal debe orientar a las personas hacia la búsqueda,
consulta y publicación de reportes de mascotas. La adopción constituye
una capacidad importante, pero secundaria respecto a la recuperación de
mascotas extraviadas.

# 4. Objetivos del producto

## 4.1 Objetivos principales

1.  Centralizar los reportes de mascotas perdidas y encontradas.
2.  Facilitar la consulta de reportes mediante filtros por especie, zona
    y características físicas.
3.  Permitir que la comunidad registre avistamientos asociados a
    reportes activos.
4.  Proporcionar mecanismos para documentar intervenciones de rescate.
5.  Proteger la información privada de usuarios e informantes y evitar
    la exposición pública de ubicaciones exactas.
6.  Facilitar la publicación y consulta de mascotas disponibles para
    adopción en refugios verificados.
7.  Permitir la gestión de solicitudes de adopción y su seguimiento.
8.  Habilitar donaciones dirigidas exclusivamente a refugios
    verificados.
9.  Proporcionar información estática y orientativa sobre cuidados
    animales.
10. Incorporar asistencia mediante IA para sugerir posibles
    coincidencias, sin delegarle decisiones administrativas o
    conclusiones definitivas.

## 4.2 Indicadores de éxito propuestos

Los siguientes indicadores pueden ayudar al equipo a evaluar el
producto. Son propuestas de medición y **no metas cuantitativas
aprobadas por el ERS**.

-   Número de reportes de mascotas perdidas y encontradas publicados.
-   Porcentaje de reportes con información suficiente para su consulta.
-   Número de avistamientos registrados y revisados.
-   Número de reportes que llegan a reunificación confirmada.
-   Tiempo entre la publicación de un reporte y el primer avistamiento
    registrado.
-   Número de mascotas publicadas por refugios verificados.
-   Número y estado de las solicitudes de adopción.
-   Número de donaciones confirmadas mediante Mercado Pago.
-   Porcentaje de búsquedas que cumplen el objetivo de rendimiento
    definido en el RNF-06.

# 5. Usuarios y actores

PETLINK define tres roles globales de cuenta. Los cargos y afiliaciones
de refugio no constituyen roles globales adicionales.

## 5.1 Usuario (rol global)

Persona registrada en PETLINK mediante Supabase Auth y con correo
electrónico verificado.

Puede:

-   Publicar reportes de mascotas perdidas o encontradas.
-   Consultar reportes y el catálogo de adopción.
-   Registrar avistamientos.
-   Solicitar adopciones.
-   Realizar donaciones a refugios verificados.
-   Solicitar el registro de un refugio.
-   Consultar guías de cuidado.
-   Denunciar posibles situaciones de maltrato.
-   Denunciar posibles retiros indebidos de mascotas.
-   Solicitar la verificación para obtener el rol global de rescatista.

## 5.2 Rescatista (rol global)

Persona que solicitó y obtuvo la verificación de la Administración
Central mediante la información y documentación establecidas en el ERS.

Puede:

-   Participar en rescates independientes individuales.
-   Colaborar con otro rescatista de forma independiente.
-   Participar en intervenciones organizadas por refugios cuando esté
    afiliado y autorizado.
-   Solicitar afiliación a uno o varios refugios.
-   Consultar información operativa de las intervenciones en las que
    participa.

La verificación global como rescatista es independiente de las
afiliaciones a refugios.

## 5.3 Administrador (rol global)

Personal con facultades globales para:

-   Verificar o rechazar refugios.
-   Verificar, suspender o revocar el rol de rescatista conforme al
    procedimiento aplicable.
-   Moderar contenidos.
-   Gestionar suspensiones.
-   Revisar denuncias de maltrato animal.
-   Iniciar la revisión de denuncias por posibles retiros indebidos.
-   Gestionar la supervisión general de la plataforma.

## 5.4 Responsable Principal de un refugio (cargo o vinculación)

Es una cuenta que asume la responsabilidad administrativa de un refugio
verificado. No es un cuarto rol global y no requiere que la persona
tenga previamente el rol global RESCATISTA.

Puede:

-   Modificar la información general del refugio.
-   Gestionar solicitudes de afiliación.
-   Autorizar o revocar rescatistas afiliados.
-   Administrar publicaciones de adopción.
-   Evaluar solicitudes de adopción dirigidas a sus mascotas.
-   Gestionar intervenciones organizadas por el refugio.

## 5.5 Rescatista afiliado

Rescatista globalmente verificado que cuenta con afiliación autorizada a
un refugio.

Puede participar en intervenciones autorizadas por dicho refugio y
consultar la información operativa correspondiente. No puede modificar
el perfil general del refugio ni administrar a otros miembros afiliados.

## 5.6 Servicios externos

  -----------------------------------------------------------------------
  Servicio                            Participación en el producto
  ----------------------------------- -----------------------------------
  Supabase Auth                       Autenticación, verificación de
                                      correo y recuperación de
                                      contraseña.

  OpenStreetMap + Leaflet +           Geolocalización, mapas interactivos
  Geolocation API                     libres y funciones relacionadas con
                                      proximidad (alternativa sin costo).

  Mercado Pago                        Procesamiento de donaciones y
                                      notificación del resultado mediante
                                      webhook.

  Servicio de IA                      Sugerencias orientativas de
                                      coincidencias y detección de
                                      posibles imágenes alteradas o
                                      generadas.
  -----------------------------------------------------------------------

# 6. Alcance del producto

## 6.1 Incluido en la primera versión

La primera versión contempla las capacidades descritas en los requisitos
aprobados del ERS:

-   Registro y gestión de cuentas.
-   Solicitud y verificación de refugios.
-   Gestión de perfiles de refugios.
-   Publicación y consulta de mascotas en adopción.
-   Registro de información médica, conducta y compatibilidad.
-   Solicitudes de adopción y gestión de sus estados.
-   Seguimiento posterior a la adopción registrado por el refugio.
-   Publicación, edición y consulta de reportes de mascotas perdidas o
    encontradas.
-   Notificaciones de proximidad, sujetas a los aspectos parcialmente
    aprobados y pendientes.
-   Inicio y confirmación de donaciones a refugios verificados.
-   Guías de cuidado y recomendaciones informativas.
-   Denuncias de posible maltrato animal y su moderación.
-   Solicitud y verificación del rol global RESCATISTA.
-   Registro y revisión de avistamientos.
-   Gestión de afiliaciones de rescatistas a refugios.
-   Gestión de intervenciones de rescate.
-   Denuncias privadas por posibles retiros indebidos.
-   Asistencia de IA para sugerir posibles coincidencias.
-   Gestión del ciclo de vida de reportes y sus condiciones de
    actividad.

## 6.2 Fuera del alcance de la primera versión

El ERS identifica expresamente como excluido de la primera versión:

-   Directorio de servicios veterinarios.
-   Consulta de campañas de salud.

Estos elementos quedan reservados para versiones futuras (RF-21).

## 6.3 Límites del producto

-   PETLINK no sustituye a las autoridades.
-   La plataforma no garantiza físicamente la seguridad de los animales.
-   El rol RESCATISTA no concede autorización legal para ingresar a
    propiedades privadas, retirar animales o retenerlos sin
    justificación vinculada a un caso.
-   La IA no toma decisiones definitivas sobre identidad de mascotas,
    evidencias, verificaciones, sanciones o reunificaciones.

# 7. Propuesta de valor y principios de experiencia

## 7.1 Propuesta de valor

PETLINK reúne en una sola plataforma herramientas para buscar mascotas
extraviadas, compartir información comunitaria, documentar rescates y
facilitar adopciones responsables mediante refugios verificados.

## 7.2 Principios de experiencia

1.  **Prioridad a la recuperación:** la búsqueda de mascotas extraviadas
    debe ser la acción protagonista de la experiencia.
2.  **Acceso claro a las acciones principales:** publicar que se perdió
    una mascota, reportar una mascota encontrada y buscar reportes deben
    ser acciones fáciles de identificar.
3.  **Confianza y verificación:** distinguir claramente los refugios
    verificados y los rescatistas que cuentan con verificación.
4.  **Privacidad por diseño:** no mostrar públicamente ubicaciones
    exactas ni datos privados de informantes.
5.  **Información comprensible:** presentar de forma clara los estados
    de reportes, avistamientos, adopciones e intervenciones.
6.  **Asistencia humana:** las sugerencias automatizadas deben
    presentarse como orientativas y sujetas a revisión humana.
7.  **Diseño adaptable:** permitir el uso de la plataforma en
    computadoras, tabletas y dispositivos móviles.

# 8. Estructura funcional del producto

Las siguientes áreas agrupan las capacidades descritas en el ERS. La
agrupación es una organización del producto, no una modificación de los
requisitos.

## 8.1 Inicio y búsqueda de mascotas

La página principal debe dar protagonismo al buscador de mascotas
perdidas y encontradas.

Capacidades:

-   Consultar publicaciones activas.
-   Filtrar por especie, zona y características físicas.
-   Acceder a la publicación de un reporte de mascota perdida o
    encontrada.
-   Acceder a las áreas de adopciones, refugios y cuidados.
-   Consultar información de reportes en mapas o vistas geográficas
    cuando corresponda.

Referencia de requisitos: RF-14, RF-15 y RF-13.

## 8.2 Reportes de mascotas perdidas o encontradas

Capacidades:

-   Crear reportes como usuario registrado.
-   Indicar si la mascota está perdida o fue encontrada.
-   Añadir fotografías y características físicas.
-   Registrar la fecha declarada del evento y una ubicación relacionada.
-   Editar la información original por parte de quien creó el reporte.
-   Consultar y dar seguimiento al estado del caso.
-   Confirmar la reunificación conforme a las reglas establecidas.
-   Solicitar reactivación cuando la publicación haya quedado inactiva y
    sea elegible.

El estado del caso y la condición de actividad de la publicación son
conceptos distintos y deben mostrarse y gestionarse por separado.

**Estados del caso:**

-   `PERDIDA`
-   `ENCONTRADA`
-   `BAJO_RESGUARDO`
-   `REUNIDA_CON_SU_FAMILIA`

**Condición de actividad de la publicación:**

-   `ACTIVO`
-   `INACTIVO`
-   `CERRADO_POR_USUARIO`
-   `CERRADO_POR_ADMINISTRACION`

A los 90 días se solicita al creador confirmar si la búsqueda continúa.
Si no responde dentro del plazo adicional que se defina, la publicación
pasa a INACTIVO. La inactividad no significa que la mascota haya sido
recuperada.

Referencia de requisitos: RF-13, RF-24 y RF-32; RB-07, RB-24 y RB-25.

## 8.3 Avistamientos comunitarios

Capacidades:

-   Registrar un avistamiento asociado a un reporte activo.
-   Registrar automáticamente las marcas temporales del servidor.
-   Mantener privada la identidad del informante en la vista pública.
-   Conservar internamente la referencia del informante para auditoría.
-   Guardar la ubicación precisa con acceso restringido.
-   Mostrar públicamente una zona aproximada.
-   Permitir la revisión del avistamiento y la actualización de su
    estado.

Estados de revisión:

-   `PENDIENTE`
-   `VALIDADO`
-   `DESCARTADO`

Un avistamiento validado confirma la observación, pero no cambia
automáticamente el estado del reporte principal ni confirma por sí mismo
la recuperación de la mascota.

Referencia de requisitos: RF-26 y RF-27; RNF-10 y RNF-11; RB-08 a RB-14.

## 8.4 Intervenciones de rescate

PETLINK contempla tres modalidades exclusivas:

1.  **Rescate independiente individual:** un rescatista actúa por cuenta
    propia, sin requerir afiliación a un refugio.
2.  **Colaboración independiente:** dos rescatistas colaboran mediante
    invitación y aceptación expresa, sin requerir afiliación a un
    refugio.
3.  **Intervención organizada por refugio:** participan rescatistas
    afiliados y autorizados por el refugio.

Reglas principales:

-   Máximo dos rescatistas por intervención.
-   Máximo dos rescatistas de un mismo refugio en un mismo reporte.
-   Varios refugios pueden intervenir simultáneamente en un mismo
    reporte.
-   Las sustituciones requieren autorización y conservación del
    historial.
-   Las intervenciones activas deben ser visibles para reducir
    duplicidades.
-   El cierre de una intervención sin éxito libera a sus participantes y
    mantiene activo el reporte original.
-   Una intervención de urgencia puede registrarse posteriormente si se
    justifica la imposibilidad de registrarla antes de actuar.

Referencia de requisitos: RF-29 y RF-33; RB-15 a RB-19.

## 8.5 Adopciones responsables

Capacidades:

-   Consultar el catálogo de mascotas disponibles para adopción.
-   Filtrar por especie, edad, tamaño, sexo y compatibilidad.
-   Consultar fichas con fotografías y datos de identificación.
-   Consultar información de salud, vacunación, desparasitación,
    esterilización y condiciones médicas.
-   Consultar conducta, nivel de energía, sociabilidad y requisitos de
    vivienda.
-   Enviar solicitudes de adopción.
-   Registrar información del solicitante sobre vivienda, experiencia y
    condiciones del hogar.
-   Permitir que el refugio responsable consulte los datos privados de
    sus solicitantes.
-   Gestionar los estados de las solicitudes.
-   Registrar observaciones y fotografías del seguimiento posterior a la
    adopción.

Estados de solicitud:

-   `PENDIENTE`
-   `EN_REVISION`
-   `APROBADA`
-   `RECHAZADA`
-   `CANCELADA`

El refugio responsable de la mascota es el único facultado para evaluar
y aprobar o rechazar las solicitudes dirigidas a ella.

Referencia de requisitos: RF-04 a RF-12; RB-02, RB-04 y RB-05.

## 8.6 Refugios

Capacidades:

-   Solicitar el registro de un refugio por parte de un usuario
    autenticado.
-   Revisar y verificar solicitudes desde la Administración Central.
-   Solicitar correcciones cuando la documentación esté incompleta.
-   Suspender una solicitud cuando existan sospechas que deban
    investigarse.
-   Administrar la información general del refugio desde la cuenta
    Responsable Principal.
-   Gestionar publicaciones de adopción.
-   Gestionar afiliaciones de rescatistas.
-   Gestionar intervenciones organizadas por el refugio.

Solo los refugios verificados pueden recibir donaciones mediante
PETLINK. La verificación y sus posibles suspensiones o pérdidas deben
reflejarse en las capacidades disponibles para el refugio.

Referencia de requisitos: RF-02, RF-03 y RF-04; RB-01, RB-02, RB-21,
RB-22 y RB-23.

## 8.7 Rescatistas y afiliaciones

Capacidades:

-   Solicitar el rol global RESCATISTA.
-   Adjuntar la información y documentación requeridas.
-   Permitir que la Administración Central revise y resuelva la
    solicitud.
-   Solicitar afiliación a varios refugios desde una sola cuenta.
-   Permitir que cada refugio apruebe o rechace independientemente una
    solicitud.
-   Registrar el motivo de rechazo o revocación de afiliación.
-   Permitir el retiro voluntario de una afiliación.
-   Conservar el historial de afiliaciones y participaciones.

La pérdida de una afiliación no elimina el rol global RESCATISTA ni
afecta otras afiliaciones. La suspensión o revocación del rol global se
gestiona de manera independiente.

Referencia de requisitos: RF-25 y RF-28; RB-03, RB-19 y RB-20.

## 8.8 Donaciones

Capacidades:

-   Iniciar donaciones monetarias dirigidas a refugios verificados.
-   Procesar el pago mediante Mercado Pago.
-   Confirmar una donación como exitosa únicamente después de recibir y
    verificar el webhook oficial.
-   Mostrar la información disponible sobre el uso de los fondos cuando
    el refugio la publique.

Restricciones:

-   No se aceptan donaciones para refugios que no tengan estado de
    verificación APROBADO.
-   PETLINK no almacena números de tarjeta ni CVV.
-   La confirmación del pago no debe depender únicamente de una
    respuesta visual del navegador o del usuario.

Referencia de requisitos: RF-16 y RF-17; RNF-02; RB-01 y RB-06.

## 8.9 Cuidados y contenido informativo

Capacidades:

-   Consultar guías estáticas de nutrición, higiene y bienestar animal.
-   Filtrar recomendaciones por especie: perro o gato.
-   Consultar recomendaciones por etapa de vida: cachorro, adulto o
    senior.
-   Consultar información preventiva sobre vacunación, desparasitación,
    esterilización y paseos.

En la primera versión, este contenido se mantiene estático dentro de la
aplicación frontend y no requiere un CMS dinámico.

Referencia de requisitos: RF-18, RF-19 y RF-20; RNF-09.

## 8.10 Denuncias y moderación

### Denuncias de posible maltrato animal

-   Usuarios registrados pueden enviar denuncias con ubicación,
    descripción y evidencias visuales.
-   La Administración evalúa y gestiona el estado de la denuncia.

Estados:

-   `PENDIENTE`
-   `EN_REVISION`
-   `ATENDIDO`
-   `DESCARTADO`

Referencia: RF-22 y RF-23.

### Denuncias por posibles retiros indebidos

-   Usuarios registrados pueden presentar denuncias privadas sobre
    retiros o traslados sospechosos.
-   La denuncia puede referirse incluso a una persona que no pertenezca
    a PETLINK.
-   Debe incluir descripción, fecha, ubicación y evidencia.
-   La persona denunciante puede consultar el estado de su denuncia.
-   El contenido y las evidencias solo son accesibles para personal
    expresamente autorizado.

La asignación de perfiles administrativos específicos facultados para
dictaminar permanece pendiente.

Referencia: RF-30 y RB-26.

## 8.11 Asistencia mediante inteligencia artificial

La IA puede analizar fotografías, rasgos visuales, ubicación y fechas
para sugerir posibles coincidencias entre reportes y avistamientos.
También puede ayudar a detectar posibles imágenes generadas o alteradas.

La IA es exclusivamente orientativa. No puede:

-   Identificar de manera concluyente a una mascota.
-   Rechazar evidencias.
-   Aprobar o rechazar rescatistas.
-   Confirmar reunificaciones.
-   Tomar decisiones administrativas.

Toda sugerencia debe permanecer sujeta a revisión humana.

Referencia: RF-31.

# 9. Requisitos no funcionales y calidad del producto

Los siguientes requisitos se conservan conforme al ERS.

  -----------------------------------------------------------------------
  ID                      Área                    Requisito
  ----------------------- ----------------------- -----------------------
  RNF-01                  Seguridad               Supabase Auth
                                                  administra la
                                                  autenticación; la API
                                                  REST exige JWT y aplica
                                                  roles y permisos de
                                                  afiliación.
                                                  Comunicaciones mediante
                                                  HTTPS (TLS 1.3).

  RNF-02                  Donaciones              La API rechaza pagos
                                                  dirigidos a refugios
                                                  cuya verificación no
                                                  esté APROBADA.

  RNF-03                  Privacidad              Los datos privados de
                                                  solicitantes de
                                                  adopción solo son
                                                  accesibles para el
                                                  refugio destinatario
                                                  mediante API
                                                  autenticada.

  RNF-04                  Formularios             Los formularios de
                                                  reporte señalan campos
                                                  obligatorios faltantes
                                                  y ofrecen controles
                                                  para imágenes y
                                                  ubicación.

  RNF-05                  Usabilidad              Las fichas de mascotas
                                                  presentan información
                                                  de salud, conducta y
                                                  compatibilidad de forma
                                                  clara.

  RNF-06                  Rendimiento             Al menos el 95 % de las
                                                  búsquedas debe
                                                  responder en un máximo
                                                  de 3 segundos bajo
                                                  condiciones de prueba
                                                  documentadas. Los
                                                  parámetros de prueba
                                                  están pendientes.

  RNF-07                  Disponibilidad          Objetivo mensual
                                                  proyectado del 99 %
                                                  para consulta y
                                                  reporte, excluyendo
                                                  mantenimiento
                                                  programado. La
                                                  metodología está
                                                  pendiente.

  RNF-08                  Compatibilidad          Compatibilidad
                                                  verificable con las dos
                                                  últimas versiones
                                                  estables de Chrome,
                                                  Edge, Firefox y Safari
                                                  en escritorio y
                                                  dispositivos móviles.

  RNF-09                  Contenido               Las guías y artículos
                                                  de la primera versión
                                                  son contenido estático
                                                  integrado en el
                                                  frontend.

  RNF-10                  Trazabilidad            Las marcas temporales
                                                  del servidor son
                                                  inmutables y se
                                                  conserva el historial
                                                  de cambios de estado.

  RNF-11                  Privacidad geográfica   La identidad de
                                                  informantes es anónima
                                                  públicamente y la
                                                  ubicación precisa se
                                                  mantiene restringida.

  RNF-12                  Notificaciones          Las notificaciones
                                                  aplican deduplicación y
                                                  límites de frecuencia.
  -----------------------------------------------------------------------

# 10. Reglas de negocio esenciales

Esta sección resume reglas que condicionan el comportamiento del
producto:

1.  Solo la Administración Central puede verificar refugios.
2.  Solo refugios verificados pueden recibir donaciones.
3.  El Responsable Principal administra su refugio y gestiona las
    afiliaciones.
4.  Un rescatista puede afiliarse a varios refugios.
5.  Los rescatistas afiliados no administran el perfil general ni a
    otros miembros.
6.  El refugio responsable decide sobre las solicitudes de adopción de
    sus mascotas.
7.  Una donación solo se confirma mediante webhook verificado de Mercado
    Pago.
8.  Los reportes conservan el tipo, fecha declarada, marcas temporales y
    estado.
9.  Un avistamiento no cambia automáticamente el estado del reporte
    principal.
10. La ubicación precisa de avistamientos no se muestra públicamente.
11. El radio inicial de 3 km se utiliza para sugerencias e IA; no limita
    el registro ni la consulta fuera de ese radio.
12. Las notificaciones aplican deduplicación y límites de frecuencia.
13. Las marcas temporales de captura y creación son generadas por el
    servidor.
14. Las intervenciones independientes no requieren afiliación a un
    refugio.
15. Cada intervención admite como máximo dos rescatistas.
16. Un refugio puede participar con un máximo de dos rescatistas en un
    mismo reporte.
17. La colaboración independiente requiere invitación y aceptación del
    segundo rescatista.
18. Las intervenciones de refugio requieren afiliación y autorización.
19. La pérdida de una afiliación no elimina el rol global RESCATISTA.
20. La suspensión o revocación del rol RESCATISTA no implica
    automáticamente bloquear la cuenta como USUARIO.
21. La transferencia del Responsable Principal requiere solicitud,
    aceptación y aprobación administrativa.
22. La suspensión de un refugio limita nuevas afiliaciones,
    publicaciones de adopción y donaciones, conforme al ERS.
23. La pérdida definitiva de verificación retira al refugio de listados
    verificados y deshabilita nuevas donaciones.
24. La reunificación requiere confirmación de la entrega o de la
    familia.
25. La inactividad de un reporte no significa que la mascota haya sido
    recuperada.
26. Las denuncias por posibles retiros indebidos son privadas y su
    contenido se restringe al personal autorizado.

# 11. Experiencia de usuario e interfaz

## 11.1 Referencia visual de la página principal

La captura proporcionada por el equipo se toma como una **referencia
visual preliminar** de la página de inicio. En ella se observan:

-   Identidad visual y nombre PETLINK en la barra superior.
-   Navegación hacia búsqueda de mascotas, adopciones, refugios y
    cuidados.
-   Acceso para iniciar sesión.
-   Acción para reportar una mascota.
-   Mensaje principal orientado al reencuentro de mascotas con sus
    familias.
-   Área visual de mapa con reportes de mascotas.
-   Accesos destacados para indicar que se perdió una mascota o que se
    encontró una.
-   Buscador con selección de ubicación y tipo de mascota.

La captura comunica correctamente la prioridad visual de recuperación de
mascotas extraviadas. Sin embargo, no constituye por sí sola una
especificación completa de todas las pantallas ni confirma que cada
elemento visual ya esté implementado o aprobado.

## 11.2 Navegación visible en la referencia

  -----------------------------------------------------------------------
  Elemento                            Propósito aparente
  ----------------------------------- -----------------------------------
  Buscar mascotas                     Acceder a la consulta de reportes.

  Adopciones                          Consultar mascotas disponibles para
                                      adopción.

  Refugios                            Acceder a información de refugios.

  Cuidados                            Consultar contenido informativo.

  Iniciar sesión                      Acceder a la autenticación.

  Reportar mascota                    Iniciar la publicación de un
                                      reporte.

  Perdí una mascota                   Acceso directo al flujo de reporte
                                      de mascota perdida.

  Encontré una mascota                Acceso directo al flujo de reporte
                                      de mascota encontrada.

  Filtros de ubicación y tipo         Delimitar la búsqueda de reportes.
  -----------------------------------------------------------------------

Los destinos, permisos y comportamientos detallados de cada pantalla
deberán mantenerse alineados con el ERS y los diseños que el equipo
apruebe.

## 11.3 Requisitos generales de interfaz

-   Aplicación web responsive para escritorio, tabletas y móviles.
-   Formularios estructurados con validación en tiempo real.
-   Controles para selección de imágenes y ubicación en mapas.
-   Presentación legible de estados y datos de las mascotas.
-   Protección visual de ubicaciones precisas e información privada.

# 12. Arquitectura y restricciones tecnológicas

La arquitectura aprobada en el contexto del proyecto es desacoplada y
utiliza las siguientes tecnologías.

## 12.1 Frontend

-   React
-   TypeScript
-   Vite
-   Tailwind CSS

## 12.2 Backend

-   Node.js
-   NestJS
-   API REST

## 12.3 Persistencia

  -----------------------------------------------------------------------
  Tecnología                          Responsabilidad
  ----------------------------------- -----------------------------------
  PostgreSQL mediante Supabase        Datos relacionales estructurados,
                                      como usuarios, refugios,
                                      verificación de rescatistas,
                                      afiliaciones, mascotas en adopción,
                                      solicitudes y donaciones.

  Prisma                              ORM para PostgreSQL.

  MongoDB Atlas                       Datos documentales y geoespaciales,
                                      como reportes, avistamientos,
                                      intervenciones de rescate y
                                      denuncias.

  Mongoose                            ODM para MongoDB.
  -----------------------------------------------------------------------

Las referencias entre registros de PostgreSQL y MongoDB son
administradas por la aplicación. No se deben asumir claves foráneas
entre ambos motores.

## 12.4 Servicios complementarios

-   Supabase Auth para autenticación.
-   OpenStreetMap con Leaflet y Geolocation API del navegador para mapas y geolocalización (solución libre y gratuita).
-   Mercado Pago para donaciones.
-   Git y GitHub para control de versiones y colaboración.

## 12.5 Restricciones de arquitectura

-   No incorporar tecnologías adicionales sin justificar su necesidad y
    solicitar autorización.
-   No modificar unilateralmente la arquitectura aprobada.
-   No exponer secretos ni credenciales.
-   Utilizar variables de entorno.
-   No subir archivos `.env` al repositorio.
-   No ejecutar operaciones destructivas sobre bases de datos sin
    autorización explícita.
-   Respetar los esquemas, validadores e índices existentes.

# 13. Dependencias e integraciones

  -----------------------------------------------------------------------
  Dependencia             Función                 Consideración
  ----------------------- ----------------------- -----------------------
  Supabase Auth           Registro, inicio de     La gestión de
                          sesión, verificación y  credenciales se delega
                          recuperación de         al proveedor.
                          contraseña.             

  OpenStreetMap + Leaflet Mapas y                 Debe respetarse la
  + Geolocation API       geolocalización libre.  privacidad de
                                                  ubicaciones precisas.

  Mercado Pago            Procesamiento de        La confirmación
                          donaciones.             requiere verificar el
                                                  webhook oficial.

  Servicio de IA          Sugerencias de          No puede tomar
                          coincidencias y         decisiones definitivas.
                          análisis orientativo de 
                          imágenes.               

  PostgreSQL / Supabase   Persistencia            Acceso mediante Prisma
                          relacional.             y la aplicación.

  MongoDB Atlas           Persistencia documental Acceso mediante
                          y geoespacial.          Mongoose y la
                                                  aplicación.
  -----------------------------------------------------------------------

# 14. Criterios de aceptación a nivel de producto

Los siguientes criterios resumen resultados observables que permitirían
evaluar las capacidades principales. Los detalles completos de
validación deben conservarse en los casos de uso y pruebas derivados del
ERS.

  -----------------------------------------------------------------------
  Área                                Criterio de aceptación
  ----------------------------------- -----------------------------------
  Cuentas                             Una persona puede registrarse con
                                      nombre, correo único y contraseña
                                      administrada por Supabase Auth; el
                                      correo debe verificarse.

  Refugios                            Un usuario autenticado puede
                                      solicitar el registro de un refugio
                                      y la Administración puede aprobarlo
                                      o rechazarlo.

  Adopción                            Un refugio verificado puede
                                      publicar fichas y los usuarios
                                      pueden consultar y filtrar el
                                      catálogo.

  Solicitudes                         Un usuario autenticado puede enviar
                                      una solicitud y el refugio
                                      responsable puede gestionar su
                                      estado.

  Reportes                            Un usuario registrado puede
                                      publicar un reporte perdido o
                                      encontrado con fotografías,
                                      características, fecha declarada y
                                      ubicación.

  Búsqueda                            Cualquier visitante puede consultar
                                      publicaciones activas mediante los
                                      filtros definidos.

  Avistamientos                       Un usuario registrado puede asociar
                                      un avistamiento a un reporte
                                      activo; la ubicación precisa y la
                                      identidad del informante no se
                                      exponen públicamente.

  Rescate                             Un rescatista verificado puede
                                      participar en las modalidades
                                      permitidas, respetando límites y
                                      autorizaciones.

  Donaciones                          Una donación solo se registra como
                                      exitosa tras verificar el webhook
                                      de Mercado Pago y solo puede
                                      dirigirse a un refugio aprobado.

  Cuidados                            El usuario puede consultar guías y
                                      recomendaciones por especie y etapa
                                      de vida.

  Denuncias                           Un usuario registrado puede enviar
                                      denuncias y la Administración puede
                                      gestionar las denuncias de
                                      maltrato.

  IA                                  Las coincidencias se presentan como
                                      sugerencias orientativas y no como
                                      decisiones definitivas.

  Ciclo de vida                       El sistema diferencia el estado del
                                      caso de la actividad de la
                                      publicación y conserva el
                                      historial.
  -----------------------------------------------------------------------

# 15. Decisiones pendientes y riesgos

El ERS v2.2 mantiene abiertas las siguientes decisiones. Este PRD no las
resuelve ni presupone una respuesta.

  -----------------------------------------------------------------------
  N.º                     Tema pendiente          Referencia
  ----------------------- ----------------------- -----------------------
  1                       Determinar quién tendrá RF-27 / CU-14
                          autoridad para validar  
                          oficialmente los        
                          avistamientos:          
                          Administración Central  
                          o también responsables  
                          de refugios             
                          participantes.          

  2                       Definir qué perfiles    RF-30 / CU-18
                          administrativos podrán  
                          dictaminar denuncias    
                          por retiros indebidos.  

  3                       Establecer el plazo     RF-32
                          adicional exacto para   
                          responder al aviso de   
                          confirmación de         
                          reportes a los 90 días; 
                          se propone evaluar      
                          entre 7 y 15 días.      

  4                       Establecer el plazo     RF-33
                          máximo para registrar   
                          posteriormente una      
                          intervención de         
                          urgencia; se mencionan  
                          como ejemplos 24 o 48   
                          horas.                  

  5                       Definir parámetros      RF-15 / RNF-12
                          exactos de              
                          deduplicación y límites 
                          de frecuencia para      
                          notificaciones.         

  6                       Determinar si el        RF-15
                          usuario podrá ajustar   
                          el radio de             
                          notificación de 3 km.   

  7                       Definir condiciones o   RF-09
                          plazos para volver a    
                          solicitar una adopción  
                          tras una cancelación    
                          voluntaria.             

  8                       Definir el umbral de    RF-31
                          confianza o métrica     
                          para sugerencias de     
                          coincidencia e          
                          identificación de       
                          imágenes alteradas.     

  9                       Definir volumen de      RNF-06 / RNF-07
                          datos, concurrencia,    
                          ambiente y metodología  
                          de prueba para          
                          rendimiento y           
                          disponibilidad.         

  10                      Determinar si el        RF-12 / CU-08
                          adoptante podrá enviar  
                          observaciones,          
                          fotografías o           
                          respuestas directamente 
                          durante el seguimiento  
                          posterior a la          
                          adopción.               
  -----------------------------------------------------------------------

## 15.1 Riesgos que requieren atención

-   **Privacidad y seguridad:** una exposición accidental de ubicaciones
    precisas o datos de solicitantes puede afectar a usuarios y
    animales.
-   **Información desactualizada:** los reportes requieren mecanismos de
    confirmación, inactivación y reactivación.
-   **Coordinación de rescates:** la falta de visibilidad de
    intervenciones activas puede generar duplicidad de esfuerzos.
-   **Confianza en las donaciones:** la confirmación debe depender del
    webhook verificado y no de señales controladas por el cliente.
-   **Uso inadecuado de IA:** las sugerencias no deben interpretarse
    como identificación o validación concluyente.
-   **Decisiones abiertas:** las definiciones pendientes pueden afectar
    permisos, flujos y criterios de prueba; deben resolverse antes de
    implementar los comportamientos que dependan de ellas.

# 16. Priorización del producto

La prioridad estratégica general está definida en el contexto del
proyecto:

  Línea de producto                        Prioridad
  -------------------------------------- -----------
  Recuperación de mascotas extraviadas          70 %
  Adopción responsable                          30 %

Dentro de esa orientación, el ERS asigna prioridades individuales a los
requisitos funcionales. Para el detalle de cada prioridad debe
consultarse la ficha correspondiente RF-01 a RF-33 del ERS v2.2.

No se establece en este PRD un calendario de entregas, duración de
sprints ni fecha de lanzamiento, porque la documentación proporcionada
no define esos compromisos.

# 17. Trazabilidad con el ERS

Esta tabla permite ubicar las capacidades del producto en los requisitos
funcionales originales.

  -----------------------------------------------------------------------
  Área del producto                   Requisitos funcionales
  ----------------------------------- -----------------------------------
  Cuentas                             RF-01

  Registro y verificación de refugios RF-02, RF-03

  Mascotas en adopción y fichas       RF-04, RF-05, RF-06, RF-07

  Solicitudes y seguimiento de        RF-08, RF-09, RF-10, RF-11, RF-12
  adopción                            

  Reportes y búsqueda de extravíos    RF-13, RF-14, RF-15, RF-24, RF-32

  Donaciones                          RF-16, RF-17

  Cuidados                            RF-18, RF-19, RF-20

  Directorio veterinario y campañas   RF-21
  (excluido v1)                       

  Denuncias de maltrato               RF-22, RF-23

  Rescatistas y afiliaciones          RF-25, RF-28

  Avistamientos                       RF-26, RF-27

  Intervenciones de rescate           RF-29, RF-33

  Denuncias por retiros indebidos     RF-30

  Asistencia mediante IA              RF-31
  -----------------------------------------------------------------------

# 18. Documentos de referencia

1.  **PETLINK --- ERS Consolidado v2.2 (noviembre de 2026):** fuente
    principal de requisitos funcionales, no funcionales, reglas de
    negocio, actores, casos de uso y decisiones pendientes.
2.  **AGENTS.md --- PETLINK:** contexto de identidad del proyecto,
    arquitectura tecnológica aprobada, restricciones y reglas de trabajo
    para el desarrollo.
3.  **Captura de la página principal de PETLINK:** referencia visual
    preliminar de la página de inicio y su jerarquía de navegación.

------------------------------------------------------------------------

## Historial de cambios

  -----------------------------------------------------------------------
  Versión                 Fecha                   Descripción
  ----------------------- ----------------------- -----------------------
  1.0                     14-11-2026              Primera versión del PRD
                                                  elaborada a partir del
                                                  ERS v2.2, el contexto
                                                  AGENTS.md y la
                                                  referencia visual de la
                                                  página principal.

  -----------------------------------------------------------------------

## Nota para revisión del equipo

Antes de considerar este PRD como aprobado, el equipo PETLINK debe
revisar que la descripción del producto, el alcance, las prioridades y
la organización de las funcionalidades representen sus decisiones
actuales. Las decisiones marcadas como pendientes deben permanecer
abiertas hasta que exista una resolución formal. Cualquier cambio
aprobado deberá reflejarse también en el ERS y en los documentos
técnicos que correspondan.
