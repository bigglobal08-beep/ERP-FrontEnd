import type { IDocArticle } from "../types";

const INVOICES = "/app/invoicing/supplier-invoices";
const NOTES = "/app/invoicing/supplier-credit-notes";
const PAYMENTS = "/app/invoicing/supplier-payments";
const PAYABLES = "/app/invoicing/payables";
const ALL = [INVOICES, NOTES, PAYMENTS, PAYABLES];

export const PAYABLES_DOCS: IDocArticle[] = [
  {
    slug: "proveedores-y-pagos",
    title: "Proveedores y pagos: visión general",
    module: "payables",
    kind: "overview",
    summary:
      "Facturas y notas de crédito de proveedores (con o sin XML), pagos programados, autorizados y pagados, y Cuentas por pagar.",
    keywords: [
      "cuentas por pagar",
      "pagos a proveedores",
      "facturas de proveedor",
      "tesoreria",
    ],
    screens: [PAYABLES],
    requires: ALL,
    flow: {
      title: "De la factura al pago",
      states: [
        {
          label: "Factura en borrador",
          note: "Subida con XML o creada desde la orden",
          tone: "neutral",
        },
        { label: "Confirmada", note: "Queda por pagar", tone: "info" },
        { label: "Pago programado", note: "Aparta el saldo", tone: "warning" },
        { label: "Autorizado", tone: "info" },
        {
          label: "Pagado",
          note: "Sube el complemento del proveedor",
          tone: "success",
        },
      ],
    },
    links: [
      {
        module: "purchases",
        text: "La factura se liga a las órdenes y suma lo facturado; hereda sus condiciones de pago.",
        slug: "condiciones-de-pago-en-la-orden",
      },
      {
        module: "catalogs",
        text: "Del proveedor: crédito (fecha de vencimiento), condiciones de pronto pago y cuentas bancarias.",
        slug: "proveedores",
      },
    ],
    related: ["factura-de-proveedor", "programar-y-pagar-a-proveedores"],
  },
  {
    slug: "factura-de-proveedor",
    title: "Registrar la factura de un proveedor",
    module: "payables",
    kind: "howto",
    summary:
      "Sube el XML y ligalo a las órdenes de compra (o márcalo como gasto), o créala desde la orden sin XML y adjúntalo después. Al confirmar queda por pagar.",
    keywords: [
      "factura de proveedor",
      "subir xml",
      "cfdi del proveedor",
      "gasto",
      "factura de compra",
      "registrar factura",
    ],
    screens: [INVOICES, NOTES],
    requires: [INVOICES],
    permission: "Facturación (Facturas de proveedor): Crear y Confirmar.",
    steps: [
      {
        title: "Desde la orden de compra",
        body: "En la orden: «Crear factura» (sin XML, con lo recibido sin facturar a precios de la orden) o «Subir XML del proveedor». En la lista de órdenes puedes marcar varias del mismo proveedor y moneda.",
        href: "/app/purchases/orders",
      },
      {
        title: "O desde Facturación",
        body: "Facturas de proveedor › subir: elige el XML (muestra emisor y total) y si es «De órdenes de compra» o «Gasto (sin orden)» con su categoría.",
        href: INVOICES,
      },
      {
        title: "Revisa la diferencia",
        body: "En el borrador ajusta cantidades por renglón de las órdenes. La diferencia contra las órdenes debe quedar dentro de la tolerancia de Configuración de Facturación.",
      },
      {
        title: "Confirma",
        body: "«Confirmar»: toma folio, suma lo facturado a las órdenes y queda en Cuentas por pagar con su vencimiento (días de crédito del proveedor) y su pronto pago (condiciones de la orden).",
      },
      {
        title: "Si no tenía XML",
        body: "La factura dice «Sin XML»: adjúntalo cuando llegue. Si la configuración pide el XML para confirmar, hasta entonces.",
      },
    ],
    faqs: [
      {
        q: "El RFC del XML no existe",
        a: "Da de alta al proveedor con ese RFC en Proveedores.",
      },
      {
        q: "Nota de crédito del proveedor",
        a: "En la factura, «Subir nota de crédito» con su XML: resta del saldo.",
      },
    ],
    related: ["programar-y-pagar-a-proveedores", "recibir-mercancia"],
  },
  {
    slug: "programar-y-pagar-a-proveedores",
    title: "Programar, autorizar y pagar a proveedores",
    module: "payables",
    kind: "howto",
    summary:
      "Programa el pago con las facturas y el pronto pago sugerido, autorízalo y regístralo pagado con referencia. Después sube el complemento del proveedor.",
    keywords: [
      "pagar proveedor",
      "programar pago",
      "autorizar pago",
      "transferencia",
      "spei",
      "pronto pago",
      "complemento del proveedor",
    ],
    screens: [PAYMENTS, PAYABLES],
    requires: [PAYMENTS, PAYABLES],
    permission: "Pagos a proveedores: Programar, Autorizar y Pagar.",
    steps: [
      {
        title: "Programa",
        body: "«Programar pago» (o desde Cuentas por pagar): proveedor, día programado y forma de pago. Se listan sus facturas con saldo libre y el descuento por pronto pago sugerido para ese día.",
        href: `${PAYMENTS}?view_type=form`,
      },
      {
        title: "Autoriza",
        body: "Quien tiene la acción lo autoriza. Si la configuración no pide autorización, se paga directo. Cambiar un pago autorizado lo regresa a programado.",
      },
      {
        title: "Paga",
        body: "Registra el día, la referencia, la cuenta y, en dólares, el tipo de cambio. Baja el saldo de las facturas.",
      },
      {
        title: "Complemento",
        body: "Si las facturas eran PPD, sube el complemento que te mande el proveedor.",
      },
    ],
    faqs: [
      {
        q: "Ya no me deja programar más de una factura",
        a: "Su saldo ya está apartado en otro pago programado. Cancélalo o ajústalo.",
      },
    ],
    related: ["condiciones-de-pago-en-la-orden", "factura-de-proveedor"],
  },
];
