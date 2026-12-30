# ERP GI Administración (front)

Front del ERP multiempresa: panel del administrador (`admin.<BASE_DOMAIN>`) y app de cada empresa (`<slug>.<BASE_DOMAIN>`). Las reglas de trabajo, el stack y los patrones están en [CLAUDE.md](CLAUDE.md).

## Estado actual y pendientes

Actualizado: **30/12/2026**.

**Criterio de lectura:** este resumen reúne el estado vigente al cierre del 30/12/2026. Las entradas de la bitácora conservan el historial; sus listas antiguas pueden mencionar como pendientes funciones implementadas después. Implementado no significa validado en navegador, con servicios reales o desplegado.

### Progreso 30/12/2026

- [x] **Lista de precios obligatoria** (Ventas › Configuración, apagada de fábrica): sin lista en el cliente, o sin precio del producto en esa lista, no deja cotizar, editar, confirmar ni importar. Los servicios no la piden.
- [x] **Mis entregas**: buscador y filtros en `staging` y probados en globalbig.
- [x] **Recorrido de la entrega** desde la ficha de un envío, probado en globalbig.
- [x] **Barra superior en el celular** (front): el nombre de la empresa y la sucursal ya no se enciman. Con varias sucursales se muestra solo la sucursal.
- [x] **Jerarquía de cargos configurable en RH** (Jetro; ver la bitácora).
- [x] **Video de avances para el comité**, con su proyecto editable aparte de los repos. El comité no pidió cambios.

**Validación:** `tsc` en ambos repos y ESLint del front. La lista de precios se probó en navegador al cotizar (cliente sin lista, producto sin precio y propuesta normal); faltan confirmar una cotización anterior a la regla y la importación por Excel. La barra del celular se revisó con datos de ejemplo: falta verla en globalbig y su commit. Falta correr `npm test` con lo último que subió Jetro.

**Retomar aquí (31/12)**

- [ ] **Flota y Carta Porte en SW pruebas**: armar un viaje, timbrarlo y revisar su PDF y el QR (ver «Validación pendiente» en el Punto de reanudación del README del back).
- [ ] **Carta traslado** (traslado sin complemento Carta Porte): definir con el contador si se necesita (ver su sección).
- [ ] Recibir lo que diga el comité del módulo «Almacenaje a terceros».
- [ ] Probar lo que falta de Logística: programar en una empresa sin Flota, el aviso por correo al cliente y que quede la ubicación de la salida.
- [ ] «Olvidé mi contraseña» con un correo real.
- [ ] Datos por corregir antes del piloto: productos sin Precio 2 (BIG1304, BIG60026, BIG1521 y WAL48M662), 23 sin Precio 5 y clientes sin lista (CLI-00420 y CLI-00421).

**Fecha de salida:** el 04/01/2027 probablemente se pospone; el SAT sigue sin entregar los certificados.

### Progreso 29/12/2026

- [x] **Logística completa** (Ventas › Logística), en cuatro etapas: tablero con Envíos y Recolecciones, órdenes de compra y devoluciones que recogemos, pantalla del chofer con foto, firma y ubicación, indicadores y aviso al cliente. Probada en navegador; cámara, firma y ubicación, también en un celular.
- [x] **Observaciones del comité a Logística**, probadas en globalbig:
  - [x] El pedido, el envío y la orden de compra muestran el recorrido completo de su entrega; las listas dicen su estado.
  - [x] Bitácora por chofer y día: envíos, recolecciones, mandaditos, primera salida, última entrega y kilómetros, con Excel. Los kilómetros salen del odómetro, no de GPS.
  - [x] Las tarjetas ya no listan productos: se abren en un modal.
  - [x] Con Flota contratada, al programar solo salen sus vehículos y choferes activos.
  - [x] Cada chofer de Flota se liga a un usuario del ERP, y con eso ve lo suyo en Mis entregas.
- [x] **Mis entregas**: buscador y filtros por estado, por entregar o recoger y por tipo (solo front). Revisado con datos de ejemplo.
- [x] El diseñador visual de formatos y el QR de la Carta Porte ya están en `staging`.

**Validación:** `tsc` en ambos repos y ESLint del front; el desarrollador corrió `npm test` y subió las observaciones del comité (back `40ca3be`, front `ec42020`).

### Progreso 28/12/2026

- [x] **Pruebas de salida 2 a 6 en navegador**: ventas, compras, listas, usuarios y empresa vacía pasaron. Solo queda por confirmar «Olvidé mi contraseña» con un correo real; Flota y Carta Porte, si entran en el piloto.
- [x] **Empresa vacía**: una empresa nueva hizo compra, acomodo, venta, entrega y factura en borrador. Los puntos donde se atoraba ahora dicen qué falta y dónde se configura.
- [x] **Sin timbre simulado en producción**: una empresa sin timbrado configurado ya no puede dejar facturas «Timbradas» sin validez fiscal.
- [x] **Forma de pago al facturar**: si el pedido de contado no la trae, se pregunta en ese momento.
- [x] **Importación de productos rápida**: 5,000 productos se revisan y guardan en unos 10 segundos (antes, 40 productos tardaban más de 30).
- [x] **Dirección de empresa equivocada**: el inicio de sesión lo dice, en lugar de culpar a la contraseña.
- [x] **Correo de un pedido** con su PDF, recibido en una dirección real.
- [x] **Diseñador visual de formatos, completo** (rama `alex`): se arma la hoja arrastrando los datos a su lugar, en cualquier papel.
  - [x] Cotizaciones, pedidos y órdenes de compra.
  - [x] Etiquetas de productos y ubicaciones, con código de barras y QR: desde la lista y la ficha de productos, la recepción de compra y el almacén.
  - [x] Factura (también notas de crédito y anticipos) y Carta Porte: no se guarda un formato sin lo que pide el SAT.
- [x] **QR del complemento Carta Porte**: lo pide el SAT y al PDF le faltaba. Ya sale en el formato del sistema y en los diseñados.

**Validación:** `tsc` en ambos repos y ESLint del front; el desarrollador corrió `npm test` en verde antes del commit del 28/12 (back `d5465b2`, front `d77c3b3`).
El diseñador se validó aparte: revisión en navegador con documentos reales (la Carta Porte, solo con datos de ejemplo) y `npm test` en verde antes de cada commit en `alex` (el último, el 28/12 por la tarde).

**Decidido el 28/12:** lo nuevo se trabaja en la rama `alex`. `staging` recibe solo correcciones hasta la salida, y la rama se une después del arranque.

### Progreso 23/12/2026

- [x] **Plantillas de correo** (Ajustes → Plantillas de correo): varias por tipo de documento, una predeterminada y la Original del sistema; al enviar se elige plantilla y se retocan asunto y mensaje. Permiso «Administrar plantillas de correo» en la Configuración de Ventas, Compras, Facturación y Flota.
- [x] **Apariencia en el perfil**: cada usuario elige la suya y queda guardada en su cuenta.
- [x] **Motivos de devolución** por partida, configurables en Ventas.
- [x] **Números por etapa y marcas de trámites ligados** en las listas de documentos (observación del comité).
- [x] **Aviso de carga inicial repetida** al importar existencias.
- [x] **GI Administración**: límite de intentos y cierre de sesiones al cambiar la contraseña.
- [x] **PDF comercial**: cotización, pedido y orden de compra con logo, color, partidas, condiciones y firma; «Ver PDF» y descargar en la ficha. Logo y color también en facturas, pagos, estados de cuenta y Carta Porte (los datos fiscales no cambian).
- [x] **Documentos propios** (Ajustes → Formatos de documentos): garantías, pagarés, contratos y otros, por bloques, con variables, importe en letra y datos por capturar. Se generan desde cliente, venta, envío, factura o compra.
- [x] **PDF fiscales** (hallazgos de la prueba 1): la línea de certificados ya no se sale del margen; la hora de timbrado sale en hora local (el XML siempre estuvo bien); lo timbrado en SW pruebas lleva marca de agua «SIN VALIDEZ FISCAL» y nota al pie.
- [x] **Pruebas de salida en navegador** (tarde del 23/12, empresa de pruebas): pasaron los ciclos de venta y de compra, las listas y los permisos. Las correcciones están en la bitácora.

**Validación:** `tsc` en ambos repos y ESLint de los archivos del front. Pasaron las suites que corrió el desarrollador hasta los números por etapa (ventas, compras, inventario, facturas y facturas de proveedor; Flota no se volvió a correr después de ese cambio). El desarrollador corrió la suite completa antes del commit de las 13:10; `admin-users` falló solo por el cierre del Mongo temporal en Windows, ya tolerado en `tests/helpers/mongo.ts`. En navegador: liberada la prueba 1 (PDF y documentos propios). Las correcciones a los PDF posteriores a ese commit solo tienen `tsc` y PDF de muestra. **Los arreglos de las pruebas de la tarde tienen `tsc`, ESLint y sus pruebas unitarias; falta la suite completa (`npm test`) antes de su commit.**

**Decidido el 23/12 (comité)**

- Salida: mínimo el **04/01/2027**. Hasta entonces, solo correcciones; los PDF fueron la excepción acordada.
- La empresa del piloto **empieza de cero**: solo se importa el catálogo de productos, sin existencias ni costos; los precios se definen nuevos.
- Los certificados del SAT (GI y piloto) se esperan antes del 2 de enero. Si no llegan, el piloto factura en el sistema actual.
- Infraestructura de producción y GI Administración: Jetro.
- El desarrollador corre `npm test` una vez, antes del commit.

### Pendientes para salir a producción

**Pruebas en navegador**, en este orden (se marcan al pasar):

- [x] **1. PDF y documentos propios** (liberada el 23/12 por el desarrollador): subir logo y color; PDF de cotización, pedido, orden de compra (varias páginas, descuentos, USD, cancelada) y factura; garantía en un envío con series; pagaré desde un cliente; vendedor con precios ocultos no ve los PDF.
- [x] **2. Ciclo de venta completo** (23/12, pedido MTZ/PV-00008): cotización → confirmar → surtir con backorder → revisar y entregar con otro usuario → facturar y timbrar en SW pruebas → pago parcial con complemento; devolución con motivo, liberación, merma y nota de crédito. Saldos y existencias cuadran.
  - [x] Correo enviado y recibido con su PDF (28/12). Elegir entre varias plantillas al enviar sigue sin probarse: la empresa de pruebas no tiene una segunda.
- [x] **3. Ciclo de compra completo** (23/12, orden MTZ/OC-00012): cotización → orden → recepción parcial → inspección, rechazo y devolución → acomodo → cierre del faltante → factura de proveedor → pago. Existencias y costo promedio cuadran.
  - [x] Descuento por pronto pago visto en pantalla (28/12): 5 % en efectivo, ninguno en transferencia.
- [x] **4. Listas** (23/12): los números de cada pestaña coinciden con sus renglones, las marcas de trámites ligados salen bien y cada sucursal ve solo lo suyo. Flota no tenía documentos.
- [ ] **5. Usuarios** (28/12, falta un punto): pasaron los permisos por pantalla, el menú, la apariencia por usuario, los almacenes permitidos, la sesión vencida a mitad de una captura y el aviso de versión nueva.
  - [ ] Falta «Olvidé mi contraseña» con un correo real, y que el enlace no sirva dos veces.
- [x] **6. Empresa vacía** (28/12): arranque completo con la Guía de arranque, incluida la importación de productos y precios, hasta la factura en borrador (esa empresa no tiene timbrado configurado).
- [ ] **7. Flota y Carta Porte** en SW pruebas, si entran en el piloto.

**Desarrollo**

- [x] Suite completa (`npm test`) y commit de los números por etapa, el PDF comercial y los documentos propios (23/12).
- [x] Commit de las correcciones a los PDF de la prueba 1 (23/12).
- [x] `npm test` y commit de las correcciones de las pruebas 2 a 6 (28/12).
- [x] Aviso de versión nueva visto en pantalla (28/12).
- [ ] En producción: emisor, CSD y nombre del remitente reales en cada empresa; en pruebas salen los del SAT y «Globalbigtest».
- [ ] Preparar la plantilla de productos y la de precios cuando el archivo esté en `erpgama/productos`.
- [ ] Quitar `ERP-Backend/_to_delete` del repositorio.
- [ ] **«El ERP explicado»** (se genera cuando el desarrollador lo pida): recorrido tipo tutorial por módulo, conexiones entre módulos, qué es configurable y guion de 10 minutos para el comité.

**Comité**

- [ ] Precios de venta antes del 30/12: número y nombre de las listas, la predeterminada y el descuento máximo. Un producto sin precio ni costo se puede vender a cualquier precio sin autorización: cargar los precios antes de abrir ventas.
- [ ] Decidir si Carta Porte entra en el piloto, si una factura confirmada regresa a borrador y qué campos de Ventas se restringen.
- [ ] Revisar la condición predeterminada de la cotización de venta y los textos legales de garantía, pagaré y contrato con su abogado o contador.

**Jetro**

- [ ] No definir `ALLOW_SIMULATED_STAMP` en producción (ver la bitácora del 28/12).
- [ ] Base de producción propia, respaldos con restauración probada y servidor; «Olvidé mi contraseña» en GI Administración.

### Diseñador visual de formatos

Terminado el 28/12/2026 en Ajustes › Formatos de documentos › Diseñador; ya está en `staging`. Complementa a los documentos propios por bloques (contratos, pagarés), no los reemplaza. El complemento de pago y el estado de cuenta siguen con el formato del sistema.

**Falta validar**

- [ ] **Zebra**: imprimir y escanear una etiqueta de producto y una de ubicación. En espera de la licencia de la impresora; falta también la medida del rollo, el modelo y si el escáner lee QR (2D).
- [ ] **Carta Porte real**: timbrar una en SW pruebas, ver su PDF con el formato del sistema y con uno diseñado, y abrir la liga del QR nuevo.
- [ ] Etiquetas desde una recepción con lotes o series, y con un diseño propio.
- [ ] Mandar una factura por correo y WhatsApp con un formato diseñado como predeterminado.
- [ ] El contador revisa una factura y una Carta Porte impresas.
- [ ] Archivar los formatos «PRUEBA…» de la empresa de pruebas.

**Más adelante**

- [ ] El comité junta los formatos que quiere imprimir y sus medidas de papel.
- [ ] Ticket de 80 mm, si se necesita.

### Progreso 22/12/2026

- [x] **Sesión expirada sin perder lo capturado** (front): al guardar con la sesión vencida se pide la contraseña ahí mismo; al abrir una pantalla, el login regresa a ella. Mensajes claros cuando el servidor no responde.
- [x] **Retenciones del cliente en renglones nuevos** de cotizaciones y pedidos, antes de guardar.
- [x] **Carta Porte**: permisos de Viajes y Cartas Porte solo en empresas con esos submenús, columna Correo en la plantilla de Choferes y aviso de cambios sin guardar en el viaje.
- [x] **Documentación** (front): Ajustes → Documentación, botón «?» y Ctrl + K; 59 artículos con buscador, según lo contratado y los permisos de cada usuario.
- [x] **Indicador de carga único** (front, observación del comité): tarjeta con tres puntos del color de la plantilla en todo el ERP.
- [x] **Pruebas de integración escritas, sin correr**: condiciones de pago, historial del producto, actualizar conteo, almacenes permitidos, submódulos de Flota, viajes y atribución por sesión en Ventas.
- [x] **Renglones de venta** (front): la columna Lista muestra solo el nombre; el precio y la cantidad mínima se ven al abrir la lista.

**Validación:** `tsc` en ambos repos y ESLint de los archivos del front. Las pruebas en navegador siguen en curso (desarrollador y comité); las suites de integración nuevas no tienen resultado registrado.

**Decidido el 22/12:** enviar una cotización u orden por correo no cambia su estado; «Marcar como enviada» sigue aparte. Son dos acciones de permisos distintas (`email` y `send`).

### Logística (entregas y recolecciones)

Terminada el 29/12/2026 en Ventas › Logística y Ventas › Mis entregas. No duplica nada: entregar un pedido hace lo mismo que Surtido y envíos, y recoger con un proveedor no mete mercancía, eso sigue en «Recibir» de Compras.

**Al activarla en una empresa**

- Con Flota contratada: registrar vehículos y choferes, y ligar cada chofer a su usuario del ERP. Un usuario solo puede ser un chofer.
- Las visitas programadas antes con un usuario como chofer se vuelven a asignar con el chofer de Flota.
- Sin Flota: el chofer es un usuario y el vehículo se escribe.

**Pendientes**

- **Al recoger con un proveedor no se pide Carta Porte.** El contador indicó el 30/12 que le toca emitirla al proveedor. No hay nada que programar.
- [ ] Confirmar con el contador, por escrito, el caso de recoger **en vehículo propio por carretera federal**: el SAT dice que la emite quien traslada su mercancía en sus vehículos (regla 2.7.7.1.2). Si resulta que nos toca, se retoma la opción configurable por empresa: No controlar, Avisar o Exigir, con la orden de compra como carga del viaje.
- [ ] Decidir si en «Surtido y envíos» el chofer también se elige de Flota (hoy se escribe a mano).
- [ ] Ideas: avisos en la campana para vendedor, comprador y almacén; casilla «La recogemos nosotros» en la plantilla de importación de compras.
- [ ] Datos de prueba en globalbig: chofer CHO-00001 ligado al usuario del desarrollador (desligarlo antes de ligar ese usuario a otro chofer), vehículo VEH-00001 y visitas LOG-00001 a LOG-00012.

### Carta traslado (por definir, 30/12)

Es el CFDI de traslado (T) **sin** complemento Carta Porte, para movimientos locales en vehículo propio.

**Hoy en el ERP:** todo traslado sale **con** complemento Carta Porte 3.1, y solo desde un viaje. No hay versión sin complemento. Si la empresa exige Carta Porte en sus entregas, también la pide en las locales.

**Lo que publica el SAT** (por confirmar con el contador para 2027):

| Movimiento en vehículo propio | Documento |
|---|---|
| Local, sin carretera federal | CFDI sin complemento |
| Vehículo de hasta C2 y tramo federal de 30 km o menos | CFDI sin complemento |
| Tramo federal de más de 30 km, o vehículo más grande que toma carretera federal | CFDI con complemento Carta Porte |

**Preguntas para el contador**

- [ ] En una entrega local de algo ya facturado, ¿basta con llevar la factura de la venta o se emite la carta traslado?
- [ ] En un traspaso local entre sucursales, donde no hay factura, ¿se emite siempre?
- [ ] ¿Qué clave de producto y qué datos quiere que lleve?

**Propuesta, si se necesita** (sin programar): en el viaje se captura si toca carretera federal y cuántos kilómetros; con eso y el vehículo, el sistema propone con o sin complemento, y una persona lo confirma. Usa el mismo timbrado, folio, PDF y correo de Cartas Porte. El límite de 30 km queda editable en Flota › Configuración.

### Pendiente: módulo «Almacenaje a terceros»

Planeado el 29/12/2026; **nada programado**. Módulo contratable para que GI guarde, maneje y entregue mercancía de otras empresas. Propuesta y cuestionario para el prospecto, entregados en PDF para el comité.

- **Decidido**: el servicio lo da GI; se cobra por paquetes; por ahora solo se entrega lo almacenado. Ya hay un prospecto.
- **Propuesto**: módulo aparte, conectado con Clientes, Productos, Inventario, Ventas (Logística) y Facturación; Flota, opcional. GI se da de alta como una empresa más.
- **Documentos**: Contrato (Borrador → Vigente → Suspendido o Terminado), Entrada (Borrador → Confirmada → Recibida), Salida (Borrador → Confirmada → Surtida → En ruta → Entregada) y Corte (Borrador → Confirmado → Facturado).
- **Inventario**: cada existencia lleva dueño, sin sumar al valor ni al costo de GI y sin aparecer disponible en Ventas.
- **Fases**: 1) contratos, paquetes, dueño, entradas y salidas; 2) corte y factura; 3) Carta Porte de ingreso (hoy solo se emite la de traslado); 4) portal del cliente. Los materiales peligrosos quedan fuera.
- **Recomendación**: empezar después de la salida, porque el dueño en existencias cambia la base de Compras y Ventas.
- [ ] Aprobación del comité y respuestas del prospecto.
- [ ] Contador y abogado: retención del 4 % cuando la entrega va dentro del paquete, permiso de carga para cobrar fletes, contrato de depósito y seguro.

### Progreso 21/12/2026 (front)

- [x] **Plantilla Arcade** (Ajustes → Apariencia): réplica del estilo de [AI Retro Lab](https://elproyectox.com/) con sus colores y letras (Jersey 10 y VT323): noche morada, paneles con degradado, bordes de 2 px, esquinas de 8–10 px y neón rosa, cian, verde y amarillo con brillo. Oscuro fiel al sitio; claro inventado sobre lavanda. Ya son seis plantillas: Corporativo, Litera, Versa, Cyborg, Zephyr y Arcade.
- [x] **Vista previa de Apariencia sin datos fijos**: muestra el nombre de la empresa y la sucursal actual de la sesión (antes decía «Gama Consumibles» y «Matriz»).
- [x] **Login de empresa sin pie de página**: se quitó `SiteFooter` (decía fijo «Gama Consumibles Especiales» y enlaces sin página) y la opción `showFooter` de `LoginScreen`.
- [x] **Cierre de sesiones al cambiar la contraseña**: el token del usuario lleva su versión de sesiones (`ver` = `sessionVersion`). Cambiarla (perfil o temporal), restablecerla con el enlace del correo o que la restablezca quien administra usuarios incrementa la versión: las demás sesiones responden 401. Quien la cambió desde su sesión recibe un token nuevo (el front lo guarda en la cookie). Los tokens anteriores sin `ver` siguen sirviendo hasta el primer cambio.
- [x] **Olvidé mi contraseña** (usuarios con correo; empleados siguen con su NIP de RH): `/auth/forgot` manda por el SMTP de la empresa un enlace de un solo uso que vence en 30 minutos (en la base solo su hash; uno por minuto; misma respuesta exista o no el correo); `/auth/reset` elige la nueva (mínimo 12), anula el enlace, quita el bloqueo y cierra todas las sesiones. Sin SMTP no se envía: lo restablece quien administra usuarios. Liga del correo: `TENANT_APP_URL` (vacía = `https://{tenant}.<BASE_DOMAIN>`; en local `http://{tenant}.localhost:3000`).
- [x] **Límite de intentos en el login de usuarios**: 5 contraseñas equivocadas seguidas bloquean 15 minutos (429, «usa Olvidé mi contraseña»); se reinicia al entrar, al pasar el bloqueo o al restablecer la contraseña. Cada empresa lleva su cuenta.

### Progreso 18–19/12/2026 (observaciones del comité)

- [x] **Apariencia (experimental)**: tarjeta en Ajustes de la empresa (solo dueño) con plantillas al estilo Bootswatch hechas como temas de daisyUI, cada una en claro y oscuro: **Corporativo** (la oficial), Litera, Versa, Cyborg y **Zephyr**. Zephyr gustó al comité y ya cubre todos los componentes (encabezado de página, formularios, pestañas, pasos, badges, alertas, migas, menús, modales, tablas, indicadores y botones). La plantilla elegida se guarda solo en el navegador.
- [x] **Carga al navegar**: barra superior de carga, spinner en la opción del menú y contenido atenuado mientras llega la pantalla nueva (`NavigationProgress`, envuelto en `Suspense` para no bloquear el prerender).
- [x] **Usuarios → almacenes permitidos**: campo de etiquetas por sucursal elegida (`warehouseIds`). Por sucursal: si no se elige ninguno, todos los de esa sucursal; el dueño, todos. Aplica en todo lo que usa `scopedWarehouseIds` (Inventario, Compras, Ventas y Facturación), siempre con el tránsito de sus sucursales.
- [x] **Bloqueo de cambio de sucursal** mientras se captura o edita un documento que depende de ella (cotizaciones y pedidos, órdenes de compra, movimientos y conteos de inventario, facturas, anticipos, pagos, factura global, factura y pago de proveedor). El selector muestra un candado y avisa.
- [x] **Duplicar usuario**: botón en la ficha que abre el alta con puesto, sucursales, almacenes y permisos copiados (los permisos se recortan a los de quien duplica).
- [x] **Condiciones de pago en la O.C.**: copia editable del tabulador de pronto pago del proveedor mientras es cotización; al **confirmar** quedan fijas y se guarda el presupuesto (`paymentPlan`) desde la fecha de confirmación. Pasan a la **factura del proveedor** (de la primera O.C. elegida) y ahí se calculan desde la fecha de su factura; Cuentas por pagar sugiere el descuento con ellas.
- [x] **Producto → pestañas Compras y Ventas**: encabezado **Por llegar** (O.C. confirmadas o recibidas parcial) y **Por salir** (pedidos confirmados o facturados parcial); historial **desde la facturación**: facturas de proveedor registradas (proveedor, fecha de factura, cantidad, precio unitario neto, total sin IVA) y facturas a clientes timbradas (atendió, cliente, lista de precio, precio neto, cantidad, total sin IVA, devuelto). Últimos 100, en los almacenes del usuario.
- [x] **Conteos → Actualizar cantidades**: vuelve a leer las existencias del alcance del conteo; actualiza la columna Sistema y agrega lo nuevo. Lo contado no cambia.
- [x] **Atribución por sesión (cambio de paradigma)**: Surtió, Recibió, Acomodó, Liberó, Mandó a Merma, Revisó, Preparó, Embarcó y Entregó quedan a nombre del **usuario de la sesión**; ya no se eligen de una lista ni se filtran por puesto (se quitaron los «Puestos de almacenistas» de la configuración). Quién puede hacer cada paso lo deciden solo los permisos. Se mantiene que quien surtió no revisa su propio surtido (interruptor «Puede revisar quien surtió»). Por surtir: «Tomar pedido» y «Quedármelo» (operación `assign`, ahora «Reasignar surtido»). Los documentos anteriores conservan su almacenista.

### Progreso del 17/12/2026

- [x] **Ajustes por empresa**: acceso fijo al pie del menú y en móvil, independiente de los módulos contratados. Ruta `/app/settings`; «Configuración» se conserva para las opciones de los módulos.
- [x] **Ajustes → Correo** (`/app/settings/email`): SMTP general del tenant, fuera de Configuración de Facturación. Solo el dueño consulta, guarda y prueba la cuenta. Se conserva la contraseña cifrada y el almacenamiento existente; no requiere migración.
- [x] **Ajustes → Timbrado fiscal** (`/app/settings/billing`): tarjeta propia y formulario trasladado del perfil, exclusivo del dueño. Conserva proveedor, ambiente, emisor, CSD y acciones de prueba/consulta/cancelación de CFDI. No requiere contratar un módulo adicional ni volver a capturar credenciales.
- [x] **Correo de Compras y Ventas**: botón en cotizaciones y órdenes guardadas, destinatarios sugeridos del contacto principal y correo general, copias, mensaje y PDF comercial. Usa el SMTP del tenant, exige guardar los cambios y no permite documentos cancelados.
- [x] **Permisos y trazabilidad**: operación `email` en Compras/Ventas con base Editar, alcance por sucursal y restricción de PDF si Ventas oculta precios o descuentos. Historial de los últimos 50 resultados SMTP por documento, con fecha, usuario, destinatarios y error si corresponde.
- [x] **Diálogo de correo compartido** con Facturación. Enviar correo no cambia el estado de la orden; «Marcar como enviada» sigue siendo otra acción. El envío manual no depende del envío automático al timbrar.
- [x] **Comité — moneda y tipo de cambio** en Configuración de Facturación (antes en Ventas); su edición usa el permiso `invoicing-settings`. Token de Banxico **por empresa** (decidido). Textos: «Vender y facturar también en dólares» y «Guardar configuración de moneda».
- [x] **Comité — Confirmar antes de timbrar** en facturas (y global), notas de crédito y anticipos de cliente: borrador → **confirmada** (toma folio, ya no se edita, `confirmedAt/By`) → timbrada con el mismo folio. Cancelar una confirmada no va al SAT y el folio queda usado. Operación nueva `confirm`; timbrar un borrador exige `confirm` y `stamp`. En proveedores, «Registrar» pasa a «Confirmar».
- [x] **Comité — facturas de proveedor desde la orden de compra**: botones «Crear factura» (sin XML, con lo recibido sin facturar, precios e impuestos de la orden) y «Subir XML del proveedor», en la orden y en la lista (varias órdenes del mismo proveedor y moneda). El XML se adjunta después (`POST /:id/xml`); configuración `supplierRequireXml` (por defecto sí; no aplica a extranjeros).
- [x] **Saltos de línea**: `* text=auto eol=lf` en `.gitattributes` de ambos repos; los archivos modificados se regresaron a LF.
- [x] **Flota (primera fase)**: módulo contratable `fleet` con Vehículos, Remolques y Choferes (flota compartida; cada registro indica su sucursal). Campos de Carta Porte (configuración vehicular, peso bruto, permiso SCT, seguros, arrendador, subtipo de remolque, RFC y licencia del chofer), aviso «Listo para la Carta Porte» o lo que falta, vencimientos con semáforo, estados (taller / suspendido / baja con motivo, con fecha para KPI), plantilla Excel, acciones en lote y Configuración de Flota (días de aviso, bloquear o solo avisar con documentos vencidos, código automático con prefijo). Mantenimiento y combustible quedan para la segunda fase.
- [x] **Menú**: íconos por defecto de lucide-react por módulo y por ruta (lo capturado en «Clase del ícono» del admin sigue mandando); menú lateral de 208 a 256 px y títulos largos en dos líneas.

### Validación registrada

- **21/12 (seguridad de cuentas):** `tsc` sin errores en ambos repos y ESLint del front. Pruebas nuevas en `tenant-password.test.ts` (sesiones, enlace del correo, intentos); el desarrollador corrió la suite tras ajustar el caso de la temporal que reusaba el token. Sin prueba en navegador ni envío real del enlace.
- **18–19/12:** pasaron `tsc` en ambos repositorios y ESLint de los archivos modificados del frontend. El build de Docker del front falló por `usePathname` fuera de `Suspense` en el layout raíz; se corrigió. Las pruebas `purchases.test.ts` e `inventory.test.ts` se ajustaron a la atribución por sesión (las corrió el desarrollador). Nada de lo del 18–19/12 se ha verificado aún en navegador con el comité.
- Pasaron `npm run typecheck` en ambos repositorios y ESLint de los archivos modificados del frontend.
- No se enviaron correos reales ni se verificaron visualmente estas pantallas durante la implementación.
- Hubo una ejecución anterior de `tenant-email-settings.test.ts` e `invoices.test.ts` (18 pruebas aprobadas), previa al traslado de Timbrado fiscal y al correo de órdenes. Ese resultado **no valida los últimos cambios**.
- **Las pruebas de integración las ejecuta el desarrollador.** El agente no debe iniciarlas, tampoco fuera del sandbox; su revisión queda en tipos y ESLint, salvo petición explícita posterior.
- Cambios locales sin commits ni push. No se realizó despliegue ni se modificaron servidores o bases reales.

### Pendientes inmediatos de validación (desarrollador)

- [ ] **Seguridad de cuentas (21/12):** poner `TENANT_APP_URL=http://{tenant}.localhost:3000` en el `.env` local del back; con SMTP configurado, pedir el enlace, usarlo, reusarlo y dejarlo vencer; entrar con el mismo usuario en dos navegadores y cambiar la contraseña en uno (el otro cae al login); 5 contraseñas equivocadas → bloqueo y mensaje. Correr `tenant-password.test.ts` y `tenant-users.test.ts`.
- [ ] **Pruebas en navegador con el comité (18–19/12):**
  1. Atribución por sesión: cada paso de almacén a nombre de quien lo hace; quien surtió no revisa; Tomar pedido / Quedármelo; traspaso entre sucursales (cada lado lo hace su sucursal).
  2. Condiciones de pago: cotización → ajustar condiciones → confirmar (presupuesto desde hoy) → recibir → factura de proveedor desde la O.C. (desde la fecha de la factura) → programar pago (descuento sugerido).
  3. Producto: pestañas Compras y Ventas (solo facturas registradas/timbradas; Por llegar / Por salir).
  4. Usuarios: almacenes permitidos (ver Existencias y selectores con ese usuario) y Duplicar usuario.
  5. Bloqueo de sucursal al capturar; barra de carga al cambiar de pantalla; Actualizar cantidades en un conteo abierto.
  6. Zephyr y demás plantillas: formularios, pestañas, modales, modo oscuro y pantallas con colores fijos.
- [ ] Correr `sales.test.ts` (revisión de envíos, devoluciones y surtido con la atribución por sesión) y el resto de la suite de integración.
- [ ] **Ajustes y acceso:** revisar menú de escritorio/móvil, tarjetas y rutas directas; dueño con acceso y usuario/empleado sin acceso a la administración de SMTP y timbrado. Confirmar que funcionan sin módulos contratados y que el perfil ya no muestra timbrado.
- [ ] **SMTP existente:** comprobar que aparece la cuenta guardada y que guardar sin contraseña nueva conserva la actual. Probar conexión/envío con la cuenta real y el aviso al desactivar SMTP o usar credenciales incorrectas.
- [ ] **Compra al proveedor y venta al cliente:** enviar cotización y orden confirmada, editar destinatarios y copias, agregar mensaje y reenviar; verificar Responder a, copia oculta e historial de éxito/error. Revisar que el estado se conserve.
- [ ] **PDF comercial adjunto:** revisar datos, importes, moneda, descuentos, impuestos, notas, acentos, textos largos y varias páginas.
- [ ] **Bloqueos:** probar cambios sin guardar, orden cancelada, permiso `email` denegado, otra sucursal/empresa y precios o descuentos ocultos en Ventas. Revisar la asignación de la nueva operación en Usuarios → Permisos.
- [ ] **Regresión de Facturación:** correo de facturas, notas y complementos desde el diálogo compartido; guardar/probar proveedor y cargar CSD desde la nueva ubicación, usando el ambiente de pruebas para timbrar.
- [ ] **Servicios, USD, anticipos y proveedores:** validar los cambios anteriores con XML reales y los flujos de facturas/notas de proveedor, programación → autorización → pago, complemento de proveedor y cuentas por pagar. Siguen pendientes de validación; no son funcionalidades por comenzar.
- [ ] Revisar las rutas del menú y permisos de `supplier-invoices`, `supplier-credit-notes`, `supplier-payments`, `payables`, `customer-advances` y `statements` bajo `/app/invoicing/`.
- [ ] **Confirmar y factura de proveedor sin XML:** correr `invoices.test.ts` (caso «confirmar…») y `supplier-invoicing.test.ts` (ya pasó tras corregir el orden de las órdenes); asignar la operación «Confirmar» en facturas, notas y anticipos de cliente; probar en navegador confirmar → timbrar, cancelar confirmada, «Crear factura» desde la OC y adjuntar el XML.
- [ ] **Pruebas de Flota** (siguen pendientes):
  1. En el admin, dar de alta el módulo `fleet` con sus rutas (`/app/fleet/vehicles`, `/app/fleet/trailers`, `/app/fleet/drivers`, `/app/fleet/settings`), asignarlo a la empresa y otorgar los permisos `fleet-vehicles`, `fleet-drivers` y `fleet-settings` (acciones Mandar a taller, Suspender, Dar de baja, Importar).
  2. Correr `tests/integration/fleet.test.ts`.
  3. En navegador: alta de chofer, remolque y vehículo (código automático, placa sin guiones, C2 sin remolque, arrendado pide arrendador), aviso de Carta Porte, vencimientos (vence pronto / vencido según los días de aviso), taller / suspender / baja / reactivar, filtros y orden, exportar e importar la plantilla, acciones en lote y Configuración de Flota.
  4. Revisar el menú: íconos y ancho, en escritorio y celular.

### Carta Porte: alcance operativo acordado

- Mercancía propia de la empresa: entregas a clientes y traspasos entre almacenes; autotransporte nacional de mercancía general no peligrosa.
- Un viaje puede reunir varios pedidos y destinos, con recolecciones en varios almacenes u otros puntos.
- Cuando se requiera Carta Porte, bloquear cada salida hasta tener el comprobante timbrado que ampare la carga y el tramo. El timbrado no mueve inventario.
- Se distinguirán viajes operativos y comprobantes fiscales; no se presupone un único CFDI para todos los orígenes/clientes/destinos.
- Reglas, propuesta de estados, validaciones y casos de aceptación en `ERP-Backend/docs/especificacion-dominio-carta-porte.md`. Agrupación fiscal y ubicación comercial cerradas el 21/12; implementación en el Punto de reanudación.

### Punto de reanudación: Carta Porte

Actualizado: **21/12/2026, 12:40**. Implementado no significa validado: nada de Carta Porte se ha probado en navegador, contra SW ni desplegado. Sin commits ni push.

**Decisiones cerradas**

- **Comité:** submódulo **premium dentro de Flota**, con los submenús **Viajes** (`/app/fleet/trips`) y **Cartas Porte** (`/app/fleet/waybills`). Se contrata asignándole esos submenús a la empresa en el admin; agregarlos al catálogo no los asigna a quien ya tiene Flota.
- **Contador:** Carta Porte y factura son documentos separados: **CFDI T** con complemento Carta Porte 3.1 (emisor = receptor = la empresa, valor cero, clientes como destinos; una T puede llevar varios clientes) y la venta en su **factura I** sin complemento, con su flujo de siempre.
- **Agrupación:** una Carta Porte por viaje por defecto; separable por zona o por destino, y mover cargas a «Carta Porte N» si la configuración lo permite. No es un documento interno: acompaña a la mercancía. Timbrado multiubicación probado por el desarrollador en SW pruebas (antes de este código).
- **ERP agnóstico:** lo que depende de cada empresa va en **Configuración de Flota → Carta Porte**, con valor por defecto.

**Hecho (código)**

- [x] **Contratación por submenú:** `requireSubmodule` (`middlewares/require-tenant.ts`), `hasSubmodule` / `modulesHaveSubmodule` (`helpers/tenant-modules.ts`), rutas en `FLEET_TRIPS_HREF` / `FLEET_WAYBILLS_HREF` (`helpers/fleet.ts`; si el href cambia en el admin, cambiar la constante).
- [x] **Configuración → Carta Porte** (solo con el submódulo): agrupación y si se puede cambiar, exigir en entregas y/o traspasos, bloquear o avisar al embarcar sin comprobante, capacidad por tramo, horas reales obligatorias, serie, prefijo de viajes, copia agrupada a clientes, PDF al chofer, XML al cliente y zonas (estado o inicio de CP).
- [x] **Viajes** (`helpers/fleet-trips.ts`, `routes/fleet/trips.ts`): envíos de entrega propia surtidos/revisados y traspasos confirmados entre sucursales, de los almacenes del usuario; reserva atómica (`fleetTripClaims`); paradas automáticas, peso a bordo por tramo, validación de recursos de Flota y capacidad; borrador → confirmado (copia de recursos) → en ruta (horas reales) → finalizado, o cancelado (libera la carga). Con Cartas Porte vigentes no regresa a borrador ni se cancela.
- [x] **Timbrado** (`helpers/waybills.ts`, `helpers/waybill-xml.ts`, `routes/fleet/waybills.ts`): una Carta Porte vigente por grupo; revisión previa con todos los faltantes; reintento con el mismo folio e IdCCP; sin respuesta de SW queda «incierta» y el reintento pide confirmar; sin timbrado configurado se simula; cancelación 01/02/03.
- [x] **Catálogo c_ClaveProdServCP:** `npm run sat:import-cp -- ruta/catCartaPorte.xls` (master `satCartaPorteKeys`). Sin él se timbra sin revisar material peligroso (con aviso). Clave «1» se rechaza; «0,1» lleva `MaterialPeligroso="No"`.
- [x] **PDF** (`helpers/waybill-pdf.ts`) desde el XML timbrado, con QR, sellos y marcas «SIN VALIDEZ FISCAL» / «CANCELADA». Revisado con un ejemplo de 40 destinos (3 páginas).
- [x] **Correo** (`helpers/waybill-email.ts`): chofer (campo nuevo **Correo** en Choferes) y cliente solo si la Carta Porte es de un solo destino; agrupada según configuración; XML al cliente según configuración; PDF automático al chofer al timbrar; bitácora de 50 envíos.
- [x] **Bloqueo de salidas** (`helpers/waybill-coverage.ts`): al embarcar un envío de entrega propia (`routes/sales/shipments.ts`) y al enviar un traspaso entre sucursales (`routes/inventory/documents.ts`). Bloquea (409) o avisa según configuración. Al embarcar, chofer y unidad salen del viaje si no se capturan. El timbrado no mueve inventario.
- [x] **Almacén (front):** aviso de cobertura en la ficha del envío y del traspaso, con «Crear viaje desde este envío/traspaso».
- [x] **Permisos:** `fleet-trips` (Confirmar, Operar el viaje, Cancelar) y `fleet-waybills` (Timbrar, Cancelar, Enviar por correo).
- [x] **Front:** lista, formulario y ficha de Viajes; encabezado por grupo con Revisar/Timbrar/PDF/XML/Correo/Cancelar; lista de Cartas Porte; sección de Configuración; rutas proxy `/app/fleet/waybills/pdf` y `/xml`.
- [x] **Revisión:** `tsc` en ambos repos y ESLint de los archivos del front sin errores. Pruebas unitarias nuevas (`tenant-submodules`, `fleet-trips`, `waybill-xml`) pasaron compiladas con `tsc` y un ejecutor mínimo; con Jest las corre el desarrollador (en el entorno del agente `node_modules` es de Windows).

**Pendiente (código)**

- [ ] Confirmar en SW la figura **03 (arrendador)** con `PartesTransporte PT01`; ajustar si SW la rechaza.
- [ ] Opción por cliente **«Exige factura con Carta Porte»** (CFDI I con complemento, timbrado antes de salir). Segunda etapa, solo si un cliente lo pide.
- [ ] Clave de Carta Porte propia por producto (hoy se usa la clave SAT de facturación, validada contra c_ClaveProdServCP) y colonia/municipio/localidad con catálogos SAT (hoy se omiten; son opcionales).
- [x] Al asignar permisos, no ofrecer `fleet-trips` / `fleet-waybills` a empresas sin esos submenús (el back ya rechaza sus rutas).
- [x] Choferes: agregar la columna Correo a la plantilla de Excel.
- [x] Aviso de cambios sin guardar en el formulario de viaje y prueba de integración de viajes (`fleet.test.ts`; falta correrla).
- [ ] Prueba de integración del timbrado, la cancelación y el correo de Cartas Porte.
- [ ] La distancia de cada destino es la del tramo capturado en el viaje; con varios grupos, revisar si conviene recalcularla por Carta Porte.

**Validación pendiente (desarrollador)**

1. Admin: asignar Viajes y Cartas Porte a una empresa de prueba; otra con solo Flota debe recibir 403 en `/tenant/fleet/trips` y `/tenant/fleet/waybills`. Permisos `fleet-trips` y `fleet-waybills` con sus operaciones.
2. Cargar el catálogo: `npm run sat:import-cp -- ruta/catCartaPorte.xls`.
3. Viajes: dos almacenes y tres clientes; el mismo envío en dos viajes; confirmar con vehículo sin capacidad o póliza; regresar a borrador; salir a ruta, horas reales y finalizar; cancelar y ver la carga libre; zonas y agrupación por zona.
4. SW pruebas: timbrar un viaje de varios clientes, uno con remolque (C2R2/C3R2), uno con vehículo arrendado, y cancelar con 01, 02 y 03. Revisar PDF y XML.
5. Correo: chofer con correo y «PDF al chofer» activado; Carta Porte agrupada a un cliente con «no permitir» y «permitir con aviso».
6. Bloqueo: embarcar sin Carta Porte con «Bloquear» y «Solo avisar»; lo mismo con un traspaso entre sucursales; «Crear viaje desde este envío».
7. Correr con Jest `tenant-submodules.test.ts`, `fleet-trips.test.ts` y `waybill-xml.test.ts`.
8. Borrar la carpeta `ERP-Backend/_to_delete` (archivos temporales de pruebas del agente).

**Para retomar:** leer `ERP-Backend/docs/especificacion-dominio-carta-porte.md` (secciones 12 y 13) y empezar por la validación pendiente; los cambios de código siguientes dependen de lo que responda SW.

### Pendientes de producto y decisiones

- [ ] Decidir con el comité si una factura confirmada (sin timbrar) puede regresar a borrador con el mismo folio; hoy solo se cancela.
- [x] Mostrar las retenciones del cliente en los renglones nuevos del pedido antes de guardar.
- [ ] Definir con el comité los permisos por campo pendientes; decidir el tratamiento del saldo de facturas con cancelación solicitada.
- [ ] **Carta Porte** (submódulo premium de Flota): implementada de punta a punta; falta validarla con SW y en navegador (ver Punto de reanudación). Evidencia de entrega y KPI siguen en la planificación.
- [ ] **Apariencia** (ya se guarda por usuario): decidir si Zephyr pasa a ser la predeterminada; revisar pantallas con colores fijos; ¿más plantillas o color de marca?
- [ ] **Arcade:** revisar en navegador el tamaño (letra base de 19 px por VT323: todo crece un poco), tablas anchas y menú lateral, y el modo claro (sin referencia en el sitio).
- [ ] **Condiciones de pago:** confirmar la regla de una factura de proveedor con varias O.C. de condiciones distintas (hoy toma las de la primera); decidir si los días de crédito también se pactan por O.C.
- [ ] **Historial del producto:** confirmar si «fecha de factura (empresa)» es la fecha del CFDI del proveedor (implementado) o la fecha en que la empresa la registró; ¿paginar más allá de los últimos 100?
- [ ] **Almacenes permitidos:** confirmar la regla por sucursal (sin elegir = todos los de esa sucursal) o si debe ser «sin acceso».
- [ ] **Atribución por sesión:** los campos `stockKeeperPositionIds` / `stockKeeperUserPositions` de la configuración de Inventario quedaron sin uso (se pueden retirar del back cuando se confirme el cambio).
- [ ] Confirmar el catálogo de **tipos de licencia federal** (A–F) que se usa en Choferes; los demás catálogos se tomaron de los catálogos de Carta Porte.
- [ ] Cerrar el manual de usuario de Facturación; folio inicial por serie. (La personalización de PDF y la marca de agua de SW pruebas quedaron el 23/12.)
- [ ] **Siguiente (desarrollo):** «Olvidé mi contraseña» en GI Administración (Jetro); guías interactivas sobre la pantalla; manual paso a paso de Recursos humanos; figura 03 de Carta Porte según lo que responda SW.
- [ ] Login del admin (GI): sin «Olvidé mi contraseña» (lo restablece otro administrador). El límite de intentos quedó el 23/12.
- [ ] Pendientes heredados: filtros favoritos, compras por empaque/unidad de compra y kardex avanzado. (Cierre de sesiones y «Olvidé mi contraseña» quedaron el 21/12.)
- [ ] Cobro del ERP a las empresas con Stripe: definir primero el modelo comercial. Es distinto del timbrado fiscal del tenant.

### Archivos de referencia para retomar

- Navegación: `src/components/ui/navigation/TenantShell.tsx` y `TopBarNav.tsx`.
- Ajustes: `src/app/tenant/app/settings/`, `src/components/settings/TenantEmailSettingsForm.tsx`, `src/app/actions/tenantSettings-actions.ts` y `tenantBilling-actions.ts`.
- Correo compartido: `src/components/ui/email/DocumentEmailDialog.tsx` y `OrderEmailButton.tsx`; `src/components/invoices/EmailDialog.tsx` conserva la adaptación fiscal y la bitácora.
- Órdenes: formularios/páginas en `src/components/purchases/` y `src/components/sales/`; acciones `purchases-actions.ts` y `sales-actions.ts`; interfaces en `src/lib/purchases/` y `src/lib/sales/`.

---

## Bitácora de cambios y pendientes

### 03/12/2026

**Cambios**

- **Contraseña temporal de empresa no se guardaba** (probado, funciona). Tras el login de empresa la cookie ya existe y el usuario sigue en `/auth` con el aviso de contraseña temporal. La server action del cambio es un POST a `/auth`, y `proxy.ts` lo redirigía a `/app`, así que nunca llegaba al back. Ahora la redirección de `/auth` a `/app` con sesión solo aplica a GET/HEAD, tanto en empresa como en admin. Archivo: `src/proxy.ts`.
- **Al cerrar sesión de empresa salía el login del admin** (fondo rojo). Un `redirect` desde una server action no pasa por `proxy.ts`, así que se pintaba `src/app/auth/page.tsx` (admin) en el host de la empresa. Ahora:
  - `tenantLogout` y `tenantLogoutSuspended` solo borran la cookie (`src/app/actions/tenantAuth-actions.ts`).
  - El cliente navega con carga completa: `UserAvatar.tsx` a `/auth` y `TemporaryPasswordCard.tsx` a `/auth?suspended=1`.
  - `src/app/auth/page.tsx` responde 404 si se abre desde el host de una empresa, aunque una navegación se salte el proxy.

**Pendientes**

- [x] Probar en el navegador el cierre de sesión de empresa (debe salir el login azul con "Inicia sesión en tu empresa") y el de admin (login rojo). Hecho (09/12/2026).
- [ ] Revisar la sesión expirada de empresa: con un 401, `apiRequest` redirige a `/auth/expired` desde el servidor y podría caer en el mismo problema de no pasar por el proxy.
- [ ] Cobro a las empresas con Stripe (Billing): definir el modelo de cobro (por empresa, módulo o usuario; mensual o anual) antes de integrar. Ver la bitácora del back.


### 03/12/2026 (tarde)

**Cambios**

- **Eliminar elementos del menú lateral.** Botón rojo en cada elemento y submenú del editor (solo con `update.menu`), con confirmación. El back no deja eliminar si algún usuario (sin contar al admin principal) tiene el permiso del elemento o de sus submenús, y responde con quiénes lo tienen. Archivos: `src/components/menu/MenuManager.tsx` y la acción `deleteMenuItem` en `src/app/actions/menu-actions.ts`.
- **Dashboard y Configuración separados.**
  - `/app` es el **Dashboard**; por ahora solo tiene el título y un mensaje, para el contenido futuro.
  - `/app/settings` es **Configuración**: tarjetas fijas de **Menú lateral** (para llegar al editor aunque el menú de la base se borre) y **Facturación (SW sapien)**. Empresas, Usuarios, Módulos y Permisos se abren desde el menú lateral.
  - Los enlaces de "Configuración" (`AppShell.tsx` abajo del menú y `TopBarNav.tsx` en móvil) apuntan a `/app/settings`.
- **Vista de Facturación (SW sapien)** en `/app/settings/billing`. **Solo es interfaz: todavía no guarda.**
  - Pestañas: Conexión (ambiente, usuario y contraseña), Datos del emisor (RFC, razón social, régimen, código postal, serie, folio y envío por correo) y Certificado (CSD).
  - Los secretos nunca regresan al front: si ya están guardados, el campo vacío conserva el actual. El CSD (.cer, .key y contraseña) se pide completo.
  - Archivos: `src/components/settings/SwSapienSettings.tsx`, `src/schemas/swSapien.schema.ts`, `src/lib/swSapien/interface.ts` (modelo propuesto para el back) y `src/app/(auth)/app/settings/billing/page.tsx`.

**Pendientes**

- [x] **Docker local:** el front llama al back desde dentro del contenedor, donde `localhost` es el propio contenedor. En el `.env` local poner `NEXT_PUBLIC_API_URL=http://host.docker.internal:4100`, reconstruir (`docker compose up -d --build`) y entrar por `http://admin.localhost:4200` y `http://<slug>.localhost:4200`. Staging y producción siguen con su URL pública. Hecho (09/12/2026).
- [x] Actualizar `.env.example` con la opción de Docker local. Hecho (09/12/2026).
- [ ] Mostrar un mensaje claro cuando el back no responde. Hoy `getCurrentAdmin` lanza el error en el layout y sale la pantalla genérica "This page couldn't load".
- [ ] **Menú en la base** (compartida con staging): eliminar "Ajustes" (ya está en "Lo ven todos") y "Menú lateral" (primero pasarlo a "Lo ven todos"). Corregir permisos cruzados: Módulos tiene `view-menu.users` y Usuarios tiene `view-menu.menus`.
- [ ] **Facturación:** conectar el formulario al back cuando exista, habilitar "Probar conexión" y protegerla con un permiso propio (por ejemplo `settings.billing`). Hoy la tarjeta y la página las ven todos los admins.

### Pendiente: reglas de los módulos básicos del ERP

Antes de programar compras, ventas, inventario, productos y facturación hay que definir sus reglas de negocio con el equipo (datos, estados, qué afecta a qué, qué no se permite y permisos). El detalle y el orden sugerido están en la bitácora del README del back.

### 04/12/2026

**Cambios**

- **Facturación (SW sapien)** con un solo componente, `src/components/settings/SwSapienSettings.tsx`, que se usa en tres lugares, cada uno con sus server actions (el componente las recibe por props):
  - **GI Administración:** Configuración → Facturación (`/app/settings/billing`, acciones en `settings-actions.ts`). Permisos `view-card`, `list`, `create` y `update.settings.billing`.
  - **Una empresa desde el panel:** Empresas → (empresa) → pestaña **Facturación** (`CompanyInfoOne.tsx`, acciones en `companyBilling-actions.ts` ligadas a la empresa con `.bind`). Permisos `list`, `create` y `update.companies.billing`.
  - **El dueño de la empresa:** sección Facturación en su **Perfil** (`src/app/tenant/app/profile/page.tsx`, acciones en `tenantBilling-actions.ts`). Solo el usuario `owner` la ve.
- Pestañas del componente: **Conexión** (proveedor, ambiente, usuario y contraseña), **Datos del emisor**, **Certificado (CSD)** y **Facturas** (solo con configuración guardada).
- Botones: **Probar conexión**, **Timbrar factura de prueba** (solo en Pruebas, con CSD y permiso de editar; descarga el XML) y **Guardar configuración** (guarda y, si se eligieron archivos, sube el CSD).
- **Facturas:** lista de CFDI timbrados con su estatus (Vigente, Cancelación solicitada, Cancelada) y botón **Cancelar** con motivo del SAT; el motivo 01 pide el UUID que sustituye (`src/components/settings/CfdisPanel.tsx`, esquema en `src/schemas/cancelCfdi.schema.ts`).
- Los archivos del CSD pasan por la server action en base64 (`src/lib/swSapien/csd.ts`) y nunca se guardan en el ERP.

**Pendientes**

- [x] Probar en el navegador la cancelación de `PRUEBA-1` en los tres lugares. Hecho (09/12/2026).
- [ ] Mostrar el PDF del CFDI y su descarga desde la lista de facturas.
- [ ] Actualizar el estatus de una cancelación solicitada cuando exista la consulta al SAT en el back.

### 04/12/2026 (tarde): módulo de Productos (primera versión)

**Cambios**

- **Páginas** (host de empresa, el proxy reescribe `/app` a `/tenant/app`):
  - `/app/products/list`: lista en tarjetas o tabla, búsqueda, filtro activos/inactivos, paginación y botón "Nuevo"; con `?id=` muestra la ficha.
  - `/app/products/create`: alta.
  - Si la empresa no tiene el módulo `products` se muestra un aviso; solo el dueño ve "Nuevo" y "Editar" (el back también lo valida).
- **Ficha del producto** (`src/components/products/ProductForm.tsx`): abre en solo lectura; **Editar** habilita los campos del mismo producto, con **Cancelar** y **Guardar**. Pestañas: Información general, Clasificación (categoría, marca, etiquetas) y Fiscal (clave SAT).
- Acciones en `src/app/actions/products-actions.ts`; esquema en `src/schemas/product.schema.ts`; tipos en `src/lib/products/interface.ts`.
- **Componentes genéricos nuevos** (`src/components/ui/form/`):
  - `FormLayout` con modo ver/editar: props `readMode`, `canEdit`, `submitLabel` y `resetAfterSave` (el alta queda limpia después de guardar; Next conserva el estado de las páginas visitadas). Los campos van dentro de `<FormFields>` para deshabilitarse; el estado se lee con `useFormEditing()`.
  - `useCombobox`: lista desplegable con búsqueda sin acentos, flechas, Enter, Escape y opción "Crear". Base del futuro `FieldMany2one`.
  - `FieldAutocomplete`: selector tipo m2o sobre textos (marca, categoría) con los valores que ya existen.
  - `FieldTags`: etiquetas como chips, tipo m2m sobre textos.

**Pendientes**

- [x] ~~**Prioritario: unificar rutas.**~~ Hecho el 05/12/2026. Una sola página `/app/products/products` para lista (`?`), ficha (`?id=`) y alta (`?view_type=form`), como Empresas; cada catálogo con su ruta (`/app/products/uom`, ...). Juntar `products/list` y `products/create`, actualizar enlaces y quitar las carpetas viejas. En el admin, ajustar los submenús del módulo (quitar "Nuevo", "Todos" → `/app/products/products`).
- [x] Probar en el navegador el alta, la edición, la desactivación y los selectores de marca, categoría y etiquetas. Hecho (09/12/2026).
- [ ] Ponerle `resetAfterSave` al alta de Empresas (mismo problema de estado conservado).
- [x] ~~Componentes `FieldMany2one` (con búsqueda contra el back), `FieldMany2many` y `FieldOne2many`.~~
- [x] ~~Pantallas de Unidades de medida e Impuestos~~ (las listas de precio pasaron a precios dentro del producto). Falta **Atributos y variantes**.

### 05/12/2026: rutas unificadas, R2 y galería de productos

**Cambios**

- **Rutas de Productos unificadas** en `/app/products/products` (`src/app/tenant/app/products/products/page.tsx`): lista (sin parámetros), ficha (`?id=`) y alta (`?view_type=form`), como Empresas. Se borraron `products/list` y `products/create`. En el admin, el submenú "Nuevo" quedó inactivo y "Todos" apunta a `/app/products/products`. Cada catálogo tendrá su ruta (`/app/products/uom`, ...).
- **Galería de imágenes del producto** (hasta 5; la primera es la principal):
  - Componente genérico nuevo `FieldImages` (`src/components/ui/form/FieldImages.tsx`): agregar varias (clic o arrastrar), quitar y mover con flechas; respeta el modo solo lectura de `FormLayout`.
  - Todo se aplica al presionar **Guardar** (Cancelar no toca R2), en este orden para no pasar de 5: quitar las eliminadas, subir las nuevas y acomodar el orden final (`saveGallery` en `ProductForm.tsx`; acciones `addProductImage` y `setProductImages`).
  - La lista en tarjetas muestra la imagen principal.
- `FieldImage` (una sola imagen) también respeta el modo solo lectura.
- `apiRequest` acepta `file` para mandar bytes en lugar de JSON (`Content-Type` del archivo y `X-File-Name`).
- `next.config.ts`: `experimental.serverActions.bodySizeLimit = "3mb"` (las imágenes pasan por server actions).

**Pendientes**

- [x] ~~`docker compose up -d --build` del front.~~
- [x] ~~Catálogo de **Unidades de medida**, `FieldMany2one` y más campos del producto~~ (ver 05/12/2026 tarde).

### 05/12/2026 (tarde): unidades, empaques, precios y vista de fichas

**Cambios**

- **Unidades de medida** (`/app/products/uom`): lista agrupada por categoría con su equivalencia ("1 g = 0.001 kg"), ficha ver/editar y alta. Categoría y factor se bloquean en la referencia y en las unidades en uso.
- **Pestaña Unidades del producto** (`ProductUomsTab.tsx`): unidad base, de compra y de venta (solo opciones válidas; al cambiar la base, compra y venta regresan a la base), tabla de empaques y **Peso y medidas** (kg, m³, cm) con el botón "Calcular volumen con las medidas".
- **Pestaña Precios de venta** (`ProductPricesTab.tsx`): renglones de `pricelist` (nombre, cantidad mínima, precio fijo). El primero es el "Precio de venta" que sale en tarjetas y tabla.
- **Pestaña Contabilidad** (antes Fiscal): política de facturación (Cantidades ordenadas / entregadas) y clave SAT.
- **Componentes genéricos nuevos** (`src/components/ui/form/`):
  - `FieldMany2one`: id de un registro con lista filtrable (sin acentos), grupos, `onChange`; modo texto con `allowCreate` (marca, categoría).
  - `FieldOne2many`: tabla editable con `useFieldArray` (`keyName: "_key"` para no pisar el `id` de los renglones).
- **Ficha de cualquier registro (`FormLayout` con `readMode`)**: Editar / Cancelar / Guardar arriba del formulario; en solo lectura los campos se ven como texto normal y no en gris (`globals.css`, `form[data-readonly]`).
- **Paginador "3 / 25 ‹ ›"** en la ficha (`RecordPager` en `components/ui/navigation`) con los mismos filtros de la lista; `listHref` (`lib/listParams.ts`) conserva búsqueda, estatus, página y vista al ir y volver.
- **Tarjetas de productos compactas**: imagen arriba, de 2 a 6 por fila según la pantalla; toda la tarjeta abre la ficha.
- **Regla:** las rutas y constantes que usan páginas de servidor van en `lib/` (ej. `lib/products/routes.ts`), nunca exportadas desde un componente `"use client"` (en el servidor llegan como función).

### 07/12/2026: catálogos del SAT e impuestos

**Cambios**

- **Clave SAT con búsqueda** en el producto y en la unidad: `FieldMany2one` ahora acepta `loadOptions` (busca en el back mientras escribes, 250 ms después de la última tecla), `emptyValue`, `showRawValue`, `emptySearchText` y `suggestionsTitle`. Sin escribir muestra las claves "Más usadas en tu empresa".
- **Impuestos** (`/app/products/taxes`): lista, ficha y alta. La tasa se captura en % (16) y se guarda de 0 a 1; Cuota en pesos por unidad; Exento sin tasa. Los datos fiscales se bloquean si ya lo usan productos.
- **Componente genérico `FieldMany2many`**: ids de varios registros como chips con X, lista con búsqueda y grupos, Retroceso quita el último.
- **Contabilidad del producto**: objeto de impuesto, impuestos de venta y de compra (IVA 16% por defecto). Con objeto 01 o 03 se quitan los impuestos de venta.
- **Precio con impuestos** (de referencia, con los impuestos de venta del producto): columna "Con impuestos" en Precios de venta y en la tabla de productos, y una línea en cada tarjeta. El cálculo exacto del CFDI lo hace Facturación (`priceWithTaxes` en `lib/taxes/interface.ts`).

**Pendientes**

- [x] Agregar en el admin el submenú **Impuestos → `/app/products/taxes`**. Hecho (09/12/2026).
- [x] **Atributos y variantes:** resuelto sin variantes; las presentaciones se agrupan con el campo Familia (08/12/2026).

### 07/12/2026 (tarde): importación/exportación, búsqueda en tiempo real, skeletons y acciones de lista

**Cambios** (probado y validado en local: importación de 403 productos)

- **Componentes genéricos nuevos de listas** (`src/components/ui/list/`):
  - `ListSearch`: buscador en tiempo real (en todas las listas): busca desde 3 letras y 400 ms después de la última tecla, sin llenar el historial; con 1-2 letras avisa "Escribe al menos 3 letras". En qué campos busca lo decide el back. Con `filterGroups` muestra el menú **Filtros** (resaltado con el número de filtros activos). `ListToolbar` acepta `filterGroups` y `searchPlaceholder`.
  - `ListActionsMenu`: menú de engrane con acciones (deshabilitadas sin selección, en rojo las peligrosas).
  - `useListSelection` + `SelectionBar`: checks de la tabla, "Seleccionar los N que cumplen el filtro"; se limpia al cambiar de página, filtros u orden.
  - `SortableHeader`: encabezado que ordena en el back (`?order=columna:asc|desc`): asc, desc y por defecto.
- **Skeletons al navegar** (`components/ui/navigation/PendingNavigation.tsx` y `components/ui/skeleton/ListSkeletons.tsx`): `PendingNavigationRoot` marca el área, `PendingSwap` cambia el contenido por su skeleton mientras llega la página y `PendingLink` navega dentro del área. Productos: skeleton de tabla o tarjetas al buscar, filtrar, ordenar o paginar, y de formulario al usar ‹ › en la ficha.
- **`ImportDialog`** (`src/components/ui/import/`): importación en dos pasos para cualquier módulo. Al elegir el archivo se copia en memoria y se revisa; con errores pide elegir el archivo corregido; se confirma lo mismo que se revisó.
- **Productos:**
  - Engrane: en tarjetas Exportar e Importar; en la lista además Archivar, Reactivar y Eliminar sobre los seleccionados (confirmación con el número; los que no se pueden eliminar se ofrecen archivar).
  - Checks solo en la vista de lista. Orden por Nombre, Estatus, SKU, Tipo, Precio de venta, Marca, Familia y Categoría.
  - Descargas por route handler `/app/products/products/download` (`apiDownload` en `lib/api.ts`; el token no llega al navegador).
- **`lib/listParams.ts`:** `listHref` conserva todos los parámetros de la lista menos los del registro (`id`, `view_type`); nuevos `allValues` y `parseListOrder`.
- **Corregido:** el buscador pisaba lo que se escribía mientras llegaba el resultado (ahora solo se iguala a la URL cuando ésta cambia por fuera), y `fetchProducts` no mandaba `search` ni `active` al back (el orden de los parámetros los dejaba vacíos).
- Probado y validado en local: búsqueda en tiempo real, filtros, orden, skeletons y acciones de lista.
- `next.config.ts`: `bodySizeLimit` de server actions a 6 MB (Excel de hasta 5 MB).

**Pendientes**

- [ ] Conectar buscador, orden y acciones a otras listas cuando se definan sus columnas (Empresas, Usuarios...).

### 08/12/2026: módulo de Sucursales

**Cambios** (probado y validado en local)

- **Sucursales** (`/app/branches/branches`, módulo `branches-tenants`): vista de tarjetas (sin tabla, importación ni búsqueda avanzada) con búsqueda en tiempo real, filtro de estatus y la Matriz primero; cada tarjeta muestra código y rol, Matriz y estatus, ciudad, responsable, teléfono, cómo se surte y de cuál sucursal, y CP de expedición.
- **Ficha y alta** (`components/branches/BranchForm.tsx`): General (nombre, código con la vista de sus series FGDL/NGDL/PGDL, responsable, teléfono y correo), Domicilio, Facturación (CP de expedición), Rol y abastecimiento ("Se surte de" solo con un CEDIS o una Mixta activa), Horario, Matriz y activa. Paginador ‹ › con skeleton. `BranchDelete` explica por qué no se puede eliminar y sugiere archivar.
- **Componentes genéricos nuevos:** `FieldsAddress` (domicilio; ya lo usa el formulario de Empresas) con `schemas/address.schema.ts` (`addressSchema`, `toAddressValues`, `formatAddress`), y `FieldSchedule` (horario semanal por día).
- Acciones en `app/actions/branches-actions.ts` (incluye `fetchTenantUserOptions`).

**Pendientes**

- [x] **Usuarios de la empresa:** hecho (ver la sección siguiente).

### 08/12/2026 (tarde): Usuarios, permisos y sucursal actual — fase terminada

**Cambios** (probado y validado en local; fase terminada hasta que se implemente algo nuevo)

- **Usuarios** (`/app/users/users`, módulo contratable `users-for-tenants`): lista con búsqueda en tiempo real y filtro de estatus; ficha y alta en dos pestañas:
  - **Información general:** nombre, correo, puesto (elige uno existente o crea otro, como Marca y Categoría), teléfono, sucursales con la de por defecto, y activo. Al dar de alta o **Restablecer contraseña** se muestra UNA vez la temporal (`ui/modal/SecretDialog.tsx`).
  - **Permisos** (`TenantUserPermissions.tsx`): por módulo contratado y por submenú (Productos, Unidades de medida, Impuestos): Puede leer/crear/editar/eliminar y cada campo Visible, Solo lectura u Oculto (botones "Todos…"), aviso si se restringe un obligatorio, y **copiar permisos** de otro usuario. El alta empieza sin acceso a nada; al dueño no se le asignan (tiene todo) y nadie cambia los suyos ni da lo que no tiene.
- **Permisos aplicados en todas las pantallas** (`lib/tenantAuth/access.ts` `moduleAccess`, mismas reglas que el back): Productos, Unidades, Impuestos, Sucursales y Usuarios muestran Nuevo, Editar, Eliminar, Importar, Archivar/Reactivar según el permiso; el menú solo trae los módulos y submenús que puede leer.
- **Componentes genéricos nuevos:**
  - `ui/form/FormTabs.tsx`: pestañas del formulario (también en ProductForm).
  - `ui/form/fieldAccess.ts` + `FieldWrapper name` + `FormLayout fieldAccess`: campos ocultos o de solo lectura por permiso en cualquier formulario. `ui/form/FieldRestricted.tsx` para campos compuestos (one2many, horario).
- **Sucursal actual:** `BranchSwitcher` en la barra superior; cookie `erp_branch` y header `X-Branch-Id`.
- **Contraseña temporal:** la tarjeta dice cuántas veces más se puede posponer y cuándo vence; en el 4.º inicio de sesión ya no se pospone (solo **Salir**) y `TenantShell` muestra solo la tarjeta hasta cambiarla.

**Pendientes**

- [ ] Cerrar sesiones al cambiar la contraseña (ver el pendiente del back).
- [ ] "Olvidé mi contraseña" (requiere envío de correos).


### 09/12/2026: catálogo de Clientes

**Cambios** (pendiente de probar en local)

- **Clientes** (`/app/clients/clients`, módulo `catalog-clients`): lista en tabla y tarjetas con búsqueda en tiempo real, filtros (estatus, contado/crédito), orden por columna, selección y engrane (Exportar, Importar, Archivar, Reactivar, Eliminar; en tarjetas solo Exportar e Importar), skeletons y paginador ‹ › en la ficha. Descargas por `app/tenant/app/clients/clients/download`.
- **Ficha** (`components/clients/ClientForm.tsx`) en pestañas: Información general (código automático, actividad como Marca, etiquetas, domicilio opcional), Datos fiscales, Ventas y crédito (lista de precios, vendedor, días y límite, forma y método de pago; con crédito sugiere PPD), Contactos (un principal) y Domicilios de entrega. El aviso de RFC repetido se muestra al guardar.
- **Componentes genéricos nuevos:**
  - `ui/form/FieldsFiscal.tsx` + `schemas/fiscal.schema.ts`: RFC, razón social, régimen, CP fiscal y uso de CFDI (para Clientes, después Proveedores y Empresas).
  - `ui/form/FieldRecordList.tsx`: renglones con muchos campos como tarjetas editadas en un diálogo (Cancelar regresa el renglón; Aceptar valida).
  - `lib/sat/catalogs.ts`: regímenes, usos de CFDI, formas y métodos de pago.
  - `ImportDialog` acepta `keyLabel` e `itemsLabel` (Productos sigue igual).
- Permisos aplicados con `moduleAccess` y `fieldAccess`, como en los demás módulos.

**Pendientes**

- [x] Probar en el navegador el alta, la edición, los contactos y domicilios, la importación y la exportación. Hecho (10/12/2026).
- [ ] Pasar el formulario de Empresas a `FieldsFiscal`.
- [ ] **Saldo del cliente (al crear Facturación y Cobranza):** mostrar en la tarjeta y la ficha del cliente el **adeudo**, lo **vencido** y el **crédito disponible** (límite − adeudo − pedidos sin facturar).


### 09/12/2026 (tarde): catálogo de Proveedores y scroll fijo

**Cambios** (pendiente de probar en local)

- **Proveedores** (`/app/suppliers/suppliers`, módulo `catalog-suppliers`): lista en tabla y tarjetas como Clientes, con filtros de estatus, contado/crédito, origen y moneda, y orden por tiempo de entrega.
- **Ficha** (`components/suppliers/SupplierForm.tsx`): Información general (origen y moneda; extranjero propone `XEXX010101000`), Datos fiscales (sin uso de CFDI, ID fiscal extranjero, correos de facturación), Compras y crédito (comprador, tiempo de entrega, pedido mínimo, crédito con motivo e historial), Cuentas bancarias (tarjetas con diálogo, CLABE validada, una principal; cambiarlas pide motivo y muestra el historial enmascarado) y Contactos.
- **Componentes genéricos nuevos:**
  - `ui/history/HistoryTable.tsx` (tabla de historiales de solo lectura) y `ui/history/CreditHistory.tsx` (Clientes y Proveedores; reemplaza a `ClientCreditHistory`). De contado a un límite, la diferencia se muestra como aumento.
  - `FieldsFiscal` acepta `withCfdiUse`.
- **Scroll fijo a partir de tablet** (en móvil, scroll normal):
  - `ui/list/ListLayout.tsx` (`ListLayout`, `ListBody`, `STICKY_HEAD`, `TABLE_WRAPPER`): título, buscador y filtros fijos, paginación fija y solo el cuerpo con scroll; encabezados de tabla pegados. En Productos, Clientes, Proveedores, Sucursales, Usuarios, Unidades e Impuestos.
  - `FormLayout fullHeight`: breadcrumbs, título, botones y pestañas fijos; solo `FormFields` hace scroll. `FormFields` acepta `footer` (va con el scroll y no se bloquea en solo lectura; ej. Restablecer contraseña).
  - `TenantShell`: el contenido es columna flex en md.
- El buscador de las listas ya no muestra el historial de autocompletado del navegador (`autoComplete="off"`).

**Pendientes**

- [x] **Pestaña "Condiciones de pago" en la ficha del proveedor.** Hecho (10/12/2026).
- [x] Probar Proveedores en el navegador (cuentas y su historial, crédito, importación y exportación). Hecho (10/12/2026).
- [x] Probar el scroll fijo en listas y fichas; decidir si se aplica al panel del admin. Probado (11/12/2026); el panel del admin se queda sin scroll fijo.
- [ ] **Saldo del proveedor (al crear Compras y Cuentas por pagar):** mostrar adeudo, vencido y crédito disponible en la tarjeta y la ficha.

### 10/12/2026: condiciones de pago del proveedor

**Cambios** (probado en el navegador)

- Pestaña **Condiciones de pago** en `components/suppliers/SupplierForm.tsx`, entre Compras y crédito y Cuentas bancarias: `FieldRecordList` con tarjetas ("Pago puntual · 2 % · Hasta 10 días de la fecha de factura", más monto mínimo, vigencia, forma de pago y notas) y diálogo con nombre, días, descuento %, monto mínimo (monetario en la moneda del proveedor), vigencia desde/hasta (`FieldDate`), forma de pago requerida y notas.
- Aviso explicativo: los días cuentan desde la fecha de la factura del proveedor, el descuento va sobre el subtotal y los impuestos bajan en proporción ($11,600 con 2 % → $11,368).
- `lib/suppliers/interface.ts` (`ISupplierPaymentTerm`, `paymentTerms`) y `schemas/supplier.schema.ts` (renglón validado; la vigencia no termina antes de empezar y los días no pasan los días de crédito). No viajan en el Excel.

**Pendientes**

- [ ] Con Compras y Cuentas por pagar: mostrar y aplicar las condiciones de pago en la factura de compra y en el pago (ver el README del back).
- [x] Probar el scroll fijo en listas y fichas; decidir si se aplica al panel del admin. Probado (11/12/2026); el panel del admin se queda sin scroll fijo.
- [x] Inventario: primera fase (ver abajo).
- [ ] "Olvidé mi contraseña".


### 10/12/2026 (tarde): Almacenes, ubicaciones e Inventario (primera fase)

**Cambios** (pendiente de probar todo en el navegador). Documento de reglas: **Reglas de Inventario**.

- **Almacenes** (lista en tarjetas y ficha; también en la pestaña Almacenes de la sucursal): uso del almacén, domicilio copiado de la sucursal y "Controla ubicaciones".
- **Ubicaciones** (pestaña de la ficha del almacén): árbol con buscador, alta y edición en diálogo, Excel (importar y descargar).
- **Configuración** (`/app/branches/settings`, pestaña Inventario; `components/inventory/InventorySettingsForm.tsx`).
- **Productos**, pestaña Inventario: trazabilidad (control, caducidad, vida útil) y **Ubicación fija por almacén** (`components/products/ProductFixedLocations.tsx`, `FieldOne2many` con almacén y ubicación; requiere permiso de Inventario para listar almacenes).
- **Inventario** (`/app/branches/inventory`, `components/inventory/`):
  - `InventoryTabs`: Existencias (`StockList`, con kardex por producto en `KardexDialog`), Documentos (`DocumentsList`) y Conteos (`CountsList`).
  - `InventoryDocumentForm`: carga inicial, consumo interno, ajuste y traspaso; renglones con `FieldRecordList` cuyos campos cambian según la trazabilidad (lote, caducidad, series). Al elegir el producto se propone su ubicación fija (origen y destino). Botones de pedir autorización, autorizar, rechazar con motivo, aplicar/enviar y cancelar.
  - `TransferReceipt`: recepción de un traspaso en tránsito, con la ubicación destino por renglón (propone la fija).
  - `InitialLoadImport` (Excel de carga inicial), `CountStartForm` y `CountForm` (conteos).
  - `DocumentsList`: botones Traspaso, Ajuste y Consumo interno; filtro En tránsito; columna origen → destino.
- `lib/inventory/` (interface y routes), `app/actions/inventory-actions.ts`, `schemas/inventory-document.schema.ts`.

**Pendientes**

- [x] Probado en el navegador (10/12/2026): carga inicial manual, consumo interno con autorización y traspaso entre almacenes de la misma sucursal (General → Merma), con existencias y kardex.
- [x] Probar en el navegador: **ajuste** (sobrante y faltante, autorizar y rechazar), **conteo** (por ubicaciones, con diferencia → ajuste pendiente), **traspaso entre sucursales** (enviar, en tránsito, recibir con ubicación), carga inicial por Excel y por conteo, producto por serie, ubicación fija propuesta y salida sin existencia suficiente. **Probado en el navegador (11/12/2026); el comité revisó el flujo y lo aprobó.**
- [x] Bloquear movimientos de ubicaciones en conteo y protecciones con existencias (ver el README del back).
- [x] Restricciones homogéneas por módulo (ver el README del back): un campo oculto desaparece en todas las vistas del módulo (lista, tarjetas, ficha). Primer caso, "Costos" en Sucursales/Inventario: quitar costo, valor y totales en Existencias, kardex, documentos y conteos; sin carga inicial en almacenes valuados.
- [x] Total en $0.00 en consumo interno, ajustes y traspasos (se corrige en el back; revisar que el documento muestre el costo de salida).
- [x] Reacomodo entre ubicaciones del mismo almacén: permitir en el traspaso el mismo almacén como destino, pidiendo la ubicación destino.
- [x] Estatus "Listo" con folio de seguimiento (ver el README del back): botón para confirmar el borrador como listo; el folio se muestra desde ahí en la lista y el título.
- [x] **Valor en Existencias (bug):** `StockList` muestra "-" en el valor de almacenes no disponibles; debe mostrarlo en todos los valuados (Merma, consignación en cliente) y "-" solo en consignación de proveedor. El back debe mandar `valued` por renglón.
- [x] **Encabezado del kardex:** al abrirlo desde un renglón se filtra por ese almacén, pero el costo promedio, la existencia valuada y el valor son de toda la empresa. Decirlo en el texto (ej. "Empresa: 41 pza valuadas · $123.41") para no confundir.
- [ ] Ejercicio de flujo de punta a punta.
- [ ] Kardex avanzado por almacén (al final).
- [x] Probar el scroll fijo (11/12/2026; el panel del admin se queda igual).
- [ ] "Olvidé mi contraseña".


### 11/12/2026: estados de los documentos, acciones en permisos, costos restringidos y correcciones de Inventario

**Cambios** (pendiente de probar en el navegador lo marcado abajo; ver el README del back)

- **Componentes genéricos nuevos:**
  - `ui/DocumentStatusBar.tsx`: barra de pasos del documento junto al título (actual resaltado; cancelado aparte con los pasos apagados).
  - `ui/history/StatusHistory.tsx`: historial de estados al pie del documento (sobre `HistoryTable`).
- **Documentos de inventario** (`InventoryDocumentForm`): botones según el estado: Eliminar (borrador sin folio), Confirmar, Aplicar / Aplicar traspaso / Enviar, Pedir autorización, Retirar solicitud, Regresar a borrador, Cancelar (con folio). `documentStatusSteps` en `lib/inventory/interface.ts`; filtro Confirmados en la lista.
- **Permisos** (`TenantUserPermissions`): bloques "Acciones de la vista" y "Acciones de los documentos" por sección (`operations` del catálogo); quien edita no da lo que no tiene. `canOperate` en `lib/tenantAuth/access.ts`; la página de Inventario arma `InventoryOperations` y oculta botones (crear cada tipo, conteos, confirmar, aplicar, recibir, regresar, cancelar, terminar conteo). Sin permiso, la URL de alta muestra "No tienes permiso".
- **Costos restringidos:** `showCosts`/`captureCosts` desde `access.fields.costs`: sin columnas de costo y valor en Existencias y kardex, sin total en Documentos, sin campo de costo en renglones y conteos; sin Carga inicial (ni Excel ni conteo de carga inicial). `moneyText` acepta null ("-").
- **Reacomodo:** el mismo almacén aparece como destino del traspaso si controla ubicaciones ("Reacomodo entre ubicaciones"); valida que la ubicación destino sea otra.
- Costo total en documentos aplicados (salidas y traspasos al promedio; ajuste: efecto neto). Valor de Merma y consignación en cliente en Existencias. Encabezado del kardex: "Movimientos del almacén X. Toda la empresa: …".

**Pendientes**

- [x] Probar en el navegador: ciclo de estados (confirmar, regresar a borrador, cancelar, eliminar) y su historial; permisos por acción (quitar Aplicar, Crear ajustes…); usuario con Costos ocultos y de solo lectura; reacomodo; traspaso bloqueado por conteo abierto; eliminar almacén o ubicación en uso; más lo pendiente de ayer (ajuste, conteo, traspaso entre sucursales, series, carga inicial por Excel y por conteo). **Probado en el navegador (11/12/2026); el comité revisó el flujo y lo aprobó.**
- [x] **Comentarios del comité (11/12/2026), hechos el 12/12** (detalle en el README del back): 1) kardex con Origen y Destino con ubicación; 2) ubicación destino sugerida (fija → con existencia → Recepción); 3) "Recibe traspasos de" en el almacén; 4) Surtió y Recibió (almacenista); 5) motivo opcional en traspasos; 6) existencias en sucursal y global en el producto, con desglose en la ficha; 7) sucursal actual como filtro de Existencias, restringido a las sucursales del usuario.
- [ ] Backorder (envío parcial con pendiente), después de los comentarios del comité.
- [ ] Ejercicio de flujo de punta a punta.
- [ ] Kardex avanzado por almacén (al final).
- [ ] "Olvidé mi contraseña".


### 12/12/2026: comentarios del comité en Inventario

**Cambios** (probado en el navegador; ver el README del back)

- **Kardex:** columnas Origen, Destino y Lote / serie.
- **Traspasos:** ubicación destino sugerida (`lib/inventory/suggest.ts`: `suggestDestLocation`, `destLocationOptions`; sugeridas primero con "Fija" o "N en existencia"), en el renglón, al cambiar el destino y en `TransferReceipt`. El destino se filtra por "Recibe traspasos de". Motivo opcional. La recepción solo la ve la sucursal destino (la de origen ve un aviso).
- **Almacenistas:** `components/inventory/StaffPanel.tsx` (Surtió / Recibió) arriba de los botones; se piden al aplicar, enviar, autorizar o recibir; entre sucursales cada lado edita el suyo. Configuración › Inventario › **Almacenistas** (puestos de empleados o de usuarios).
- **Almacenes:** campo "Recibe traspasos de" (`FieldMany2many`) en la ficha.
- **Existencias:** filtro "Sucursal" con la sucursal actual por defecto y "Todas mis sucursales". `FilterGroup.defaultValue` en `lib/listSearch.ts` / `ListSearch` (genérico: al quitarlo queda "all").
- **Productos:** `ProductStock` (tarjeta: "Sucursal: X · Global: Y", cero en rojo), columnas Sucursal y Global en la tabla y `ProductStockDetail` (desglose por almacén) en la pestaña Inventario de la ficha.

**Pendientes**

- [x] Sucursal actual también en Documentos y Conteos. Hecho, ver abajo.
- [x] Backorder (envío parcial con pendiente). Hecho, ver abajo.

### 12/12/2026 (tarde): Inventario como módulo contratable, sucursal en Documentos y Conteos, y backorder

**Cambios** (probado en el navegador; ver el README del back)

- **Menú de Inventario:** las páginas pasan a `app/tenant/app/inventory/{warehouses,stock,settings}` (submenús Almacenes · Inventario · Configuración). Las rutas viejas `/app/branches/{warehouses,inventory,settings}` redirigen. `INVENTORY_REQUIRED_MODULES` en las páginas; la pestaña Almacenes de la sucursal solo aparece con Inventario contratado.
- **Sucursal en Documentos y Conteos:** `branchFilterGroup()` en `lib/inventory/routes` (prop `branchFilter` en `StockList`, `DocumentsList` y `CountsList`, con la sucursal actual por defecto). El almacén origen de un documento y el de un conteo nuevo solo ofrecen los de las sucursales del usuario.
- **Backorder:** `components/inventory/ShortageDialog.tsx` ("No alcanza la existencia": pedido, disponible, se envía y falta por renglón). Al aplicar o enviar un traspaso, `apply()` consulta `fetchTransferAvailability`; si falta, el diálogo ofrece dejar pendiente (por defecto), cerrar el faltante con motivo (solo con la configuración y la acción «Cerrar faltantes sin pendiente») o no enviar.
  - Nota con ligas entre el original y el pendiente (con `Link`, sin recargar la página); el renglón muestra "Pedido X · enviado Y".
  - Etiqueta **Backorder** en el título del documento y en la columna Tipo de la lista (al pasar el mouse dice de qué traspaso viene).
  - Configuración › Inventario › **Traspasos sin existencia suficiente**: opción propuesta y "Permitir cerrar el faltante sin pendiente". Con el interruptor apagado, la opción propuesta queda fija en dejar pendiente.
- **Filtros de Documentos:** Estatus › **Pendientes (sin aplicar)** y Backorder › **Solo backorders**, combinables con Sucursal y Almacén.
- El formulario del documento usa `key={id-updatedAt}` para que al navegar entre documentos no se quede con los datos del anterior.

**Pendientes**

- [ ] Recepción parcial (por definir alcance y políticas).
- [ ] Revisar si el folio en el Kardex también debe navegar con `Link` (hoy recarga la página).
- [ ] Ejercicio de flujo de punta a punta; kardex avanzado por almacén (al final); "Olvidé mi contraseña".

### 12/12/2026 (noche): recepción parcial de traspasos y Compras (primera parte)

**Cambios** (ver el README del back para las políticas de Compras)

- **Recepción parcial de traspasos:** `TransferReceipt` con la columna **Recibido** (cantidad, o las series que llegaron con casillas) y la ubicación destino solo en lo que llegó. Si falta algo, `components/inventory/ReceiptDifferenceDialog.tsx` ("No llegó todo": enviado, recibido y falta) ofrece dejarlo en tránsito (traspaso nuevo ligado, por defecto), cerrarlo como faltante con motivo (configuración y acción «Cerrar faltantes al recibir») o no recibir.
  - `components/inventory/BackorderBadge.tsx`: **Backorder** (amarillo, faltó al enviar) o **Por recibir** (azul, no llegó al recibir), en el título del documento y en la lista. Las notas de liga dicen "Lo que no llegó sigue en tránsito en…" / "No llegó al recibir…". El renglón muestra "Pedido X · enviado Y · recibido Z".
  - Configuración › Inventario › **Recepción de traspasos incompleta**; el filtro de Documentos se llama "Solo backorders y por recibir".
- **Configuración de faltantes en traspasos:** con el interruptor apagado, la opción propuesta queda fija en dejar pendiente; texto de ayuda corregido.
- **Compras (módulo `purchase-purchase`, la llave creada en el admin; `PURCHASES_MODULE` en `lib/purchases/routes.ts`)**: páginas `app/tenant/app/purchases/{quotations,orders,settings}`; `receipts` y `returns` con aviso de "próximamente".
  - `components/purchases/PurchasesPage.tsx` (lista, ficha y alta de las dos vistas), `PurchasesList.tsx`, `PurchaseOrderForm.tsx` y `PurchaseSettingsForm.tsx`; `lib/purchases/{interface,routes}.ts`, `app/actions/purchases-actions.ts`, `schemas/purchase-order.schema.ts`.
  - Cotización: proveedor y producto con búsqueda en el back (proponen moneda, comprador, nombre e impuestos de compra), renglones con `FieldOne2many` (cantidad, precio, descuento, impuestos e importe), totales en vivo y total en pesos si es USD. Botones de flujo según estado y permisos (Marcar como enviada, Regresar a borrador, Confirmar orden, Cancelar con motivo); al confirmar pasa a Órdenes de compra. La orden muestra la tabla de recepción (pedido, recibido, pendiente) y la bitácora de estados.
  - Listas con buscador, filtros (Sucursal con la actual por defecto, Estatus con "Pendientes de recibir", Moneda), columnas ordenables, avance de recepción y paginador en la ficha.

**Pendientes**

- [x] Compras fase 2: Recepciones (con cuarentena) y Devoluciones; marca "Requiere inspección" en el producto. Hecho, ver abajo.
- [ ] Compras: importación y exportación por plantilla; compra por empaque o unidad de compra.
- [ ] Revisar si el folio en el Kardex también debe navegar con `Link` (hoy recarga la página).
- [ ] Ejercicio de flujo de punta a punta; kardex avanzado por almacén (al final); "Olvidé mi contraseña".

### 14/12/2026: Compras fase 2 (recepción, cuarentena y devolución) y recepción con acomodo

**Cambios** (probado en el navegador; ver el README del back para el flujo)

- **Orden de compra:** botón **Recibir** (confirmada o recibida parcial) con `components/purchases/ReceiveDialog.tsx`: lo que llegó por renglón (por defecto lo pendiente), lote y caducidad o series según el producto (etiqueta "Inspección"), Recibió, tipo de cambio del día en USD y, si queda pendiente, dejarlo abierto con el proveedor o cerrarlo con motivo. Botón **Cerrar lo que falta** (recibida parcial). Nota con las ligas a sus recepciones y devoluciones; la tabla de recepción muestra pedido, recibido, devuelto y pendiente.
- **Recepciones y Devoluciones:** `components/purchases/PurchaseDocsPage.tsx` (lista y detalle), `PurchaseDocsList.tsx` (filtro "Con algo en Cuarentena" en recepciones) y `PurchaseReceiptView.tsx` (renglones con lote o serie, ubicación, costo, devuelto e inspección; **Liberar** —pasa a Recepción—, **Rechazar** y **Devolver** por renglón, con motivo y quién lo hizo).
- **Inventario › Por acomodar** (`components/inventory/PutawayList.tsx`, pestaña `?tab=putaway`): lo que está en Recepción con los documentos y las OC de origen (si un renglón junta varias, todas con su cantidad; el buscador las encuentra todas), cuánto lleva ahí y la ubicación sugerida ("(fija)" o "(con existencia)"); se marca, se ajusta cantidad y ubicación, se elige Acomodó y se aplica el acomodo (uno por almacén). Buscador por producto, SKU, lote o folio y filtro de sucursal.
- **Existencias:** lo que está en Recepción dice "Por acomodar" y lo de Cuarentena "En cuarentena" (no disponible).
- **Producto:** interruptor "Requiere inspección de calidad" en la pestaña Inventario.
- Tipos nuevos en `lib/inventory/interface.ts`: Recepción de compra, Devolución a proveedor y Acomodo (se ven en Documentos y el kardex; solo lectura).

**Pendientes**

- [x] Aviso de lote caducado o por caducar al recibir; "En Recepción" en minutos. Hecho, ver abajo.
- [ ] Compras: importación y exportación por plantilla; compra por empaque o unidad de compra.
- [x] Revisar si el folio en el Kardex también debe navegar con `Link` (hoy recarga la página). Hecho, ver abajo.
- [x] Ejercicio de flujo de punta a punta. Hecho con el comité; kardex avanzado por almacén (al final); "Olvidé mi contraseña".

### 14/12/2026 (tarde): ubicación fija al acomodar, avisos de caducidad y ejercicio con el comité

**Cambios** (probado en el navegador con el comité)

- **Por acomodar:** casilla "Guardar como ubicación fija" (marcada por defecto) en los renglones cuyo producto no tiene ubicación fija en ese almacén, solo para quien puede editar ese campo de Productos; el mensaje final dice cuántas se guardaron. "En Recepción" muestra minutos cuando lleva menos de una hora.
- **Recibir (Compras):** la caducidad ya pasada se marca en rojo ("Ya caducó: no contará como disponible") y, al aplicar, los lotes caducados o por caducar salen en un aviso ("Recepción aplicada con avisos").
- **Devolver (Compras):** campo "Sale de" para elegir la ubicación donde está la mercancía (por defecto donde se recibió; si ya se acomodó, su rack). Antes solo salía de Recepción.
- **Kardex:** el folio navega con `Link` (ya no recarga la página).
- **Nuevo conteo:** `CountStartForm` pasa `readMode={false}`; sin eso `FormLayout` no pintaba el botón **Iniciar conteo**. Los demás formularios sin `readMode` traen sus propios botones.
- **Guion de demostración** (documento compartido): siete ejercicios de Compras e Inventario con lo que hay que revisar y preguntas para el comité; al comité le agradó el flujo.

**Pendientes**

- [x] Observaciones del comité sobre el ejercicio: hechas el 15/12, ver abajo.
- [ ] Conteo en estado "Contando": abrir listo para capturar, sin "Editar" (por confirmar).
- [ ] Compras: importación y exportación por plantilla; compra por empaque o unidad de compra.
- [ ] Kardex avanzado por almacén (al final); "Olvidé mi contraseña".
### 15/12/2026: observaciones del comité (Compras y renglones de documentos) — hecho

Recibidas el 14/12 después del ejercicio; implementadas el 15/12 (decisiones: columnas solo en renglones, contador solo en Órdenes, descripción no editable, comprador = usuario de la sesión). Detalle abajo.

1. **Columnas visibles en los renglones de los documentos** (empezando por la OC): en el componente genérico de renglones (`FieldOne2many`), cada documento marca qué columnas son opcionales (en la OC: descripción, descuento, impuestos, importe; producto, cantidad y precio siempre visibles) y un botón "Columnas" con casillas. Propuesta: la elección se guarda en el usuario (le sigue a cualquier equipo). *Por confirmar:* si aplica también a las columnas de las listas.
2. **Contador de días contra la fecha programada en la lista de OC:** columna "Entrega": confirmada o recibida parcial → "Faltan N días" / "Hoy" (amarillo) / "Atrasada N días" (rojo); recibida → días antes o después contra la fecha de recepción (KPI de cumplimiento del proveedor); sin fecha → "-". Filtro "Atrasadas". *Por confirmar:* si también va en Cotizaciones.
3. **Comprador en la lista de OC:** columna Comprador y filtro Comprador con "Mis compras" (el back ya filtra por `buyerId`).
4. **Usuario de la sesión como comprador automático en la OC.** Propuesta: siempre el de la sesión (hoy propone el comprador del proveedor), editable. *Por confirmar.*
5. **Marcar las OC con devoluciones:** etiqueta "Con devolución" en la lista y en el título de la ficha, y filtro "Con devoluciones" (renglones con `returnedQuantity > 0`).
6. **Carpintería de los renglones de captura** (componente genérico, todos los documentos):
   - Estilo tipo hoja de cálculo: campos al ras de la celda, sin margen ni borde propio; la celda activa con borde de color por dentro; error en rojo; renglones más bajos.
   - Navegación con teclado (propuesta): Tab o Enter a la siguiente celda; Enter en el último campo crea un renglón.
   - Productos: primera columna **SKU** (busca por SKU o nombre y al elegir muestra solo el SKU); segunda **Descripción** con el nombre del producto, **no editable**. *Por confirmar:* si en compras la descripción debe seguir editable (nombre como lo maneja el proveedor).


**Cambios del 15/12** (probado en el navegador con el comité)

- **Renglones tipo hoja de cálculo (genérico):** `FieldOne2many` con `variant="grid"` (campos al ras de la celda, celda activa con borde primario y error en rojo; Enter avanza a la siguiente celda y en la última crea un renglón) y `columnsKey` (botón **Columnas**; columnas con `optional` / `defaultHidden`; la elección se guarda por usuario con `app/actions/preferences-actions.ts`). Estilos `.one2many-grid` y `.cell-text` en `globals.css` (solo las celdas con un campo van al ras; no aplica dentro de diálogos), reutilizables en tablas que no usan el componente.
- **OC:** primera columna **SKU** (busca por SKU o nombre; al elegir muestra solo el SKU), **Descripción** con el nombre del producto sin editar; opcionales Descripción, Desc. %, Impuestos e Importe (`purchase-lines`). El comprador de una cotización nueva es el usuario de la sesión y ya no se toma del proveedor.
- **Documentos de inventario:** los renglones pasan de tarjetas con diálogo a la tabla tipo hoja de cálculo (`components/inventory/InventoryLineCells.tsx`), con columnas según el tipo: Tipo (ajuste), SKU, Descripción, Ubicación, Lote, Caducidad, Cantidad (en productos por serie, "N series" abre el diálogo de series), Unidad, Destino con la ubicación sugerida (traspaso), Costo unit. e Importe, y Pedido / enviado / recibido. Columnas por tipo de documento (`inventory-<tipo>-lines`). El conteo y la recepción de traspasos usan el mismo estilo.
- **Lista de OC:** columnas **Días** (contra la fecha programada: "Faltan N días", "Hoy", "Atrasada N días"; recibidas: "N días antes / tarde"; `deliveryCounter` en `lib/purchases/interface.ts`) y **Comprador**; filtros Estatus › **Atrasadas**, **Comprador** (con "Mis compras") y **Devoluciones** › "Con devoluciones"; etiqueta **Con devolución** en la lista y en el título de la ficha.
- **Selector de opciones (genérico):** la lista de `FieldMany2one` y `FieldMany2many` puede ser más ancha que el campo (hasta 28rem) y la pista ocupa como máximo el 60 %, para que en columnas angostas no se parta la etiqueta.


### 15/12/2026 (tarde): importación y exportación de órdenes de compra, y conteo listo para capturar

- **Compras › Exportar a Excel** (Cotizaciones y Órdenes): menú de acciones de la lista (`components/purchases/PurchasesActions.tsx`). Descarga por el route handler `app/tenant/app/purchases/download/route.ts` (`kind=template|export`, `view`), que interpreta los filtros de la URL igual que la lista (sucursal actual y "Mis compras" incluidos). Una fila por renglón.
- **Compras › Importar cotizaciones** (solo en Cotizaciones, con permiso de crearlas): reutiliza `ImportDialog` (revisar sin guardar, luego confirmar; todo o nada). Acciones `reviewPurchasesImport` / `applyPurchasesImport` en `purchases-actions.ts`; `PURCHASES_DOWNLOAD_PATH` y `purchasesTemplateHref` en `lib/purchases/routes.ts`; `lineRows` opcional en `IImportSummary`. El comité aprobó la idea.
- **Inventario › Conteos:** un conteo en "Contando" abre listo para capturar, sin el botón Editar (`CountForm`: `readMode={!editable}`); terminado, cancelado o sin permiso queda solo de lectura.

**Pendientes**

- [ ] Ventas: definir con el comité políticas y propiedades antes de programar.
- [ ] El resumen de `ImportDialog` muestra "Cambios: 0" en la importación de cotizaciones (siempre son altas); ocultarlo si estorba.
- [ ] Compras por empaque / unidad de compra; fase 3 con Facturación.

### 15/12/2026 (tarde): Ventas — cotización, pedido, surtido y envíos

Módulo `sale-sale`. En el admin, hijos `/app/sales/quotations`, `/app/sales/orders`, `/app/sales/shipments`, `/app/sales/returns` y `/app/sales/settings`.

- **Cotizaciones y Pedidos** (`components/sales/SalesPage.tsx`, `SalesList.tsx`, `SaleOrderForm.tsx`, `lib/sales/{interface,routes}.ts`, `app/actions/sales-actions.ts`, `schemas/sale-order.schema.ts`):
  - Cabecera: cliente, referencia, lista de precios (solo lectura, la del cliente), sale de (almacén de ventas de la sucursal), vendedor (solo lectura, el del cliente), Atendió (sesión), fecha, vigencia, entrega, condición de pago, forma de envío y dirección (solo entrega propia/paquetería). Grupo **Datos fiscales**: forma de pago, método de pago y uso de CFDI (G03 por defecto).
  - Renglones (grid): SKU, descripción, disponible, cantidad, **Lista** (precios del producto; los que no alcanzan la cantidad mínima la suben al elegirlos), **Precio** (editable; otro valor = "Libre"; solo lectura por permiso), Desc. % (oculta por defecto), impuestos (oculta), **Subtotal** y **Total + IVA**.
  - Botones: marcar enviada, regresar a borrador, confirmar (con liberar crédito si rebasa el límite), actualizar precios y vigencia, apartar lo que falta, cancelar. Tabla de apartado, surtido, salió, entregado y backorder, y envíos del pedido.
  - Lista con columnas Días, Vendedor, Atendió, Envío, Entrega y etiquetas; filtros (vencidas, por surtir, atrasados, backorder, Mis clientes, Mis ventas, forma de envío); exportar/importar por plantilla (`SalesActions.tsx`, `app/tenant/app/sales/download/route.ts`).
- **Configuración de Ventas** (`SaleSettingsForm.tsx`): vigencia, tope de descuento, lista por defecto, "Puede revisar quien surtió" y formas de envío (grid).
- **Surtido y envíos** (`ShipmentsPage.tsx`, `ToPickList.tsx`, `PickDialog.tsx`, `ShipmentsList.tsx`, `ShipmentView.tsx`): pestañas Por surtir / En proceso / Todos; diálogo de surtir (de dónde, cuánto, series, Surtió); ficha del envío con barra de etapas según la forma de envío, línea de tiempo con almacenista y fecha, y diálogo por etapa (Revisó, rechazo con motivo, Preparó, Embarcó con chofer/paquetería, Entregó con quién recibió).
- Almacenes: casilla "Almacén de ventas". Clientes: "Forma de envío preferida" (solo con Ventas). Inventario: tipos `sale_pick` (Surtido de venta) y `sale_exit` (Salida por venta).
- Corrección: el diálogo de surtir guardaba existencias y renglones en estados separados y tronaba al cargar (`reading 'lines'`); ahora van en uno.

**Pendientes**
- [ ] Devoluciones de clientes (pantalla Devoluciones es un aviso).
- [ ] Entrega fallida, evidencia de entrega y vista de seguimiento con filtros.
- [ ] Permisos por campo de Ventas con el comité al pulir el módulo.
- [ ] Revisar en el admin que no haya dos módulos "Ventas" en el menú.

### 15/12/2026 (noche): surtido asignado, etapa de almacén, número de partida, filtros de envíos y existencias por producto

- **Por surtir** (`ToPickList.tsx`, `PickDialog.tsx`): encabezado con folio, cliente, forma de envío, Atendió, entrega, "Surtiendo: almacenista · hora" y barra de avance; botones Tomar pedido / Tomar o asignar, Surtir, Reasignar (acción "Asignar surtidor") y soltar. El diálogo palomea cada partida (check, de dónde, cuánto con tope = pendiente o lo que hay en la ubicación, lo que queda), guarda cada check al momento y "Terminar surtido" crea el envío.
- **Etapa de almacén** en la lista de pedidos (columna Almacén) y en el título del pedido: Por surtir, Surtiendo, Surtido · por revisar, Revisado, Listo para recoger, En ruta, Entregado parcial, Entregado, más "Falta surtir". `SALE_DELIVERY_LABELS` ahora habla de entrega (Por entregar, Entregado parcial, Entregado).
- **Número de partida (#)**: `FieldOne2many` en grid muestra la columna # (prop `numbered`, por defecto en grid; `lineNumber` para mostrar la partida del origen). Documentos de inventario muestran `orderLineNumber`. Columna # también en apartado y surtido del pedido, Por surtir, palomeo, envío, recepción de compra (avance, diálogo de recibir y documento), conteo y recepción de traspaso.
- **Surtido y envíos** (`ShipmentsPage.tsx`, `ShipmentsList.tsx`): buscador y filtros con `ListToolbar` — Por surtir: Sin tomar/Surtiendo, forma de envío, atrasados; En proceso y Todos: etapa, forma de envío, almacenista, "Surtido el" (hoy, 7 días, este mes); columnas ordenables.
- **Existencias** (`StockByProductList.tsx`, `app/tenant/app/inventory/stock/page.tsx`): selector **Por producto** (por defecto: A la mano, No disponible, Apartado con clic a los pedidos que lo apartan, Disponible, Valor; "No vende" en almacenes que no son de uso General) / **Por ubicación** (la vista anterior; "Existencia" ahora es "A la mano").

**Pendientes**
- [ ] Filtros guardados por usuario (favoritos) en `ListToolbar`.
- [ ] Devoluciones de clientes, entrega fallida, evidencia de entrega y KPI.

### 16/12/2026: devoluciones de clientes, entrega fallida, bitácora del pedido y ajustes del comité

- **Ficha del envío** (`ShipmentView.tsx`): botón **No entregado** en envíos embarcados (almacenista que lo recibe de regreso y motivo; regresa a Embarque y vuelve a Revisado), avisos de cada entrega fallida, botón **Devolución del cliente** en envíos entregados (`ReturnDialog.tsx`: por partida cantidad o series, Recibió, motivo y notas), columna Devuelto y liga a sus devoluciones.
- **Entregar en entrega propia y paquetería**: el modal ya no pide almacenista; muestra "Entregó: chofer X" (o la paquetería) y solo pide quién recibió.
- **Ventas › Devoluciones** (`SaleReturnsPage.tsx`, `SaleReturnsList.tsx`, `SaleReturnView.tsx`): lista con buscador y filtros (sucursal, "Con algo en Cuarentena", `?shipmentId=`), detalle con pedido, envío, cliente, Recibió, motivo e inspección por renglón: **Liberar** (a Recepción) o **Merma** (motivo).
- **Bitácora** (`SaleAuditButton.tsx`): línea de tiempo del pedido (estados, tomó/asignó/reasignó/soltó/terminó surtido, etapas de envíos con chofer y guía, rechazos, entregas fallidas, devoluciones) en la ficha del envío, en el pedido y como ícono en cada renglón de la lista de envíos.
- **Lista de envíos**: etiqueta **No entregado** (×N) junto a la etapa y filtro **Incidencias › Con entrega fallida**.
- Tipos de inventario `sale_return` (Devolución de cliente) y `sale_failed` (Entrega fallida) en `lib/inventory/interface.ts`; permisos `fail`, `createReturn` e `inspect` en `ShipmentOperations`.

**Pendientes**
- [ ] Facturación y cuentas por cobrar (PAC por definir); ventas en USD y anticipo.
- [ ] Permisos por campo de Ventas con el comité; filtros guardados por usuario.
- [ ] Flota (después de Ventas): repartidor y unidad seleccionables al embarcar; evidencia de entrega y KPI.

### 16/12/2026 (tarde): Facturación de clientes — pantallas, facturas, notas de crédito, pagos, cuentas por cobrar y configuración

- **Menú Facturación** (`app/tenant/app/invoicing/*`, módulo `invoicing`): Clientes — Facturas (`customer-invoices`), Notas de crédito (`customer-credit-notes`), Pagos (`customer-payments`), Cuentas por cobrar (`receivables`); Proveedores — Facturas, Notas de crédito, Pagos y Cuentas por pagar ("Próximamente"); Configuración (`settings`). Descargas (XML, PDF, Excel) por `app/tenant/app/invoicing/download/route.ts`.
- **Facturas** (`components/invoices/InvoicesPage.tsx` con `kind`, `InvoicesList.tsx`, `InvoiceForm.tsx`, `InvoiceView.tsx`): lista con buscador, filtros (sucursal, estado incl. En cancelación, cobro, vencidas, periodo), orden y exportar; captura del borrador eligiendo cliente con algo entregado y marcando pedidos/partidas; ficha con Editar, Borrar, Timbrar, **Sustituir**, **Nota de crédito**, **Registrar pago**, Ver pagos, Cancelar (motivo del SAT), **Consultar estatus en el SAT** (en cancelación), XML y PDF; avisos de sustituta/sustituida, simulado y SW pruebas.
- **Notas de crédito** (`CreditNoteDialog.tsx`): por devolución (renglones de la factura; marcar una devolución DVC llena las cantidades) o por bonificación (importe antes de IVA); se crea en borrador y se timbra desde su ficha.
- **Pagos de cliente** (`PaymentsPage.tsx`, `PaymentForm.tsx`, `PaymentView.tsx`): registrar pago (clientes con saldo, facturas con saldo, "Aplicar a lo más antiguo"), ficha con parcialidades y saldos, Timbrar complemento de pago, Cancelar, XML y **PDF** del complemento.
- **Cuentas por cobrar** (`ReceivablesPage.tsx`): saldo por cliente con antigüedad, límite de crédito, totales y botón Cobrar.
- **Configuración de Facturación** (`InvoicingSettingsForm.tsx`): series por sucursal de facturas, notas de crédito y pagos.
- **Pedido**: liga a sus facturas debajo del título (si la empresa tiene Facturación).
- `lib/invoices/interface.ts`, `lib/invoices/routes.ts`, `app/actions/invoices-actions.ts`.

**Pendientes**
- [ ] Opciones activables en Configuración de Facturación (impuestos, público en general, USD, anticipos, correo, facturar desde el pedido).
- [ ] Pantallas de proveedores (cuentas por pagar); estado de cuenta del cliente; reportes.
- [ ] Marca de agua para lo timbrado en Pruebas; personalización de PDFs.


### 16/12/2026 (noche): factura global, facturar desde el pedido, envío por correo e impuestos completos

- **Factura global**:
  - **Configuración**: interruptor y periodicidad por omisión; muestra el cliente Público en general ligado.
  - **Pedido**: casilla "No requiere factura" (`SaleOrderForm`, `schemas/sale-order.schema.ts`) y etiqueta "Sin factura · mostrador".
  - **Lista de facturas**: botón **Factura global** (solo si está activa), filtro Tipo (globales o nominativas) y etiqueta "Global".
  - **Captura** (`GlobalInvoiceForm.tsx`, `?view_type=global`):
    - Sucursal, periodicidad y periodo; propone el último periodo cerrado.
    - Ventas de mostrador con casillas para dejar fuera alguna.
    - Aviso si ya pasó el plazo de 24 h.
  - **Ficha**: aviso con periodo, meses y número de ventas. **Sustituir** abre la lista de ventas que salen (`GlobalSubstituteDialog`).
  - **Nueva factura**: campo "Venta de mostrador (folio)" para facturar a nombre del cliente una venta sin factura.
- **Facturar desde el pedido**: botones **Facturar** (borrador) y **Facturar y timbrar** junto a las facturas del pedido (`components/sales/InvoiceOrderButtons.tsx`). Solo aparecen si hay algo entregado sin facturar y no es venta de mostrador.
- **Correo**:
  - **Configuración**: sección "Correo" (SMTP, remitente, responder a, copia oculta, envío automático al timbrar) con botón **Probar correo**.
  - **Diálogo** `EmailDialog.tsx`: propone los correos del cliente; permite cambiar los destinatarios, agregar copias y escribir un mensaje.
  - **Botón Correo** en la ficha de facturas, notas y pagos timbrados; bitácora de envíos (`EmailLog`).
  - **Permiso** `email` en los tres.
- **Impuestos completos**:
  - **Ficha de la factura**: columna "Impuestos" por renglón (IVA, IEPS, exentos y retenciones en rojo) y totales con un renglón por impuesto (`taxSummary`).
  - **Nota de crédito**: estimado con `taxFactor`; la bonificación ya acepta varias tasas.
  - **Cliente**: campo **Retenciones que hace el cliente** en la pestaña fiscal (`withholdingTaxIds`; la página de clientes carga los impuestos).
- Tipos y acciones nuevas en `lib/invoices/interface.ts` y `app/actions/invoices-actions.ts` (global, correo, facturar desde el pedido, impuestos).

**Pendientes (siguiente sesión)**
- [ ] Probar en el navegador: global, facturar desde el pedido, correo con un SMTP real, facturas con IEPS y retenciones.
- [x] En el pedido, mostrar la retención del cliente en los renglones nuevos antes de guardar (hoy aparece al guardar).
- [ ] Siguiente del plan: ¿servicios en Ventas?, multimoneda (USD), anticipos, saldo a favor y estado de cuenta.
- [ ] Manual de usuario de Facturación; menores (marca de agua en pruebas, personalización de PDFs).

### 17/12/2026: servicios, multimoneda, anticipos, estado de cuenta y Proveedores (cuentas por pagar)

- **Servicios**: grupo Servicios en Configuración de Ventas; etiqueta de servicio en el pedido y botón "Servicios realizados (n)".
- **Multimoneda**: `CurrencySettings.tsx` en Configuración de Ventas (fuente manual o Banxico, sincronizar, capturar "Pesos por dólar («Para pagos»)"); moneda y tipo de cambio en pedidos, productos, facturas y cobros (`lib/currency.ts`).
- **Anticipos y estado de cuenta**: `AdvanceForm.tsx`, `StatementPage.tsx`, páginas `customer-advances` y `statements`; saldo a favor en cuentas por cobrar; en el cobro, el sobrante se registra como anticipo.
- **Proveedores (cuentas por pagar)** (`components/payables/`, `lib/payables/`, `app/actions/payables-actions.ts`):
  - **Facturas y notas de proveedor** (`SupplierInvoicesPage`, `SupplierInvoiceUpload`, `SupplierInvoiceView`): subir el XML (vista previa del emisor y total), borrador para elegir órdenes de compra y cantidades por renglón o marcar como gasto con categoría; diferencia contra las órdenes; registrar, cancelar, estatus SAT, descargar XML; pagos y notas de la factura.
  - **Pagos a proveedores** (`SupplierPaymentsPage`, `SupplierPaymentForm`, `SupplierPaymentView`): programar (facturas con saldo libre y pronto pago sugerido), autorizar o quitar autorización, pagar (día, referencia, cuenta, tipo de cambio), cancelar y subir el complemento del proveedor.
  - **Cuentas por pagar** (`PayablesPage`): saldo por proveedor, antigüedad y programado.
  - **Compras**: casillas en la lista de órdenes y botón **Facturar (subir XML del proveedor)** con las órdenes elegidas (mismo proveedor y moneda).
  - **Configuración de Facturación**: sección "Proveedores" (diferencia aceptada y si los pagos se autorizan). La página ya no exige Ventas.
  - Descargas en `app/tenant/app/invoicing/download` (`kind=supplier-xml` y `supplier-rep`).

**Pendientes (siguiente sesión)**
- [ ] Revisar en el menú las rutas `/app/invoicing/supplier-invoices`, `supplier-credit-notes`, `supplier-payments`, `payables`, `customer-advances` y `statements`; otorgar los permisos nuevos.
- [ ] Probar en el navegador el flujo de proveedores con XML reales.
- [ ] **Flota** y **Carta Porte**; manual de usuario de Facturación; menores (marca de agua, personalización de PDFs).

### 17/12/2026: Configuración general de cada empresa y correo SMTP

- Acceso fijo **Configuración** al pie del menú de empresa y en el menú móvil, sin módulo contratable.
- **Configuración → Correo** (`/app/settings/email`): SMTP, remitente, copias, envío automático y prueba de correo. Solo el dueño puede consultar, guardar y probar; el backend lo valida sin exigir módulos.
- Se retira el formulario de correo de Configuración de Facturación. La API usa `GET/PATCH /tenant/settings/email` y `POST /tenant/settings/email/test`.
- Se conserva el almacenamiento existente y la contraseña cifrada: no requiere migración. Facturación continúa usando el mismo correo.

### 17/12/2026: Timbrado fiscal en Configuración de la empresa

- Se mueve la configuración del proveedor de timbres del perfil a **Configuración → Timbrado fiscal** (`/app/settings/billing`), con tarjeta propia junto a Correo y sin exigir módulos contratados.
- Conserva la restricción al dueño en la página y en la API, así como las acciones existentes: guardar, probar conexión, cargar CSD, timbrar prueba, consultar y cancelar CFDI.
- Las acciones revalidan la nueva página. Se conserva la configuración existente sin migración; el perfil queda para los datos personales y la contraseña.
- Pruebas de integración a cargo del desarrollador.

### 17/12/2026: Ajustes generales de la empresa

- El acceso fijo del tenant y el título de `/app/settings` ahora dicen **Ajustes**, también en móvil. Sus tarjetas son **Correo** y **Timbrado fiscal**.
- Se actualizan las referencias a **Ajustes → Correo** y **Ajustes → Timbrado fiscal**. Las rutas se conservan; las configuraciones de los módulos mantienen su nombre.

### 17/12/2026: Correo de cotizaciones y órdenes de compra/venta

- Botón **Enviar por correo** en las fichas guardadas de Compras y Ventas (salvo canceladas); exige guardar los cambios primero.
- Diálogo compartido con Facturación: propone el contacto principal y el correo general del proveedor/cliente; permite destinatarios, copias y mensaje. Pide confirmación y adjunta el PDF comercial generado con la orden guardada.
- API: `GET/POST /tenant/purchases/orders/:id/email` y `GET/POST /tenant/sales/orders/:id/email`. Usa el SMTP de **Ajustes → Correo**, incluidas las copias ocultas y Responder a.
- Operación **Enviar por correo** (`email`) en los permisos de Compras y Ventas, con base Editar. Valida sesión, módulos y sucursales; Ventas impide enviar si precios o descuentos están ocultos.
- Conserva el estado del documento: **Marcar como enviada** sigue siendo una acción aparte. El envío manual no depende de "enviar automáticamente al timbrar".
- Guarda los últimos 50 resultados de SMTP (correctos o fallidos) en `emails`, con destinatarios, fecha y usuario. Las fichas muestran **Envíos por correo**. No exige migración.
- **Validación manual/integración a cargo del desarrollador:** enviar compra al proveedor y venta al cliente, revisar PDF (acentos, textos largos y varias páginas), destinatarios propuestos, copias, SMTP desactivado o con error, historial, reenvío, bloqueo sin permisos/sucursal y órdenes canceladas. Comprobar también correo de facturas tras compartir el diálogo. No se enviaron correos reales durante la implementación.

### 17/12/2026 (tarde): cambios del comité — Confirmar antes de timbrar, moneda en Facturación y facturas de proveedor desde la OC

- **Confirmar**: estado «Confirmada» (badge info) y filtro «Confirmadas (por timbrar)» en facturas. En la ficha (`InvoiceView`): botón **Confirmar** (borrador → folio), **Timbrar** también para confirmadas, y **Cancelar** de una confirmada solo con motivo (sin SAT). Acción `confirmInvoice`; `InvoiceOperations.confirm`.
- **Moneda y tipo de cambio**: `CurrencySettings` se movió a `components/invoices/` y se muestra en Configuración de Facturación (ya no en Ventas). Textos «Vender y facturar también en dólares» y «Guardar configuración de moneda». La página de Configuración de Facturación ya no exige Ventas.
- **Factura de proveedor desde la OC**: `components/payables/CreateSupplierInvoiceButton.tsx` («Crear factura», sin XML). En la orden: «Crear factura», «Subir XML del proveedor» y «Facturas del proveedor». En la lista de órdenes, con selección: los mismos dos botones (avisa si mezclas proveedores o monedas).
- **Factura sin XML** (`SupplierInvoiceView`): aviso, botón «Adjuntar XML del proveedor», conceptos de las órdenes y marca «Sin XML» en la lista. En proveedores, «Registrar» pasa a «Confirmar».
- **Configuración de Facturación → Proveedores**: interruptor «Pedir el XML del proveedor para confirmar sus facturas».
- **`.gitattributes`** nuevo: `* text=auto eol=lf`.

### 17/12/2026 (noche): Flota y menú

- **Flota** (`components/fleet/`, `lib/fleet/`, `schemas/fleet.schema.ts`, `app/actions/fleet-actions.ts`, páginas en `app/tenant/app/fleet/`):
  - `FleetPage` (lista, ficha y alta por colección), `FleetList` (buscador, filtros de sucursal/estado/vencimientos/propiedad/configuración/tipo, orden, columna Carta Porte, selección con baja, reactivar y cambiar de sucursal, exportar e importar), `FleetForm` (vehículo, remolque y chofer con FormLayout; botones de taller/suspender/baja/reactivar, aviso de Carta Porte y vencimientos) y `FleetSettingsForm`.
  - Descargas de plantilla y exportación en `app/tenant/app/fleet/download/route.ts`.
- **Menú**: `MenuIcon` pone íconos de lucide-react por módulo (`MODULE_ICONS`) y por ruta (`ROUTE_ICONS`) cuando el admin no capturó la «Clase del ícono»; `SidebarNav` de `w-52` a `w-64`, desplegable móvil a `w-64` y títulos con `whitespace-normal`.

### 18/12/2026: Apariencia (experimental)

- **Ajustes → Apariencia** (`app/tenant/app/settings/appearance/page.tsx`, `components/settings/AppearanceSettings.tsx`, solo dueño): vista previa de cada plantilla en claro y oscuro y botón «Usar». La elección se guarda en el navegador (`erp-palette`, `lib/theme.ts`); el interruptor de sol y luna sigue cambiando entre claro y oscuro.
- **Plantillas** (temas de daisyUI en `app/globals.css`, estilos en `app/appearance.css`): Corporativo (oficial), Litera, Versa, Cyborg y Zephyr, cada una con su versión clara y oscura. El marco usa las clases `app-navbar`, `app-sidebar`, `app-title`, `app-page-header` y `app-form`. Fuentes Inter y Roboto (`next/font`, sin precarga) y Montserrat en el título de Corporativo.

### 19/12/2026: observaciones del comité

- **Zephyr completo** (`app/appearance.css`): encabezado de página en tarjeta con franja, formularios en panel, títulos de grupo, campos con anillo de enfoque, pestañas segmentadas, pasos con palomita y halo, badges con punto, alertas con franja, migas en píldora, menús con animación, modales con pie gris, tablas, indicadores y botones estilizados. Correcciones generales: la barra y el menú lateral toman el color del marco (íconos de Cyborg claro) y la barra queda sobre el contenido; el menú activo no se deslava al hacer clic o al pasar el mouse.
- **Carga al navegar**: `components/ui/navigation/NavigationProgress.tsx` (en `Suspense` en el layout raíz) y spinner con `useLinkStatus` en `NavItem`.
- **Bloqueo de sucursal**: `hooks/useBranchLock.ts`, opción `lockBranch` de `FormLayout` (ventas, compras, inventario) y llamado directo en facturación y cuentas por pagar; `BranchSwitcher` muestra el candado.
- **Usuarios**: campo «Almacenes permitidos» (por sucursal elegida, agrupado) y botón **Duplicar** (`?view_type=form&copy=<id>`; permisos recortados a los de quien duplica).
- **Condiciones de pago**: `components/suppliers/PaymentTerms.tsx` (editor del tabulador y tabla de presupuesto, compartido con Proveedores); pestaña «Condiciones de pago» en `PurchaseOrderForm`; sección de pronto pago en `SupplierInvoiceView`.
- **Producto**: pestañas Compras y Ventas (`components/products/ProductHistory.tsx`, `lib/products/history.ts`), visibles con los módulos y permisos de Compras / Ventas; se cargan al abrirlas.
- **Conteos**: botón «Actualizar cantidades» en `CountForm`.
- **Atribución por sesión**: sin selectores de almacenista en `InventoryDocumentForm` / `StaffPanel` / `TransferReceipt`, `PutawayList`, `ReceiveDialog`, `PurchaseReceiptView`, `ToPickList` («Tomar pedido» y «Quedármelo»), `ShipmentView`, `ReturnDialog` y `SaleReturnView`; se quitaron los puestos de almacenistas de la configuración de Inventario.

**Pendientes**

- [ ] Validar con el comité en navegador (ver «Pendientes inmediatos de validación»).
- [ ] Apariencia: guardar la plantilla por empresa; decidir si Zephyr es la predeterminada.


### 21/12/2026: plantilla Arcade (estilo AI Retro Lab) y limpieza de nombres fijos

- **Arcade** (`app/globals.css`: temas `arcade` y `arcade-light`; `app/appearance.css`: bloque Arcade; `lib/theme.ts`): colores tomados del sitio (`--bg #0b0516`, `--panel #130a27`, `--borde #3a2a74`, rosa `#ff3dbb`, cian `#2fe3ff`, verde `#3dff8f`, amarillo `#ffd23f`, texto `#ece6ff`). Fondo con resplandor morado y cian; nombre de la empresa con el degradado del logo; menú lateral con opciones de borde (activa en rosa con brillo); botones con contorno de neón (neutral = verde para Guardar/Confirmar); campos con foco cian; pestañas tipo chip; tablas, tarjetas, modales y formularios en panel con sombra interior; foco de teclado amarillo; barra de carga rosa → cian. Una primera versión con Press Start 2P, líneas de monitor y sombras de bloque se reemplazó por esta.
- **Letras** (`app/layout.tsx`): Jersey 10 (`--font-jersey`) y VT323 (`--font-vt323`) con `next/font`, sin precarga (solo se descargan con la plantilla).
- **Apariencia** (`components/settings/AppearanceSettings.tsx`, `app/tenant/app/settings/appearance/page.tsx`): la vista previa recibe `companyName` y `branchName` de la sesión.
- **Login** (`components/login/LoginScreen.tsx`, `app/tenant/auth/page.tsx`): sin pie de página; se eliminó `components/ui/SiteFooter.tsx`.

**Pendientes**

- [ ] Revisar Arcade en navegador (tamaño, tablas, menú y modo claro).

### 21/12/2026 (tarde): seguridad de cuentas

- **Olvidé mi contraseña**: páginas públicas `app/tenant/auth/forgot` y `app/tenant/auth/reset` (permitidas en `proxy.ts` con o sin sesión), componentes `ForgotPasswordForm`, `ResetPasswordForm` y `AuthCardScreen` (mismo marco que el login de empresa). Acciones `requestPasswordReset` y `resetPasswordWithToken` (la empresa sale del host). El enlace «Olvidé mi contraseña» del login va a `/auth/forgot` solo en empresa; en el admin se ocultó.
- **Token nuevo al cambiar la contraseña**: `replaceTemporaryPassword` y `changeTenantPassword` guardan en la cookie el token que regresa el back (las demás sesiones quedan cerradas).
- **Límite de intentos**: sin cambios en el front; `LoginForm` muestra el mensaje 429 del back tal cual.

**Pendientes**

- [ ] Probar en navegador el enlace del correo (con SMTP), dos sesiones al cambiar la contraseña y el bloqueo por intentos.

---

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

### 22/12/2026: sesión expirada, retenciones, viajes, Documentación e indicador de carga

- **Sesión expirada** (`lib/api.ts`, `proxy.ts`, `lib/sessionCookie.ts`, `components/login/SessionKeeper.tsx`, `ui/modal/modal.ts`, `hooks/useActionError.ts`): en empresa, una server action con 401 o sin cookie regresa `dataExtra.sessionExpired` en lugar de redirigir; `withLoading` y `useActionError` piden la contraseña y el usuario vuelve a guardar. La cookie dura lo mismo que el token, por eso `proxy.ts` deja pasar los POST sin cookie. Al abrir una pantalla, el login recibe `?next=` (solo rutas `/app`, sin descargas; `safeNextPath`). El admin conserva la redirección.
- **Servidor sin respuesta**: mensaje en acciones y en `(auth)/app/error.tsx`; «Reintentar» vuelve a pedir los datos.
- **Retenciones del cliente** (`SaleOrderForm.tsx`): se agregan al elegir el producto y se cambian al cambiar de cliente, según `clientWithholdingsOn`.
- **Viaje** (`TripForm.tsx`): avisa antes de salir con cambios sin guardar.
- **Documentación** (`lib/docs/`, `components/docs/`, `app/tenant/app/settings/help/`): artículos tipados por módulo en `lib/docs/articles/`; buscador en el navegador con sinónimos (`search.ts`); visibilidad por menú y permisos (`requires`, `ownerOnly`). **Quien cambie una pantalla actualiza su artículo en el mismo commit.** La tarjeta la ven todos los usuarios.
- **`FieldMany2one`**: opción `hintInListOnly` (el texto secundario solo se ve al abrir la lista); la usa la columna Lista de `SaleOrderForm.tsx`.
- **Indicador de carga** (`LoadingDots`, `LoadingPage`, `NavigationProgress`, `ModalProvider`, `appearance.css`): sustituye a la barra superior. Clases `app-dots` y `loading-card`; no usar `loading-dots`, que es de daisyUI.

**Pendientes**

- [ ] Probar en navegador: sesión vencida (borrar la cookie de sesión y guardar; y abrir una pantalla), servidor detenido, retenciones, aviso del viaje y Documentación con un usuario que no sea el dueño.
- [ ] Que RH y el comité revisen los artículos.

### 23/12/2026: plantillas de correo, números por etapa, PDF comercial y documentos propios

- **Plantillas de correo** (`components/settings/emailTemplates/`, `components/ui/email/DocumentEmailDialog.tsx`): pantalla en Ajustes y selector al enviar.
- **Apariencia** en `/app/profile/appearance`; la ruta anterior redirige.
- **Listas de documentos** (`components/ui/documents/StageTabs.tsx`, `RelationBadges.tsx`, `components/ui/CountBadge.tsx`, `lib/documents/`): números por etapa y marcas de trámites ligados, genéricos.
- **PDF comercial**: `components/ui/documents/OrderPdfButtons.tsx`; las rutas `sales/download` y `purchases/download` aceptan `kind=pdf&id=` y `download=1`.
- **Formatos de documentos** (`/app/settings/document-formats`): pestañas «Cotizaciones, pedidos y órdenes» (`components/settings/documentFormats/`) y «Documentos propios» (`components/settings/documentDesigner/`). La vista previa se pide 0.9 s después de dejar de escribir.
- **Generar documento**: `components/ui/documents/DocumentGenerator.tsx` en el título de la ficha; aparece solo si hay documentos activos. `apiDownload` acepta un body y entonces va por POST.
- **Documentación**: artículos «Formatos de documentos» y «Documentos propios».

**Pendientes**

- [ ] Probar en navegador lo anterior (ver «Pendientes para salir a producción»).

### 23/12/2026 (tarde): correcciones de las pruebas de salida

- **Aviso de versión nueva** (`components/ui/modal/NewVersionNotice.tsx`, `askReload` en `modal.ts`): una pestaña abierta desde antes de publicar ya no falla en silencio al guardar; avisa que no se guardó y ofrece recargar.
- **Acceso por permisos** (`lib/*/routes.ts`): cada pantalla exige solo su módulo. Antes, un usuario de almacén no entraba a Surtido y envíos si no tenía también Clientes.
- **Compras**: cantidad 1 al agregar un producto, aviso al confirmar con un renglón en $0.00, y el pendiente en 0 cuando la orden ya terminó.
- **Ventas**: el precio libre se marca con color; «Quedármelo» no sale si el surtido ya es tuyo; la ventana de devolución es más ancha para que se vea el motivo, que es obligatorio.
- **Pago a proveedor**: el descuento por pronto pago se recalcula al cambiar la forma de pago.
- **Importes** (`lineAmounts` en `lib/purchases/interface.ts`): mismo redondeo que el CFDI, para ventas y compras.
- **Inventario**: las etiquetas Backorder y Por recibir de un traspaso salen solo mientras sigue abierto.
- **Generales**: campos que se encimaban en Configuración (`FieldWrapper`) y fechas con la zona horaria de México (evita el error de hidratación de React).

**Pendientes**

- [x] Aviso de versión nueva y pronto pago vistos en pantalla (28/12).
- [ ] Ver en pantalla las etiquetas de los traspasos.

### 28/12/2026: correcciones de la empresa vacía

- **Forma de pago al facturar** (`InvoiceOrderButtons`): si el pedido de contado no la trae, la pregunta en una ventana. Si se crea el borrador pero no se timbra, sale como advertencia.
- **Almacén sin ubicaciones**: «Por acomodar» avisa y enlaza a la ficha del almacén; la ficha explica que hay que crearlas para poder vender.
- **Revisión del surtido**: el texto menciona la opción «Puede revisar quien surtió».
- **Página no encontrada** (`app/not-found.tsx`): en español y con «Ir al inicio».
- **Productos**: el precio «con impuestos» ya no se muestra a quien tiene ocultos los campos de impuestos.
- **Almacenes permitidos** en filtros y capturas, y detalle de la sesión expirada.

**Pendientes**

- [ ] Ver en pantalla la advertencia de «se creó el borrador, pero no se timbró».

### 28/12/2026 (tarde): diseñador visual de formatos y etiquetas (rama `alex`)

- **Diseñador** (`components/settings/documentCanvas/`): `CanvasEditor` (paleta, zoom, deshacer, vista previa), `CanvasSheet` (la hoja), `CanvasInspector` (propiedades) y `CanvasFormats` (lista y predeterminado). Medidas y reglas en `lib/documentCanvas/`.
- **Lo que pide el SAT**: el back manda en cada documento sus columnas y obligatorios (`requiredVariables`, `requiredElements`, `requiredColumns`). `missingRequired` avisa qué falta, no deja quitarlo y no guarda.
- **`PdfButtons`** (antes `OrderPdfButtons`): ver, descargar o abrir con otro formato, en ventas, compras, facturas y Cartas Porte. Un documento nuevo se agrega en `lib/documentCanvas/pdfSources.ts`.
- **Etiquetas** (`components/ui/labels/`): `LabelPrintDialog` (diseño y copias de cada una) y `LabelPrintButton`. Se abren desde la lista y la ficha de productos, la recepción de compra (una por pieza, con su lote o serie) y las ubicaciones del almacén.
- **`lib/barcode.ts`** es copia del back: un cambio va en los dos.
- **Ayuda**: artículos «Diseñador de formatos» y «Etiquetas de productos y ubicaciones».

**Pendientes**: ver «Diseñador visual de formatos» arriba.

### 29/12/2026: Logística y observaciones del comité

- **Logística** en `components/logistics/`: tablero, lista, Bitácora (`DriverLogView`) e Indicadores en `LogisticsPage`; el periodo de las dos últimas lo pone `PeriodPicker`.
- **Recorrido** (`LogisticsTrail`): llega aparte con Suspense en las fichas de pedido, envío y orden de compra; sin visitas no ocupa lugar. `RelationBadges` acepta el estado del trámite ligado.
- **Programar**: chofer y vehículo con `FieldMany2one`; con Flota, solo sus registros. Avisa si el chofer no tiene usuario.
- **Compartidos**: `ProductsButton` (productos en modal), `Evidence` (fotos, firma y ubicación) y `MileageDialog` (odómetro).
- **Mis entregas**: kilometraje de hoy, buscador y filtros. Se filtra en el celular, sin pedir nada al servidor.
- **Flota › Choferes**: campo «Usuario del ERP». Excel de la bitácora en `/app/sales/logistics/log`.

### 30/12/2026: lista de precios obligatoria y barra del celular

- **Ventas › Configuración**: interruptor para exigir la lista de precios del cliente. La cotización avisa qué cliente o producto no la tiene.
- **`TopBarNav` y `BranchSwitcher`**: abajo de 640 px los dos lados de la barra se reparten según su contenido; con varias sucursales se oculta el nombre de la empresa y el de la sucursal se recorta.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
