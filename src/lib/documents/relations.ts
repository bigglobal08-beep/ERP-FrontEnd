// Marcas de documentos con otros trámites ligados. Los tipos los manda el back (helpers/document-relations.ts).
import { tripHref } from "@/lib/fleet/trips";
import { inventoryDocumentHref } from "@/lib/inventory/routes";
import { visitHref } from "@/lib/logistics/routes";
import { invoiceHref } from "@/lib/invoices/routes";
import { supplierInvoiceHref, supplierPaymentHref } from "@/lib/payables/routes";
import { RETURNS_PATH } from "@/lib/purchases/routes";
import { SALE_RETURNS_PATH } from "@/lib/sales/routes";

export type RelationType =
  | "sale_return"
  | "purchase_return"
  | "credit_note"
  | "supplier_credit_note"
  | "supplier_invoice"
  | "supplier_payment"
  | "trip"
  | "visit"
  | "backorder"
  | "quarantine";

export interface IDocumentRelation {
  type: RelationType;
  count: number;
  /** Los primeros ligados; vacío si el usuario no puede ver esa sección. */
  items: { id: string; folio: string | null }[];
}

export const RELATIONS: Record<RelationType, { label: string; badge: string; href?: (id: string) => string }> = {
  sale_return: { label: "Con devolución", badge: "badge-error", href: (id) => `${SALE_RETURNS_PATH}?id=${encodeURIComponent(id)}` },
  purchase_return: { label: "Con devolución", badge: "badge-error", href: (id) => `${RETURNS_PATH}?id=${encodeURIComponent(id)}` },
  credit_note: { label: "Con nota de crédito", badge: "badge-secondary", href: (id) => invoiceHref(id, "credit_note") },
  supplier_credit_note: { label: "Con nota de crédito", badge: "badge-secondary", href: (id) => supplierInvoiceHref(id, "credit_note") },
  supplier_invoice: { label: "Con factura", badge: "badge-info", href: (id) => supplierInvoiceHref(id) },
  supplier_payment: { label: "Pago programado", badge: "badge-info", href: supplierPaymentHref },
  trip: { label: "Con viaje", badge: "badge-info", href: tripHref },
  visit: { label: "En Logística", badge: "badge-info", href: visitHref },
  backorder: { label: "Dejó pendiente", badge: "badge-warning", href: inventoryDocumentHref },
  quarantine: { label: "Por inspeccionar", badge: "badge-warning" },
};
