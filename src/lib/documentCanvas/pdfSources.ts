/** Documentos con PDF de formato elegible: su ruta en el API y la que lo descarga con la sesión. */
export const PDF_SOURCES = {
  sale: { api: "/tenant/sales/orders", href: "/app/sales/download?kind=pdf" },
  purchase: { api: "/tenant/purchases/orders", href: "/app/purchases/download?kind=pdf" },
  invoice: { api: "/tenant/invoicing/customer-invoices", href: "/app/invoicing/download?kind=pdf&doc=invoice" },
  credit_note: { api: "/tenant/invoicing/customer-credit-notes", href: "/app/invoicing/download?kind=pdf&doc=credit_note" },
  advance: { api: "/tenant/invoicing/customer-advances", href: "/app/invoicing/download?kind=pdf&doc=advance" },
  waybill: { api: "/tenant/fleet/waybills", href: "/app/fleet/waybills/pdf?" },
} as const;
export type PdfKind = keyof typeof PDF_SOURCES;
