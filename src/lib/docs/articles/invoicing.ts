import type { IDocArticle } from "../types";

const INVOICES = "/app/invoicing/customer-invoices";
const NOTES = "/app/invoicing/customer-credit-notes";
const PAYMENTS = "/app/invoicing/customer-payments";
const RECEIVABLES = "/app/invoicing/receivables";
const ADVANCES = "/app/invoicing/customer-advances";
const STATEMENTS = "/app/invoicing/statements";
const SETTINGS = "/app/invoicing/settings";
const CUSTOMERS = [
  INVOICES,
  NOTES,
  PAYMENTS,
  RECEIVABLES,
  ADVANCES,
  STATEMENTS,
];

export const INVOICING_DOCS: IDocArticle[] = [
  {
    slug: "facturacion",
    title: "Facturación de clientes: visión general",
    module: "invoicing",
    kind: "overview",
    summary:
      "Facturas (CFDI 4.0), notas de crédito, cobros con complemento de pago, anticipos, factura global, cuentas por cobrar y estado de cuenta.",
    keywords: ["modulo de facturacion", "cfdi", "sat", "timbrado", "cobranza"],
    screens: [INVOICES],
    requires: CUSTOMERS,
    flow: {
      title: "El camino de una factura",
      states: [
        {
          label: "Borrador",
          note: "Sin folio; se edita o se borra",
          tone: "neutral",
        },
        {
          label: "Confirmada",
          note: "Toma folio; ya no se edita",
          tone: "info",
        },
        {
          label: "Timbrada",
          note: "Ante el SAT; genera saldo",
          tone: "success",
        },
      ],
      exits: [
        {
          label: "En cancelación",
          note: "Esperando al SAT o al receptor",
          tone: "warning",
        },
        { label: "Cancelada", tone: "error" },
      ],
    },
    sections: [
      {
        title: "Reglas que conviene saber",
        body: [
          "**Solo se factura lo entregado** (los servicios, cuando se marcan realizados o al confirmar, según la configuración).",
          "Una factura puede juntar varios pedidos del mismo cliente. Lo facturado se suma a cada pedido: Facturado parcial o Facturado.",
          "**PUE** (una sola exhibición) pide forma de pago y se considera cobrada al pagarse sin complemento; **PPD** (parcialidades o diferido) pide complemento de pago en cada cobro.",
          "El saldo vencido de un cliente bloquea su crédito al confirmar pedidos nuevos.",
          "El timbrado se configura en Ajustes › Timbrado fiscal. En ambiente de pruebas el PDF dice «SIN VALIDEZ FISCAL».",
        ],
      },
    ],
    links: [
      {
        module: "sales",
        text: "Toma lo entregado de los pedidos y les suma lo facturado.",
        slug: "facturar-un-pedido",
      },
      {
        module: "catalogs",
        text: "Del cliente: RFC, razón social, régimen, CP fiscal, uso de CFDI y retenciones; del producto, clave SAT, unidad e impuestos.",
        slug: "clientes",
      },
      {
        module: "settings",
        text: "Ajustes › Timbrado fiscal (proveedor y CSD) y Ajustes › Correo (envío automático).",
        slug: "timbrado-fiscal",
      },
      {
        module: "branches",
        text: "Las series de folios son por sucursal y el lugar de expedición es su CP.",
        slug: "sucursales",
      },
    ],
    related: [
      "facturar-un-pedido",
      "registrar-un-cobro",
      "nota-de-credito",
      "cancelar-o-sustituir-factura",
    ],
  },
  {
    slug: "facturar-un-pedido",
    title: "Facturar un pedido de venta",
    module: "invoicing",
    kind: "howto",
    summary:
      "Desde el pedido con «Facturar» o «Facturar y timbrar», o desde Facturación eligiendo cliente y partidas entregadas. Después se confirma y se timbra.",
    keywords: [
      "facturar pedido",
      "facturar venta",
      "hacer factura",
      "timbrar factura",
      "nueva factura",
      "generar cfdi",
      "facturar lo entregado",
    ],
    screens: [INVOICES, "/app/sales/orders"],
    requires: [INVOICES],
    permission: "Facturación (Facturas): Crear, Confirmar y Timbrar.",
    before: [
      "Que el pedido tenga algo **entregado** sin facturar.",
      "Los datos fiscales del cliente completos (RFC, razón social, régimen, CP y uso de CFDI).",
      "El timbrado configurado en Ajustes › Timbrado fiscal.",
    ],
    steps: [
      {
        title: "Opción rápida: desde el pedido",
        body: "En el pedido, junto a «Facturas:», «Facturar» crea el borrador con todo lo entregado sin facturar y los datos fiscales del pedido. «Facturar y timbrar» lo timbra de una vez (y lo manda por correo si está activo el envío automático).",
        href: "/app/sales/orders",
        tip: "No aparecen en ventas de mostrador («No requiere factura»): ésas van en la factura global.",
      },
      {
        title: "Opción completa: nueva factura",
        body: "Facturación › Facturas › «Nueva factura». Elige al cliente: solo salen los que tienen algo entregado sin facturar.",
        href: `${INVOICES}?view_type=form`,
      },
      {
        title: "Marca lo que se factura",
        body: "Se listan sus pedidos con las partidas entregadas y lo disponible. Marca pedidos o partidas y ajusta cantidades. Revisa método (PUE/PPD), forma de pago y uso de CFDI.",
      },
      {
        title: "Guarda el borrador",
        body: "«Guardar borrador». Lo que está en un borrador ya no se ofrece en otra factura.",
      },
      {
        title: "Confirma y timbra",
        body: "«Confirmar» le da folio (ya no se edita) y «Timbrar» la manda al SAT. Puedes «Timbrar» directo desde el borrador si tienes las dos acciones.",
      },
      {
        title: "Entrega al cliente",
        body: "Descarga XML y PDF o usa «Correo». La factura queda con saldo en Cuentas por cobrar.",
      },
    ],
    faqs: [
      {
        q: "No me deja facturar todo el pedido",
        a: "Solo se factura lo entregado. Revisa en el pedido la columna Entregado y los envíos pendientes.",
      },
      {
        q: "«Faltan datos fiscales del cliente»",
        a: "Completa en la ficha del cliente la pestaña Datos fiscales.",
      },
      {
        q: "¿Cómo facturo a nombre del cliente una venta de mostrador?",
        a: "En «Nueva factura» usa el campo «Venta de mostrador (folio)».",
      },
    ],
    related: [
      "registrar-un-cobro",
      "cancelar-o-sustituir-factura",
      "factura-global",
      "entregar-pedido",
    ],
  },
  {
    slug: "cancelar-o-sustituir-factura",
    title: "Cancelar o sustituir una factura",
    module: "invoicing",
    kind: "howto",
    summary:
      "Se cancela con un motivo del SAT. Para corregir datos se usa «Sustituir»: la sustituta, al timbrarse, cancela la original con motivo 01.",
    keywords: [
      "cancelar factura",
      "sustituir",
      "refacturar",
      "motivo 01",
      "motivo 02",
      "error en factura",
      "en cancelacion",
      "estatus sat",
    ],
    screens: [INVOICES],
    requires: [INVOICES],
    permission: "Facturación: Cancelar (y Crear/Timbrar para la sustituta).",
    steps: [
      {
        title: "Si hay que corregir datos",
        body: "En la factura timbrada usa «Sustituir»: se crea una copia en borrador relacionada (04). Corrígela y timbra: al timbrarla se cancela la original con motivo 01.",
        href: INVOICES,
      },
      {
        title: "Si solo se cancela",
        body: "«Cancelar factura» con el motivo del SAT: 02 (con errores, sin relación), 03 (no se llevó a cabo) o 04 (operación nominativa en global). El 01 pide la sustituta.",
      },
      {
        title: "Espera la respuesta",
        body: "Algunas cancelaciones piden la aceptación del receptor: la factura queda «En cancelación». Usa «Consultar estatus en el SAT» para actualizarla.",
      },
      {
        title: "Qué pasa al cancelarse",
        body: "Regresa lo facturado a los pedidos y el saldo queda en cero.",
      },
    ],
    faqs: [
      {
        q: "¿Cancelo una factura confirmada que no se timbró?",
        a: "Sí, con motivo y sin ir al SAT. El folio queda usado.",
      },
      {
        q: "La factura tiene pagos",
        a: "Primero cancela los pagos o notas aplicados; luego la factura.",
      },
    ],
    related: ["facturar-un-pedido", "nota-de-credito"],
  },
  {
    slug: "nota-de-credito",
    title: "Hacer una nota de crédito",
    module: "invoicing",
    kind: "howto",
    summary:
      "Desde la factura timbrada: por devolución (cantidades de los renglones o de una devolución registrada) o por bonificación (un importe). Resta del saldo.",
    keywords: [
      "nota de credito",
      "bonificacion",
      "descuento posterior",
      "devolucion",
      "egreso",
      "cfdi de egreso",
    ],
    screens: [NOTES, INVOICES],
    requires: [INVOICES, NOTES],
    permission: "Facturación (Notas de crédito): Crear y Timbrar.",
    steps: [
      {
        title: "Abre la factura",
        body: "Debe estar timbrada y con saldo.",
        href: INVOICES,
      },
      {
        title: "Elige el tipo",
        body: "«Nota de crédito» › «Por devolución» (cantidades por renglón; al marcar una devolución registrada se llenan solas) o «Por bonificación» (importe antes de IVA).",
      },
      {
        title: "Crea y timbra",
        body: "«Crear borrador», revisa y «Timbrar» desde la ficha de la nota. Resta del saldo de la factura.",
      },
    ],
    related: ["devolucion-de-cliente", "cancelar-o-sustituir-factura"],
  },
  {
    slug: "registrar-un-cobro",
    title: "Registrar un cobro (pago del cliente)",
    module: "invoicing",
    kind: "howto",
    summary:
      "Registra lo que pagó el cliente y aplícalo a sus facturas; en las PPD timbra el complemento de pago. Si sobra, queda como anticipo.",
    keywords: [
      "cobro",
      "cobrar factura",
      "pago de cliente",
      "me pagaron",
      "abono",
      "complemento de pago",
      "rep",
      "parcialidad",
      "deposito",
    ],
    screens: [PAYMENTS, RECEIVABLES],
    requires: [PAYMENTS],
    permission: "Facturación (Pagos): Registrar y Timbrar.",
    steps: [
      {
        title: "Empieza el cobro",
        body: "Facturación › Pagos › «Registrar pago»; o «Cobrar» en Cuentas por cobrar; o «Registrar pago» en la factura.",
        href: `${PAYMENTS}?view_type=form`,
      },
      {
        title: "Datos del pago",
        body: "Cliente, fecha, forma de pago, importe, referencia y moneda (en dólares, con su tipo de cambio).",
      },
      {
        title: "Aplícalo",
        body: "Se listan sus facturas con saldo. Captura cuánto va a cada una o usa «Aplicar a lo más antiguo».",
      },
      {
        title: "Registra",
        body: "«Registrar pago». Baja el saldo de las facturas; si sobró, se registra como anticipo (saldo a favor).",
      },
      {
        title: "Complemento (PPD)",
        body: "«Timbrar complemento de pago». Descarga XML y PDF o mándalo por «Correo». Las PUE no llevan complemento.",
      },
    ],
    related: ["cuentas-por-cobrar", "anticipos", "facturar-un-pedido"],
  },
  {
    slug: "cuentas-por-cobrar",
    title: "Cuentas por cobrar y estado de cuenta",
    module: "invoicing",
    kind: "howto",
    summary:
      "Saldo por cliente con antigüedad y límite de crédito, el estado de cuenta para mandar al cliente y el saldo a favor.",
    keywords: [
      "cuentas por cobrar",
      "cartera",
      "adeudo",
      "saldo del cliente",
      "vencido",
      "antiguedad",
      "estado de cuenta",
    ],
    screens: [RECEIVABLES, STATEMENTS],
    requires: [RECEIVABLES, STATEMENTS],
    steps: [
      {
        title: "Revisa la cartera",
        body: "Facturación › Cuentas por cobrar: saldo por cliente, por vencer y vencido por antigüedad, límite de crédito y saldo a favor.",
        href: RECEIVABLES,
      },
      {
        title: "Cobra",
        body: "«Cobrar» abre el registro de pago con ese cliente.",
      },
      {
        title: "Estado de cuenta",
        body: "«Estado de cuenta»: facturas, notas, pagos y anticipos del cliente en un periodo. «Correo» se lo manda.",
        href: STATEMENTS,
      },
    ],
    related: ["registrar-un-cobro", "anticipos"],
  },
  {
    slug: "anticipos",
    title: "Anticipos de clientes",
    module: "invoicing",
    kind: "howto",
    summary:
      "El cliente paga antes de la venta: se timbra el CFDI de anticipo y después se aplica a su factura (relación 07 y nota con forma 30).",
    keywords: [
      "anticipo",
      "adelanto",
      "pago por adelantado",
      "saldo a favor",
      "aplicar anticipo",
    ],
    screens: [ADVANCES],
    requires: [ADVANCES],
    steps: [
      {
        title: "Registra el anticipo",
        body: "Facturación › Anticipos › «Nuevo anticipo»: cliente, importe y forma de pago. «Guardar borrador» y timbra.",
        href: `${ADVANCES}?view_type=form`,
      },
      {
        title: "Aplícalo a la factura",
        body: "Al facturar la venta, aplica el anticipo: la factura se relaciona (07) y se timbra la nota de crédito con forma de pago 30 por el anticipo.",
      },
      {
        title: "Saldo a favor",
        body: "Lo que sobra de un cobro también queda como anticipo del cliente y se ve en Cuentas por cobrar.",
      },
    ],
    related: ["registrar-un-cobro", "facturar-un-pedido"],
  },
  {
    slug: "factura-global",
    title: "Factura global a público en general",
    module: "invoicing",
    kind: "howto",
    summary:
      "Las ventas de mostrador sin factura se juntan en una factura global por periodo (diaria, semanal, quincenal, mensual o bimestral), un concepto por venta.",
    keywords: [
      "factura global",
      "publico en general",
      "mostrador",
      "ventas sin factura",
      "xaxx010101000",
    ],
    screens: [INVOICES],
    requires: [INVOICES],
    before: [
      "Activa la factura global en Configuración de Facturación y elige la periodicidad.",
    ],
    steps: [
      {
        title: "Marca las ventas",
        body: "En el pedido de mostrador marca «No requiere factura»: dice «Sin factura · mostrador».",
      },
      {
        title: "Crea la global",
        body: "Facturación › Facturas › «Factura global»: sucursal, periodicidad y periodo (se propone el último cerrado).",
        href: `${INVOICES}?view_type=global`,
      },
      {
        title: "Revisa las ventas",
        body: "Salen las ventas de mostrador del periodo con casillas para dejar alguna fuera. Avisa si ya pasó el plazo.",
      },
      {
        title: "Crea y timbra",
        body: "«Crear borrador» y «Timbrar». Se cobra al timbrar.",
      },
    ],
    faqs: [
      {
        q: "Un cliente pidió factura de una venta que ya va en la global",
        a: "Usa «Sustituir» en la global y saca esa venta; después factúrala a su nombre con «Venta de mostrador (folio)».",
      },
    ],
    related: ["facturar-un-pedido", "configuracion-de-facturacion"],
  },
  {
    slug: "ventas-en-dolares",
    title: "Vender y facturar en dólares",
    module: "invoicing",
    kind: "concept",
    summary:
      "Con la multimoneda activa, pedidos, facturas y cobros pueden ir en USD con su tipo de cambio; el cobro en pesos registra la diferencia cambiaria.",
    keywords: [
      "dolares",
      "usd",
      "moneda",
      "tipo de cambio",
      "banxico",
      "diferencia cambiaria",
    ],
    screens: [SETTINGS],
    requires: [SETTINGS, INVOICES],
    sections: [
      {
        title: "Cómo funciona",
        body: [
          "En Configuración de Facturación se activa «Vender y facturar también en dólares» y la fuente del tipo de cambio (manual o Banxico, con token por empresa).",
          "El pedido elige moneda y tipo de cambio; los precios de lista en pesos se convierten.",
          "La factura toma el tipo de cambio de su fecha. Un cobro en pesos de una factura en dólares registra la diferencia cambiaria.",
        ],
      },
    ],
    related: ["configuracion-de-facturacion"],
  },
  {
    slug: "configuracion-de-facturacion",
    title: "Configuración de Facturación",
    module: "invoicing",
    kind: "howto",
    summary:
      "Series por sucursal, factura global, moneda y tipo de cambio, y reglas de proveedores (diferencia aceptada, XML obligatorio, autorización de pagos).",
    keywords: [
      "series",
      "folios",
      "configurar facturacion",
      "serie por sucursal",
    ],
    screens: [SETTINGS],
    requires: [SETTINGS],
    steps: [
      {
        title: "Abre la configuración",
        body: "Facturación › Configuración.",
        href: SETTINGS,
      },
      {
        title: "Series por sucursal",
        body: "Serie de facturas, notas de crédito y pagos (complemento) de cada sucursal.",
      },
      {
        title: "Factura global",
        body: "Interruptor y periodicidad por omisión.",
      },
      {
        title: "Moneda",
        body: "Dólares y tipo de cambio (ver [[ventas-en-dolares|Vender en dólares]]).",
      },
      {
        title: "Proveedores",
        body: "Diferencia aceptada contra las órdenes, «Pedir el XML del proveedor para confirmar sus facturas» y si los pagos se autorizan.",
      },
    ],
    related: ["timbrado-fiscal", "factura-global"],
  },
  {
    slug: "enviar-documentos-por-correo",
    title: "Mandar documentos por correo",
    module: "invoicing",
    kind: "howto",
    summary:
      "Cotizaciones, órdenes, facturas, notas, pagos y estados de cuenta se mandan con su PDF (y XML) usando el correo de Ajustes › Correo.",
    keywords: [
      "correo",
      "email",
      "enviar factura",
      "mandar pdf",
      "mandar cotizacion",
    ],
    screens: [INVOICES, "/app/sales/orders", "/app/purchases/orders"],
    requires: [
      INVOICES,
      "/app/sales/quotations",
      "/app/sales/orders",
      "/app/purchases/quotations",
      "/app/purchases/orders",
    ],
    steps: [
      {
        title: "Guarda primero",
        body: "El documento debe estar guardado; si tienes cambios, el sistema te pide guardarlos.",
      },
      {
        title: "Abre el diálogo",
        body: "«Correo» o «Enviar por correo» propone el contacto principal y el correo general del cliente o proveedor. Cambia destinatarios y agrega copias.",
      },
      {
        title: "Elige la plantilla y ajusta el texto",
        body: "El asunto y el mensaje llegan llenos con la plantilla predeterminada. Elige otra o cámbialos: solo afecta a ese envío.",
      },
      {
        title: "Revisa el historial",
        body: "La ficha muestra los envíos por correo con fecha, usuario, destinatarios y, si falló, el error.",
      },
    ],
    faqs: [
      {
        q: "«Sin SMTP no se manda»",
        a: "El dueño debe configurar Ajustes › Correo.",
      },
    ],
    related: ["plantillas-de-correo", "correo-de-la-empresa"],
  },
];
