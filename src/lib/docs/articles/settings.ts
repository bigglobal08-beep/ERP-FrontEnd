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
    ],
    related: ["problemas-comunes"],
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
    related: ["enviar-documentos-por-correo"],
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
        body: "En la configuración de Empleados, Ventas o Facturación, pestaña **WhatsApp**: «Nueva plantilla». Escribe el texto e inserta los datos con los botones. Meta la revisa antes de poder usarla.",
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
    title: "Ajustes › Apariencia",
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
    screens: ["/app/settings/appearance"],
    ownerOnly: true,
    steps: [
      {
        title: "Abre Ajustes › Apariencia",
        body: "Cada plantilla muestra su vista previa en claro y oscuro con tu empresa.",
        href: "/app/settings/appearance",
      },
      {
        title: "Elige",
        body: "«Usar». Por ahora se guarda en este navegador. El sol y la luna siguen cambiando entre claro y oscuro.",
      },
    ],
  },
];
