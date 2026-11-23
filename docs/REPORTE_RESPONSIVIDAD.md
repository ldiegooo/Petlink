# Reporte de Pruebas de Responsividad y Compatibilidad (TAREA-S3-15)
**Fecha:** 22/11/2026
**Responsable:** Integrante 4 (QA)

## Matriz de Resultados (RNF-08)

| Navegador / Dispositivo | Pantalla de Adopción | Pantalla de Mapas | Observaciones |
| :--- | :--- | :--- | :--- |
| **Chrome (Escritorio)** | ✅ PASA | ✅ PASA | Grid de mascotas y mapa adaptados correctamente. |
| **Edge (Escritorio)** | ✅ PASA | ✅ PASA | Sin diferencias visuales respecto a Chrome. |
| **Firefox (Escritorio)** | ✅ PASA | ✅ PASA | Renderizado correcto. |
| **Chrome Móvil (400px)** | ✅ PASA | ✅ PASA | Menú hamburguesa funcional, tarjetas apiladas, sin scroll horizontal. |
| **Safari** | ⏭️ SKIPPED | ⏭️ SKIPPED | No se dispone de hardware macOS para pruebas nativas. |

## Notas Técnicas Adicionales
*   **Resiliencia de red:** Durante las pruebas, el backend estaba apagado (sin archivo `.env`). El frontend manejó el error `ERR_CONNECTION_REFUSED` mostrando datos de respaldo sin romper la interfaz de usuario.
*   Las pruebas móviles se realizaron mediante emulación en Chrome DevTools.