import type { IDocArticle } from "../types";

const BRANCHES = "/app/branches/branches";
const USERS = "/app/users/users";

export const SETTINGS_DOCS: IDocArticle[] = [
  {
    slug: "sucursales",
    title: "Sucursales",
    module: "branches",
    kind: "howto",
    summary:
      "Cada sucursal tiene su código (serie de sus folios), responsable, domicilio, CP de expedición, rol y abastecimiento, horario y sus almacenes.",
    keywords: [
      "sucursal nueva",
      "matriz",
      "cedis",
      "serie",
      "codigo de sucursal",
      "lugar de expedicion",
    ],
    screens: [BRANCHES],
    requires: [BRANCHES],
    permission: "Sucursales: Crear y Editar.",
    steps: [
      {
        title: "Nueva sucursal",
        body: "Sucursales › Nueva.",
        href: `${BRANCHES}?view_type=form`,
      },
      {
        title: "General",
        body: "Nombre y **código**: forma las series de sus folios (ej. FGDL, NGDL, PGDL). Responsable, teléfono y correo.",
      },
      {
        title: "Domicilio y facturación",
        body: "Domicilio y CP de expedición de sus facturas.",
      },
      {
        title: "Rol y abastecimiento",
        body: "Rol (Matriz, CEDIS, Mixta…) y de qué sucursal se surte.",
      },
      {
        title: "Horario y almacenes",
        body: "Horario semanal; en la pestaña Almacenes, los suyos (con Inventario contratado).",
      },
    ],
    faqs: [
      {
        q: "No puedo eliminar una sucursal",
        a: "Tiene usuarios, almacenes o documentos. Archívala.",
      },
    ],
    related: ["usuarios-y-permisos", "almacenes-y-ubicaciones"],
  },
  {
    slug: "usuarios-y-permisos",
    title: "Usuarios, permisos y almacenes permitidos",
    module: "branches",
    kind: "howto",
    summary:
      "Da de alta usuarios con contraseña temporal, asígnales sucursales y almacenes, y sus permisos por módulo: leer, crear, editar, eliminar, acciones y campos.",
    keywords: [
      "usuario nuevo",
      "permisos",
      "accesos",
      "rol",
      "contrasena temporal",
      "restablecer contrasena",
      "duplicar usuario",
      "almacenes permitidos",
      "campo oculto",
      "solo lectura",
    ],
    screens: [USERS],
    requires: [USERS],
    permission:
      "Usuarios: Crear y Editar. Nadie da permisos que no tiene ni cambia los suyos.",
    steps: [
      {
        title: "Nuevo usuario",
        body: "Usuarios › Nuevo: nombre, correo, puesto, teléfono y activo. Para copiar a otro usuario abre su ficha y usa **Duplicar**.",
        href: `${USERS}?view_type=form`,
      },
      {
        title: "Sucursales y almacenes",
        body: "Sus sucursales y la de por defecto. **Almacenes permitidos**: por sucursal elegida; si en una sucursal no eliges ninguno, ve todos los de esa sucursal.",
      },
      {
        title: "Permisos",
        body: "Pestaña Permisos, por módulo y submenú: Puede leer, crear, editar y eliminar; **acciones** de la vista (qué documentos crea) y de los documentos (confirmar, aplicar, timbrar, cancelar…); y cada **campo** Visible, Solo lectura u Oculto. «Copiar permisos» de otro usuario ahorra tiempo.",
        tip: "Un usuario nuevo empieza sin acceso a nada. Al dueño no se le asignan: tiene todo.",
      },
      {
        title: "Guarda y entrega la contraseña",
        body: "Al guardar se muestra **una sola vez** la contraseña temporal. El usuario la cambia en su primer inicio de sesión (puede posponerlo pocas veces).",
      },
    ],
    faqs: [
      {
        q: "Olvidó su contraseña",
        a: "Puede usar «Olvidé mi contraseña» o, en su ficha, «Restablecer contraseña» le da una temporal nueva y cierra sus sesiones.",
      },
      {
        q: "¿Cómo le quito el acceso a alguien?",
        a: "Desactívalo en su ficha. El dueño no se desactiva.",
      },
      {
        q: "Un campo oculto, ¿se oculta en todas partes?",
        a: "Sí: en listas, tarjetas, fichas y documentos del módulo. Ej.: Costos oculto en Inventario quita costos y valores en todas sus pantallas.",
      },
    ],
    related: ["sucursales", "como-se-usa-el-erp"],
  },
  {
    slug: "mi-cuenta",
    title: "Mi cuenta: perfil, contraseña y tema",
    module: "settings",
    kind: "howto",
    summary:
      "Cambia tu contraseña, recupérala si la olvidaste y elige modo claro u oscuro.",
    keywords: [
      "cambiar contrasena",
      "mi perfil",
      "olvide mi contrasena",
      "recuperar contrasena",
      "modo oscuro",
      "tema",
    ],
    screens: ["/app/profile"],
    steps: [
      {
        title: "Cambiar tu contraseña",
        body: "Clic en tu nombre › perfil › contraseña. Al cambiarla se cierran tus sesiones en otros equipos.",
        href: "/app/profile",
      },
      {
        title: "Si la olvidaste",
        body: "En la pantalla de inicio, «Olvidé mi contraseña»: escribe tu correo y abre el enlace (dura 30 minutos).",
      },
      {
        title: "Modo claro u oscuro",
        body: "El botón de sol y luna en la barra superior; se guarda en tu cuenta.",
      },
      {
        title: "Colores del ERP",
        body: "En tu perfil, pestaña Apariencia: elige la plantilla de colores de tu cuenta.",
        href: "/app/profile/appearance",
      },
    ],
    related: ["apariencia", "problemas-comunes"],
  },
  {
    slug: "correo-de-la-empresa",
    title: "Ajustes › Correo (SMTP)",
    module: "settings",
    kind: "howto",
    summary:
      "La cuenta de correo con la que el ERP manda cotizaciones, órdenes, facturas, pagos, estados de cuenta y la recuperación de contraseña.",
    keywords: [
      "smtp",
      "correo",
      "configurar correo",
      "remitente",
      "envio automatico",
    ],
    screens: ["/app/settings/email"],
    ownerOnly: true,
    steps: [
      {
        title: "Abre Ajustes › Correo",
        body: "Solo el dueño.",
        href: "/app/settings/email",
      },
      {
        title: "Captura el servidor",
        body: "Servidor, puerto, usuario y contraseña (se guarda cifrada), remitente, responder a y copia oculta.",
      },
      { title: "Prueba", body: "«Probar correo» manda un mensaje de prueba." },
      {
        title: "Envío automático",
        body: "Activa mandar la factura al timbrar si lo quieres.",
      },
    ],
    related: ["enviar-documentos-por-correo", "plantillas-de-correo"],
  },
  {
    slug: "plantillas-de-correo",
    title: "Ajustes › Plantillas de correo",
    module: "settings",
    kind: "howto",
    summary:
      "Asunto y mensaje de los correos de cotizaciones, órdenes, facturas, notas, pagos, estados de cuenta y Carta Porte. Crea las que quieras y elige una predeterminada.",
    keywords: [
      "plantilla de correo",
      "plantillas",
      "asunto",
      "mensaje del correo",
      "texto del correo",
      "variables",
      "firma",
      "predeterminada",
    ],
    screens: ["/app/settings/email-templates"],
    requires: [
      "/app/sales/settings",
      "/app/purchases/settings",
      "/app/invoicing/settings",
      "/app/fleet/settings",
    ],
    steps: [
      {
        title: "Abre Ajustes › Plantillas de correo",
        body: "Elige el documento a la izquierda; aparecen los de los módulos donde tienes permiso.",
        href: "/app/settings/email-templates",
      },
      {
        title: "Crea una plantilla",
        body: "«Nueva plantilla» o «Duplicar». Las variables, como {folio} o {contacto}, se cambian por los datos del documento; la vista previa usa datos de ejemplo.",
      },
      {
        title: "Elige la predeterminada",
        body: "«Usar por defecto». Es la que se propone al enviar y la que usan los envíos automáticos.",
      },
      {
        title: "Archiva las que no uses",
        body: "Dejan de aparecer al enviar y se pueden reactivar. La predeterminada no se archiva sin elegir otra antes.",
      },
    ],
    faqs: [
      {
        q: "¿Quién puede administrarlas?",
        a: "El dueño y los usuarios con «Administrar plantillas de correo» en los permisos de Configuración de Ventas, Compras, Facturación o Flota. Cada quien ve solo las de sus módulos.",
      },
      {
        q: "¿Puedo editar la Original?",
        a: "No: siempre queda como respaldo. Duplícala y edita la copia.",
      },
    ],
    related: ["enviar-documentos-por-correo", "correo-de-la-empresa"],
  },
  {
    slug: "formatos-de-documentos",
    title: "Ajustes › Formatos de documentos",
    module: "settings",
    kind: "howto",
    summary: "Logo y color de los PDF, y qué columnas, condiciones y pie llevan las cotizaciones, los pedidos y las órdenes de compra.",
    keywords: ["pdf", "logo", "color", "formato", "condiciones", "pie de página", "imprimir", "descargar pdf", "membrete"],
    screens: ["/app/settings/document-formats"],
    requires: ["/app/sales/settings", "/app/purchases/settings"],
    steps: [
      {
        title: "Sube el logo y elige el color",
        body: "Solo el dueño. Salen en todos los PDF, también en facturas, pagos, estados de cuenta y Carta Porte.",
        href: "/app/settings/document-formats",
      },
      {
        title: "Ajusta cada documento",
        body: "Elige a la izquierda cotización, pedido u orden de compra; marca qué mostrar y escribe las condiciones y el pie de página.",
      },
      {
        title: "Revisa la vista previa",
        body: "Abre un PDF con datos de ejemplo y lo último que guardaste.",
      },
      {
        title: "Úsalo en la ficha",
        body: "«Ver PDF» lo abre y el botón de junto lo descarga. Es el mismo que se adjunta al enviar por correo.",
      },
    ],
    faqs: [
      {
        q: "¿Quién puede cambiarlos?",
        a: "El logo y el color, el dueño. Lo demás, también los usuarios con «Administrar formatos de documentos» en los permisos de Configuración de Ventas, Compras, Facturación (facturas) o Flota (Carta Porte).",
      },
      {
        q: "¿Por qué no veo «Ver PDF» en una venta?",
        a: "Tu usuario tiene ocultos los precios o los descuentos, y el PDF los lleva.",
      },
      {
        q: "¿Cambia el PDF de documentos anteriores?",
        a: "Sí: el PDF se genera al abrirlo, con el formato actual. Los que ya se enviaron por correo no cambian.",
      },
    ],
    related: ["documentos-propios", "enviar-documentos-por-correo", "plantillas-de-correo"],
  },
  {
    slug: "disenador-de-formatos",
    title: "Ajustes › Diseñador de formatos",
    module: "settings",
    kind: "howto",
    summary: "Diseña la hoja de tus cotizaciones, pedidos, órdenes de compra, facturas y Cartas Porte arrastrando cada dato a su lugar, en el papel que uses.",
    keywords: ["factura", "carta porte", "sat", "sello", "diseñador", "diseñar", "arrastrar", "lienzo", "formato", "pdf", "media carta", "oficio", "papel", "columnas", "acomodar", "plantilla"],
    screens: ["/app/settings/document-formats"],
    requires: ["/app/sales/settings", "/app/purchases/settings", "/app/invoicing/settings", "/app/fleet/settings"],
    steps: [
      {
        title: "Abre la pestaña «Diseñador»",
        body: "En Ajustes › Formatos de documentos. Elige el documento y «Diseñar formato»: empiezas con una copia del formato del sistema.",
        href: "/app/settings/document-formats",
      },
      {
        title: "Elige el papel",
        body: "Sin nada seleccionado, a la derecha salen el papel, la orientación y las medidas. El contenido se acomoda al nuevo ancho.",
      },
      {
        title: "Acomoda los elementos",
        body: "Arrástralos de la izquierda a la hoja; muévelos o estíralos con el ratón, o con las flechas. Las líneas moradas ayudan a alinear; con Alt no se pegan. Ctrl + Z deshace.",
      },
      {
        title: "Ajusta los renglones",
        body: "Da clic en la tabla: elige las columnas, su título, su orden y su ancho.",
      },
      {
        title: "Revisa y úsalo",
        body: "«Vista previa» muestra el PDF real; prueba con 40 renglones para ver el cambio de página. Guarda y elige «Usar en los PDF».",
      },
    ],
    faqs: [
      {
        q: "¿Qué es cada zona?",
        a: "Encabezado y Pie salen en todas las páginas. Inicio, solo en la primera. Cierre va después del último renglón y se recorre con la tabla.",
      },
      {
        q: "¿Qué no puedo quitar de una factura o Carta Porte?",
        a: "Lo que pide el SAT: datos del emisor y receptor, folio fiscal, claves, totales, QR, sellos y cadena original. Puedes moverlo y cambiar su letra o color; si falta algo, el diseñador te dice qué y no guarda. El formato de factura sirve también para notas de crédito y anticipos.",
      },
      {
        q: "¿Y si la factura está cancelada o es de prueba?",
        a: "El PDF lo dice solo, con marca de agua y leyenda, aunque tu diseño no lo tenga.",
      },
      {
        q: "¿Cómo regreso al formato de antes?",
        a: "En «Formato del sistema», «Usar en los PDF». Tu diseño queda guardado.",
      },
      {
        q: "¿Qué pasa si un dato viene vacío?",
        a: "El renglón de texto no sale. Para ocultar también un título o un recuadro, usa «Mostrar: solo si hay».",
      },
    ],
    related: ["etiquetas", "formatos-de-documentos", "documentos-propios"],
  },
  {
    slug: "etiquetas",
    title: "Etiquetas de productos y ubicaciones",
    module: "settings",
    kind: "howto",
    summary: "Imprime etiquetas con código de barras o QR en tu impresora térmica (Zebra u otra), con el diseño y la medida que uses.",
    keywords: ["etiqueta", "etiquetas", "zebra", "código de barras", "qr", "escáner", "lector", "rollo", "térmica", "imprimir", "lote", "serie", "ubicación"],
    screens: ["/app/products/products", "/app/purchases/receipts", "/app/inventory/warehouses"],
    requires: ["/app/products/products", "/app/inventory/warehouses", "/app/inventory/settings"],
    steps: [
      {
        title: "Diseña tu etiqueta",
        body: "En Ajustes › Formatos de documentos › Diseñador, elige la etiqueta. Pon la medida de tu rollo, acomoda los datos, guarda y elige «Usar al imprimir». Si no diseñas ninguna, sale la del sistema: 80 × 50 mm.",
        href: "/app/settings/document-formats",
      },
      {
        title: "Elige qué etiquetar",
        body: "Productos: selecciónalos en la lista y elige «Imprimir etiquetas», o usa «Etiquetas» en su ficha. Al recibir una compra: «Etiquetas» en la recepción, ya con lotes y series. Ubicaciones: en el almacén, menú de Ubicaciones.",
      },
      {
        title: "Di cuántas y genera",
        body: "Escribe las copias de cada una; con 0 no se imprime. «Generar» abre el PDF, con una etiqueta por hoja.",
      },
      {
        title: "Imprime",
        body: "Elige la impresora de etiquetas, el papel de esa misma medida y escala al 100 %.",
      },
    ],
    faqs: [
      {
        q: "¿Código de barras o QR?",
        a: "«Código para escanear» usa el código de barras del producto y, si no tiene, su SKU. El código de barras lo lee cualquier escáner, pero necesita ancho: el diseñador dice cuántas letras caben. El QR ocupa menos y aguanta códigos largos, pero pide un lector 2D o un celular.",
      },
      {
        q: "El escáner no la lee",
        a: "Revisa que se haya impreso al 100 % y bien marcada. Si las barras salen muy juntas, ensancha el código o usa un QR.",
      },
    ],
    related: ["disenador-de-formatos"],
  },
  {
    slug: "documentos-propios",
    title: "Ajustes › Documentos propios",
    module: "settings",
    kind: "howto",
    summary: "Diseña garantías, pagarés, contratos u otros documentos por bloques y genéralos en PDF desde la ficha del cliente, la venta, el envío, la factura o la compra.",
    keywords: ["garantía", "pagaré", "contrato", "carta", "responsiva", "documento", "diseñador", "firma", "monto en letra", "cláusulas", "generar documento"],
    screens: ["/app/settings/document-formats"],
    requires: ["/app/sales/settings", "/app/purchases/settings", "/app/invoicing/settings"],
    steps: [
      {
        title: "Abre la pestaña «Documentos propios»",
        body: "En Ajustes › Formatos de documentos. Elige a la izquierda desde qué ficha se va a generar: de ahí salen los datos.",
        href: "/app/settings/document-formats",
      },
      {
        title: "Crea el documento",
        body: "«Nuevo documento» o uno de los ejemplos. Los ejemplos solo traen la estructura: el texto legal lo pone tu empresa, revisado por su abogado o contador.",
      },
      {
        title: "Arma los bloques",
        body: "Título, texto, cláusulas, tabla de datos, productos, totales, firmas, espacio y salto de página. Las variables, como {cliente} o {total_letra}, se llenan solas. La vista previa se actualiza al dejar de escribir.",
      },
      {
        title: "Agrega los datos que falten",
        body: "En «Datos por capturar»: lo que el sistema no tiene, como los meses de garantía o el aval. Se escriben al generar.",
      },
      {
        title: "Genéralo",
        body: "En la ficha, «Generar documento»: elige cuál, llena los datos y descárgalo.",
      },
    ],
    faqs: [
      {
        q: "¿Por qué no aparece «Generar documento»?",
        a: "Aparece cuando hay al menos un documento activo para esa ficha. En una venta, además, tu usuario debe poder ver precios y descuentos.",
      },
      {
        q: "¿Se guarda el PDF?",
        a: "No. La bitácora registra quién lo generó y de qué ficha. Guarda tú el archivo o la copia firmada.",
      },
      {
        q: "¿Quién puede diseñarlos?",
        a: "El dueño y los usuarios con «Administrar formatos de documentos» en la Configuración de Ventas (clientes, ventas y envíos), Facturación o Compras.",
      },
    ],
    related: ["formatos-de-documentos"],
  },
  {
    slug: "configurar-whatsapp",
    title: "Configurar WhatsApp",
    module: "settings",
    kind: "howto",
    summary:
      "Conecta la cuenta de Meta de tu empresa, crea plantillas, elige cuál sale en cada aviso y manda cotizaciones, facturas y estados de cuenta por WhatsApp.",
    keywords: [
      "whatsapp",
      "meta",
      "plantilla de whatsapp",
      "token",
      "phone number id",
      "mandar factura por whatsapp",
      "avisos",
    ],
    screens: ["/app/settings/whatsapp"],
    ownerOnly: true,
    before: [
      "Ten una cuenta de WhatsApp Business en Meta for Developers. El ERP usa la cuenta de tu empresa y Meta puede cobrarte los mensajes.",
    ],
    steps: [
      {
        title: "Conecta la cuenta",
        body: "Ajustes › WhatsApp: Phone Number ID, WhatsApp Business Account ID y token de acceso. Están en Meta for Developers › tu app › WhatsApp › Configuración de la API. Al guardar se revisan con Meta.",
        href: "/app/settings/whatsapp",
        tip: "Usa un token permanente de un usuario del sistema: el temporal vence en 24 horas.",
      },
      {
        title: "Manda un mensaje de prueba",
        body: "Al guardar la cuenta por primera vez se abre solo; después, con «Mandar mensaje de prueba». Escribe un teléfono y sale una plantilla aprobada con datos de ejemplo, aunque «Mandar WhatsApp» esté apagado. Meta puede cobrarlo.",
        tip: "Si Meta todavía no aprueba ninguna plantilla, ciérralo y haz la prueba después.",
      },
      {
        title: "Crea una plantilla",
        body: "En Ajustes › WhatsApp, debajo de la cuenta, elige la pestaña del módulo (Administración de empleados, Ventas o Facturación) y usa «Nueva plantilla». Escribe el texto e inserta los datos con los botones. Meta la revisa antes de poder usarla.",
        href: "/app/settings/whatsapp",
        tip: "Las mismas plantillas y avisos siguen también en la configuración de cada módulo, pestaña **WhatsApp**.",
      },
      {
        title: "Actualiza la lista",
        body: "«Actualizar desde Meta» muestra si ya la aprobó o por qué la rechazó. Con «Probar» la mandas a tu teléfono con datos de ejemplo.",
      },
      {
        title: "Enciende los avisos",
        body: "Elige la plantilla de cada aviso, enciéndelo y guarda. Los automáticos salen solos; los de «Con botón» se mandan desde el documento.",
      },
      {
        title: "Manda un documento",
        body: "Con el botón de WhatsApp de la cotización, pedido, factura, nota, anticipo, cobro o estado de cuenta. Va el PDF si la plantilla lo lleva; el XML se manda por correo.",
      },
    ],
    faqs: [
      {
        q: "¿«Aceptado por Meta» quiere decir que ya le llegó?",
        a: "No. Quiere decir que Meta recibió el mensaje; el ERP no sabe si se entregó.",
      },
      {
        q: "No puedo elegir mi plantilla en un aviso",
        a: "Meta todavía no la aprueba, es de otro tipo o el ERP no la puede mandar. Usa «Actualizar desde Meta» y revisa su estado.",
      },
      {
        q: "¿Puedo escribir un mensaje libre?",
        a: "No. Desde el ERP solo se mandan plantillas aprobadas.",
      },
    ],
    related: ["correo-de-la-empresa", "enviar-documentos-por-correo"],
  },
  {
    slug: "timbrado-fiscal",
    title: "Ajustes › Timbrado fiscal",
    module: "settings",
    kind: "howto",
    summary:
      "Proveedor de timbres, ambiente (pruebas o producción), datos del emisor y certificado CSD. Sin esto no se timbra.",
    keywords: [
      "timbrado",
      "pac",
      "csd",
      "certificado",
      "sello digital",
      "emisor",
      "sw sapien",
      "produccion",
      "pruebas",
    ],
    screens: ["/app/settings/billing"],
    ownerOnly: true,
    steps: [
      {
        title: "Abre Ajustes › Timbrado fiscal",
        body: "Solo el dueño.",
        href: "/app/settings/billing",
      },
      {
        title: "Conexión",
        body: "Proveedor, ambiente, usuario y contraseña. «Probar conexión».",
      },
      { title: "Emisor", body: "RFC, razón social y régimen de la empresa." },
      {
        title: "Certificado (CSD)",
        body: "Sube el .cer, el .key y su contraseña. Los archivos no se guardan en el ERP.",
      },
      {
        title: "Prueba",
        body: "En pruebas, «Timbrar factura de prueba». La pestaña Facturas lista los CFDI con su estatus y permite cancelarlos.",
      },
    ],
    related: ["facturacion", "configuracion-de-facturacion"],
  },
  {
    slug: "apariencia",
    title: "Mi perfil › Apariencia",
    module: "settings",
    kind: "howto",
    summary:
      "Plantillas de colores del ERP (Corporativo, Litera, Versa, Cyborg, Zephyr y Arcade), cada una en claro y oscuro.",
    keywords: [
      "apariencia",
      "colores",
      "tema",
      "plantilla",
      "diseno",
      "zephyr",
      "arcade",
    ],
    screens: ["/app/profile/appearance"],
    steps: [
      {
        title: "Abre tu perfil › Apariencia",
        body: "Clic en tu nombre › perfil › pestaña Apariencia. Cada plantilla muestra su vista previa en claro y oscuro con tu empresa.",
        href: "/app/profile/appearance",
      },
      {
        title: "Elige",
        body: "«Usar». Se guarda en tu cuenta: la verás al entrar en cualquier equipo y no cambia la de los demás. El sol y la luna cambian entre claro y oscuro.",
      },
    ],
  },
];
