import type { IDocArticle } from "../types";

export const START_DOCS: IDocArticle[] = [
  {
    slug: "como-se-usa-el-erp",
    title: "Cómo se usa el ERP",
    module: "start",
    kind: "overview",
    summary:
      "Lo básico para moverte: menú, sucursal actual, listas con buscador y filtros, fichas con Editar y Guardar, y la ayuda.",
    keywords: [
      "empezar",
      "inicio",
      "tutorial",
      "navegar",
      "menu",
      "buscar",
      "lista",
      "ficha",
      "ayuda",
      "pestanas",
      "pendientes",
      "etapas",
      "marcas",
      "con devolucion",
    ],
    screens: ["/app"],
    sections: [
      {
        title: "El menú",
        body: [
          "A la izquierda están los módulos que tu empresa tiene contratados y que tú puedes ver. Si falta uno, es porque no está contratado o no tienes permiso de leerlo: pídelo al administrador.",
          "**Ajustes** está siempre al pie del menú. Ahí está esta Documentación.",
          "En el celular, el menú se abre con el botón de tres rayas de la esquina.",
        ],
      },
      {
        title: "La barra de arriba",
        body: [
          "**Sucursal actual:** si tu empresa tiene sucursales, el selector de arriba dice en cuál estás trabajando. Las listas la usan como filtro y los documentos nuevos salen de ella. Mientras capturas un documento aparece un candado: termina o cancela antes de cambiarla.",
          "**Ayuda (?):** abre los artículos de la pantalla donde estás y un buscador. También se abre con **Ctrl + K** (en Mac, **⌘ + K**).",
          "**Campana:** tus avisos. **Tu nombre:** tu perfil, tu contraseña y Salir. **Sol y luna:** modo claro u oscuro.",
        ],
      },
      {
        title: "Las listas",
        body: [
          "El buscador busca mientras escribes, desde 3 letras. En qué campos busca lo dice el texto gris dentro de la barra (folio, cliente, RFC…).",
          "«Filtros» abre los filtros de la lista; el botón muestra cuántos tienes activos.",
          "Los encabezados con flechas ordenan la lista: un clic ascendente, otro descendente, otro regresa al orden normal.",
          "El engrane tiene las acciones de la lista: exportar e importar con Excel, archivar, reactivar o eliminar los seleccionados.",
          "En las listas de documentos, las pestañas de arriba (Borradores, Por entregar, Por timbrar…) filtran por etapa y su número dice cuántos hay en tu sucursal.",
          "Las marcas junto al folio o al estado avisan de otros trámites ligados: «Con devolución», «Con nota de crédito», «Con viaje», «Pago programado»… Pasa el cursor para ver los folios; si es uno solo, haz clic para abrirlo.",
          "Al regresar de una ficha, la lista conserva tu búsqueda, filtros, orden y página.",
        ],
      },
      {
        title: "Las fichas",
        body: [
          "Una ficha abre en solo lectura. «Editar» habilita los campos y aparecen «Cancelar» y «Guardar».",
          "Con «‹ ›» junto al título pasas al registro anterior o siguiente de la lista, con los mismos filtros.",
          "Si tienes cambios sin guardar e intentas salir, el sistema te pregunta antes.",
          "En los renglones de un documento (productos de un pedido, una orden de compra…) Enter avanza a la siguiente celda y en la última crea un renglón. «Columnas» elige qué columnas ves; la elección se guarda en tu usuario.",
        ],
      },
      {
        title: "Lo que no ves es por permiso",
        body: "Cada usuario tiene permisos por módulo: leer, crear, editar, eliminar y acciones como confirmar, aplicar o timbrar. Si no ves un botón, no tienes esa acción; si un campo sale bloqueado u oculto, está restringido para ti. Ver [[usuarios-y-permisos|Usuarios y permisos]].",
      },
    ],
    related: [
      "estados-de-los-documentos",
      "mapa-de-modulos",
      "problemas-comunes",
    ],
  },
  {
    slug: "estados-de-los-documentos",
    title: "Estados de los documentos: borrador, folio y cancelación",
    module: "start",
    kind: "concept",
    summary:
      "Casi todos los documentos siguen el mismo camino: borrador sin folio, confirmado con folio y aplicado. Qué se puede hacer en cada estado.",
    keywords: [
      "estado",
      "estatus",
      "folio",
      "borrador",
      "confirmar",
      "aplicar",
      "cancelar",
      "bitacora",
      "historial",
    ],
    flow: {
      title: "El camino general",
      states: [
        {
          label: "Borrador",
          note: "Sin folio. Se edita y se puede eliminar.",
          tone: "neutral",
        },
        {
          label: "Confirmado",
          note: "Toma folio. Ya cuenta para los demás módulos.",
          tone: "info",
        },
        {
          label: "Aplicado",
          note: "Movió inventario, se timbró o se pagó.",
          tone: "success",
        },
      ],
      exits: [
        {
          label: "Cancelado",
          note: "Con motivo. El folio queda usado.",
          tone: "error",
        },
      ],
    },
    sections: [
      {
        title: "Qué significa cada estado",
        body: [
          "**Borrador:** lo estás armando. No tiene folio, no afecta a nadie y se puede eliminar.",
          "**Confirmado:** toma su folio (con la serie de tu sucursal) y ya lo ven los demás: un pedido confirmado aparta inventario, una orden de compra confirmada aparece como «por llegar».",
          "**Aplicado** (o Recibido, Entregado, Timbrado, Pagado según el documento): ya hizo su efecto. A partir de aquí no se edita; se corrige con otro documento (una devolución, una nota de crédito, un ajuste).",
          "**Cancelado:** siempre pide motivo. El folio no se reutiliza.",
        ],
      },
      {
        title: "Cada módulo agrega sus estados",
        body: [
          "Ventas: Borrador → Enviada → Confirmado → Facturado parcial → Facturado.",
          "Compras: Borrador → Enviada → Confirmada → Recibida parcial → Recibida.",
          "Inventario: Borrador → Confirmado → (Por autorizar) → Aplicado, y En tránsito en traspasos entre sucursales.",
          "Facturas: Borrador → Confirmada → Timbrada → En cancelación → Cancelada.",
        ],
      },
      {
        title: "Barra de pasos e historial",
        body: "Junto al título de cada documento hay una barra con sus pasos y el actual resaltado. Al pie está el **historial de estados**: quién hizo cada cambio y cuándo. En Ventas, el botón de bitácora muestra además el surtido, los envíos, rechazos, entregas fallidas y devoluciones.",
      },
    ],
    faqs: [
      {
        q: "¿Por qué no puedo editar un documento?",
        a: "Porque ya no está en borrador (o en Enviada, en cotizaciones), o porque no tienes permiso de editar. Algunos documentos tienen «Regresar a borrador» mientras no hayan tenido efecto.",
      },
      {
        q: "¿Puedo reusar el folio de un documento cancelado?",
        a: "No. El folio queda usado para que la numeración no tenga huecos sin explicación.",
      },
    ],
    related: ["como-se-usa-el-erp", "mapa-de-modulos"],
  },
  {
    slug: "mapa-de-modulos",
    title: "Cómo se conectan los módulos",
    module: "start",
    kind: "concept",
    summary:
      "Qué provoca cada módulo en los demás: la venta aparta inventario, el surtido lo saca, la factura toma lo entregado y el cobro baja el saldo; la compra hace lo mismo al revés.",
    keywords: [
      "relacion",
      "integracion",
      "flujo",
      "proceso",
      "punta a punta",
      "conectar",
      "diagrama",
    ],
    flow: {
      title: "Venta de punta a punta",
      states: [
        { label: "Cotización", module: "sales", tone: "neutral" },
        {
          label: "Pedido",
          note: "Aparta existencias",
          module: "sales",
          tone: "info",
        },
        {
          label: "Surtido",
          note: "Mueve a Embarque",
          module: "inventory",
          tone: "info",
        },
        {
          label: "Envío / entrega",
          note: "Sale del inventario",
          module: "inventory",
          tone: "info",
        },
        {
          label: "Viaje y Carta Porte",
          note: "Solo entrega propia",
          module: "fleet",
          tone: "warning",
        },
        {
          label: "Factura",
          note: "Solo lo entregado",
          module: "invoicing",
          tone: "success",
        },
        {
          label: "Cobro",
          note: "Baja el saldo",
          module: "invoicing",
          tone: "success",
        },
      ],
    },
    sections: [
      {
        title: "Compra de punta a punta",
        body: [
          "**Compras:** cotización → orden de compra confirmada (queda «por llegar» en el producto y fija las condiciones de pago).",
          "**Inventario:** al recibir, la mercancía entra a **Recepción** (o a **Cuarentena** si el producto pide inspección); después se acomoda en su ubicación.",
          "**Proveedores y pagos:** la factura del proveedor se liga a la orden (con XML o sin él), toma sus condiciones de pago y queda en Cuentas por pagar; el pago la liquida.",
        ],
      },
      {
        title: "Los catálogos alimentan a todos",
        body: [
          "**Productos:** precios de venta, impuestos, unidades, clave SAT, peso (para la Carta Porte), trazabilidad (lotes, series, caducidad) e inspección.",
          "**Clientes:** lista de precios, crédito, vendedor, datos fiscales, domicilios de entrega, forma de envío preferida y retenciones.",
          "**Proveedores:** crédito, condiciones de pronto pago, moneda y cuentas bancarias.",
          "**Sucursales:** series de folios, código postal de expedición y sus almacenes. **Usuarios:** sus sucursales, almacenes permitidos y permisos.",
        ],
      },
    ],
    links: [
      {
        module: "sales",
        text: "El pedido confirmado aparta existencias en el almacén de la venta.",
        slug: "confirmar-pedido",
      },
      {
        module: "inventory",
        text: "Surtir mueve a Embarque; la salida del inventario ocurre al entregar o al embarcar.",
        slug: "surtir-pedido",
      },
      {
        module: "fleet",
        text: "Las entregas propias y los traspasos entre sucursales viajan en un Viaje con su Carta Porte.",
        slug: "armar-un-viaje",
      },
      {
        module: "invoicing",
        text: "Solo se factura lo entregado; la factura suma lo facturado al pedido.",
        slug: "facturar-un-pedido",
      },
      {
        module: "purchases",
        text: "Recibir la orden de compra mete la mercancía al almacén al costo de la orden.",
        slug: "recibir-mercancia",
      },
      {
        module: "payables",
        text: "La factura del proveedor hereda las condiciones de pago de su orden.",
        slug: "factura-de-proveedor",
      },
    ],
    related: ["ventas", "compras", "facturacion", "inventario"],
  },
  {
    slug: "problemas-comunes",
    title: "Problemas comunes y qué hacer",
    module: "start",
    kind: "concept",
    summary:
      "Sesión expirada, botones que no aparecen, módulos que no ves, sucursal bloqueada, contraseña olvidada y el servidor que no responde.",
    keywords: [
      "error",
      "problema",
      "no puedo",
      "no aparece",
      "sesion",
      "expiro",
      "se vencio la sesion",
      "caduco",
      "bloqueado",
      "falla",
      "soporte",
      "sin internet",
    ],
    faqs: [
      {
        q: "Me salió «Tu sesión expiró» mientras capturaba",
        a: "La sesión dura unas horas. El sistema te pide tu contraseña ahí mismo y lo que capturaste sigue en pantalla: escríbela, y vuelve a dar Guardar. Si cancelas, puedes copiar lo capturado antes de salir. Si la sesión vence al abrir una pantalla, después de entrar regresas a esa misma pantalla.",
      },
      {
        q: "«No se pudo conectar con el servidor»",
        a: "Tu conexión o el servidor no respondieron. Lo capturado sigue en pantalla: revisa tu red y vuelve a intentar. Si una pantalla no carga, usa «Reintentar».",
      },
      {
        q: "No veo un botón que otra persona sí ve",
        a: "Es un permiso. Los permisos son por módulo y por acción (crear, confirmar, aplicar, timbrar…). Pídele a quien administra Usuarios que te dé esa acción.",
      },
      {
        q: "No veo un módulo en el menú",
        a: "O tu empresa no lo tiene contratado, o no tienes permiso de leerlo.",
      },
      {
        q: "No me deja cambiar de sucursal (sale un candado)",
        a: "Estás capturando o editando un documento que depende de la sucursal. Guárdalo o cancélalo y luego cambia.",
      },
      {
        q: "Olvidé mi contraseña",
        a: "En la pantalla de inicio da clic en «Olvidé mi contraseña» y escribe tu correo: te llega un enlace que dura 30 minutos. Si tu empresa no tiene correo configurado, pide al administrador que te restablezca la contraseña desde Usuarios.",
      },
      {
        q: "Me bloqueó después de varios intentos",
        a: "Tras 5 contraseñas incorrectas la cuenta se bloquea 15 minutos. Espera o usa «Olvidé mi contraseña».",
      },
      {
        q: "Cambié mi contraseña y se cerró mi sesión en otro equipo",
        a: "Es a propósito: al cambiar la contraseña se cierran las demás sesiones.",
      },
    ],
    related: ["como-se-usa-el-erp", "mi-cuenta"],
  },
];
