import type { IDocArticle } from "../types";

const QUOTES = "/app/purchases/quotations";
const ORDERS = "/app/purchases/orders";
const RECEIPTS = "/app/purchases/receipts";
const RETURNS = "/app/purchases/returns";
const SETTINGS = "/app/purchases/settings";
const PURCHASES = [QUOTES, ORDERS, RECEIPTS, RETURNS, SETTINGS];

export const PURCHASES_DOCS: IDocArticle[] = [
  {
    slug: "compras",
    title: "Compras: visión general",
    module: "purchases",
    kind: "overview",
    summary:
      "Cotizaciones y órdenes de compra, recepción de mercancía (con cuarentena para inspección), devoluciones al proveedor y su configuración.",
    keywords: [
      "modulo de compras",
      "comprar",
      "orden de compra",
      "abastecer",
      "reabastecer",
    ],
    screens: [ORDERS, QUOTES],
    requires: PURCHASES,
    flow: {
      title: "El camino de una compra",
      states: [
        { label: "Cotización", note: "Borrador o Enviada", tone: "neutral" },
        {
          label: "Orden confirmada",
          note: "Por llegar; condiciones de pago fijas",
          tone: "info",
        },
        { label: "Recibida parcial", tone: "warning" },
        {
          label: "Recibida",
          note: "Entra a Recepción o Cuarentena",
          tone: "success",
        },
      ],
      exits: [{ label: "Cancelada", note: "Con motivo", tone: "error" }],
    },
    sections: [
      {
        title: "Las pantallas",
        body: [
          "**Cotizaciones** y **Órdenes de compra:** el mismo documento; al confirmar la cotización pasa a Órdenes.",
          "**Recepciones:** cada entrega del proveedor, con lo que quedó en Cuarentena.",
          "**Devoluciones:** lo que se regresó al proveedor.",
          "**Configuración:** excedente aceptado y si se puede cerrar lo que el proveedor no entregó.",
        ],
      },
      {
        title: "Seguimiento en la lista de órdenes",
        body: [
          "Columna **Días** contra la fecha programada: «Faltan N días», «Hoy» o «Atrasada N días»; en las recibidas, cuántos días antes o tarde llegó (cumplimiento del proveedor).",
          "Columna **Comprador** y filtro «Mis compras». Filtros de Atrasadas y «Con devoluciones».",
        ],
      },
    ],
    links: [
      {
        module: "catalogs",
        text: "Del proveedor salen moneda, crédito y condiciones de pronto pago; del producto, nombre e impuestos de compra.",
        slug: "proveedores",
      },
      {
        module: "inventory",
        text: "Recibir mete la mercancía al almacén al costo de la orden; después se acomoda.",
        slug: "acomodar-mercancia",
      },
      {
        module: "payables",
        text: "La factura del proveedor se liga a la orden y hereda sus condiciones de pago.",
        slug: "factura-de-proveedor",
      },
      {
        module: "catalogs",
        text: "En el producto, la pestaña Compras muestra lo que está por llegar y lo que te han facturado.",
        slug: "productos",
      },
    ],
    related: [
      "crear-orden-de-compra",
      "recibir-mercancia",
      "condiciones-de-pago-en-la-orden",
    ],
  },
  {
    slug: "crear-orden-de-compra",
    title: "Crear y confirmar una orden de compra",
    module: "purchases",
    kind: "howto",
    summary:
      "Captura la cotización con proveedor, almacén y productos; mándala por correo y confírmala para que quede como orden por recibir.",
    keywords: [
      "nueva orden de compra",
      "comprar",
      "pedir al proveedor",
      "oc",
      "cotizacion de compra",
      "confirmar orden",
    ],
    screens: [QUOTES, ORDERS],
    requires: [QUOTES, ORDERS],
    permission: "Compras: Crear; la acción Confirmar para confirmarla.",
    steps: [
      {
        title: "Abre una cotización nueva",
        body: "Compras › Cotizaciones › «Nueva cotización».",
        href: `${QUOTES}?view_type=form`,
      },
      {
        title: "Proveedor y almacén",
        body: "Al elegir el proveedor se proponen su moneda y sus condiciones de pago. El comprador eres tú. Elige el almacén que recibe y la fecha programada de entrega.",
        tip: "Si van por la mercancía, marca «La recogemos nosotros»: al confirmar aparece en Logística. En una orden confirmada se cambia con el botón del camión.",
      },
      {
        title: "Renglones",
        body: "SKU, cantidad y precio. La descripción es el nombre del producto y se proponen sus impuestos de compra. Descuento, impuestos e importe son columnas opcionales («Columnas»).",
        tip: "En dólares se muestra también el total en pesos con el tipo de cambio de referencia; al recibir se usa el del día.",
      },
      {
        title: "Guarda y envía",
        body: "«Guardar». «Enviar por correo» adjunta el PDF al proveedor y «Marcar como enviada» lleva el control.",
      },
      {
        title: "Confirma",
        body: "«Confirmar orden». Toma folio de orden, fija las condiciones de pago con su presupuesto de pronto pago y aparece «por llegar» en el producto.",
        href: ORDERS,
      },
    ],
    faqs: [
      {
        q: "¿Puedo importar órdenes desde Excel?",
        a: "Sí. En Cotizaciones, el engrane tiene la plantilla, Importar y Exportar (una fila por renglón). Se revisa antes de guardar.",
      },
      {
        q: "El proveedor no va a entregar todo",
        a: "En una orden recibida parcial usa «Cerrar lo que falta» con motivo (si Configuración de Compras lo permite).",
      },
    ],
    related: [
      "condiciones-de-pago-en-la-orden",
      "recibir-mercancia",
      "enviar-documentos-por-correo",
    ],
  },
  {
    slug: "condiciones-de-pago-en-la-orden",
    title: "Condiciones de pago (pronto pago) en la orden de compra",
    module: "purchases",
    kind: "concept",
    summary:
      "La orden copia el tabulador de pronto pago del proveedor; se edita mientras es cotización, se fija al confirmar y pasa a la factura del proveedor.",
    keywords: [
      "pronto pago",
      "descuento por pronto pago",
      "condiciones de pago",
      "dias de credito",
      "presupuesto",
    ],
    screens: [ORDERS, QUOTES],
    requires: [QUOTES, ORDERS],
    flow: {
      states: [
        { label: "Proveedor", note: "Su tabulador", tone: "neutral" },
        { label: "Cotización", note: "Copia editable", tone: "info" },
        {
          label: "Orden confirmada",
          note: "Fijas + presupuesto",
          tone: "info",
        },
        {
          label: "Factura del proveedor",
          note: "Se calculan desde su fecha",
          tone: "success",
        },
        { label: "Pago", note: "Sugiere el descuento", tone: "success" },
      ],
    },
    sections: [
      {
        title: "Cómo funcionan",
        body: [
          "Cada condición dice cuántos días, qué descuento, desde qué monto y su vigencia. Ej.: «Pago puntual · 2 % · hasta 10 días».",
          "En la cotización, la pestaña «Condiciones de pago» tiene la copia del proveedor: la puedes ajustar para esa compra sin cambiar al proveedor. No puede pasar los días de crédito del proveedor.",
          "Al confirmar se guarda el **presupuesto**: por condición, hasta qué día pagar, si aplica y cuánto se ahorra, contado desde la fecha de confirmación.",
          "La factura del proveedor toma las condiciones de su primera orden y las cuenta desde la fecha de la factura. Cuentas por pagar sugiere el descuento al programar el pago.",
          "El descuento va sobre el subtotal y los impuestos bajan en proporción: $11,600 con 2 % → $11,368.",
        ],
      },
    ],
    related: [
      "proveedores",
      "programar-y-pagar-a-proveedores",
      "factura-de-proveedor",
    ],
  },
  {
    slug: "recibir-mercancia",
    title: "Recibir mercancía de una orden de compra",
    module: "purchases",
    kind: "howto",
    summary:
      "«Recibir» en la orden: lo que llegó por renglón, con lote, caducidad o series. Entra a Recepción (o a Cuarentena si pide inspección) al costo de la orden.",
    keywords: [
      "recibir",
      "recepcion",
      "llego mercancia",
      "entrada de mercancia",
      "lote",
      "caducidad",
      "serie",
      "proveedor entrego",
    ],
    screens: [ORDERS, RECEIPTS],
    requires: [ORDERS],
    permission: "Compras: Recibir.",
    steps: [
      {
        title: "Abre la orden",
        body: "Debe estar Confirmada o Recibida parcial.",
        href: ORDERS,
      },
      {
        title: "Captura lo que llegó",
        body: "«Recibir»: por renglón la cantidad (se propone lo pendiente) y, según el producto, lote y caducidad o series. Los productos con inspección dicen «Inspección». En dólares se usa el tipo de cambio del día.",
        tip: "Una caducidad ya vencida se marca en rojo: ese lote no contará como disponible.",
      },
      {
        title: "Si falta algo",
        body: "Elige dejarlo pendiente con el proveedor (la orden queda Recibida parcial) o cerrarlo con motivo. Más de lo pedido solo se acepta hasta el excedente de Configuración de Compras.",
      },
      {
        title: "Qué pasa",
        body: "Se crea la recepción con su documento de inventario. Lo normal entra a la ubicación **Recepción** del almacén y lo que pide inspección a **Cuarentena**. Recibió queda a tu nombre.",
      },
      {
        title: "Acomoda",
        body: "Lo que está en Recepción aparece en Inventario › Por acomodar. Ver [[acomodar-mercancia|Acomodar mercancía]].",
        href: "/app/inventory/stock?tab=putaway",
      },
    ],
    related: [
      "inspeccion-y-cuarentena",
      "acomodar-mercancia",
      "factura-de-proveedor",
    ],
  },
  {
    slug: "inspeccion-y-cuarentena",
    title: "Inspeccionar lo recibido: liberar, rechazar o devolver",
    module: "purchases",
    kind: "howto",
    summary:
      "Los productos con «Requiere inspección de calidad» llegan a Cuarentena (no disponible). Desde la recepción se liberan, se rechazan o se devuelven al proveedor.",
    keywords: [
      "cuarentena",
      "inspeccion",
      "calidad",
      "liberar",
      "rechazar",
      "devolver al proveedor",
      "control de calidad",
    ],
    screens: [RECEIPTS, RETURNS],
    requires: [RECEIPTS],
    permission: "Compras: las acciones Liberar, Rechazar y Devolver.",
    steps: [
      {
        title: "Busca la recepción",
        body: "Compras › Recepciones, filtro «Con algo en Cuarentena».",
        href: RECEIPTS,
      },
      {
        title: "Libera lo que pasó",
        body: "«Liberar» en el renglón: pasa a Recepción y de ahí se acomoda.",
      },
      {
        title: "Rechaza o devuelve lo que no",
        body: "«Rechazar» deja constancia con motivo. «Devolver» crea la devolución al proveedor: elige de dónde sale (por omisión donde se recibió; si ya se acomodó, su ubicación).",
      },
      {
        title: "Consulta las devoluciones",
        body: "Compras › Devoluciones, y en la orden la etiqueta «Con devolución».",
        href: RETURNS,
      },
    ],
    related: ["recibir-mercancia", "productos"],
  },
];
