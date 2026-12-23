import type { IDocumentRelation } from "@/lib/documents/relations";
import type { IPaymentPlan } from "@/lib/suppliers/interface";
import type { Currency } from "@/lib/currency";

// Cuentas por pagar: facturas y notas de crédito de proveedor (XML del proveedor) y pagos con autorización.

export type SupplierDocKind = "invoice" | "credit_note";
export type SupplierInvoiceStatus = "draft" | "registered" | "cancelled";
export type SupplierPaymentStatus = "scheduled" | "authorized" | "paid" | "cancelled";
export type SupplierBalanceStatus = "pending" | "partial" | "paid";

export const SUPPLIER_INVOICE_STATUS_LABELS: Record<SupplierInvoiceStatus, string> = { draft: "Borrador", registered: "Confirmada", cancelled: "Cancelada" };
export const SUPPLIER_INVOICE_STATUS_BADGE: Record<SupplierInvoiceStatus, string> = {
  draft: "badge-warning",
  registered: "badge-success",
  cancelled: "badge-error",
};
export const SUPPLIER_BALANCE_LABELS: Record<SupplierBalanceStatus, string> = { pending: "Por pagar", partial: "Pago parcial", paid: "Pagada" };
export const SUPPLIER_BALANCE_BADGE: Record<SupplierBalanceStatus, string> = { pending: "badge-warning", partial: "badge-info", paid: "badge-success" };
export const SUPPLIER_PAYMENT_STATUS_LABELS: Record<SupplierPaymentStatus, string> = {
  scheduled: "Programado",
  authorized: "Autorizado",
  paid: "Pagado",
  cancelled: "Cancelado",
};
export const SUPPLIER_PAYMENT_STATUS_BADGE: Record<SupplierPaymentStatus, string> = {
  scheduled: "badge-warning",
  authorized: "badge-info",
  paid: "badge-success",
  cancelled: "badge-error",
};

export interface ISupplierRef {
  id: string;
  code: string;
  name: string;
  rfc: string;
}

export interface ISupplierCfdiTax {
  satTax: string;
  kind: "transfer" | "withholding";
  factorType: string;
  rate: number | null;
  base: number;
  amount: number | null;
}

export interface ISupplierInvoiceLine {
  id: string;
  productCode: string;
  identification: string | null;
  quantity: number;
  unitCode: string;
  unit: string | null;
  description: string;
  unitPrice: number;
  amount: number;
  discount: number;
  taxes: ISupplierCfdiTax[];
}

export interface ISupplierAllocation {
  orderId: string;
  orderFolio: string;
  lineId: string;
  lineNumber: number;
  productId: string;
  description: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  subtotal: number;
}

export interface ISupplierInvoice {
  // Otros trámites ligados: devolución, nota de crédito, viaje... (RelationBadges)
  relations?: IDocumentRelation[];
  id: string;
  kind: SupplierDocKind;
  folio: string | null;
  status: SupplierInvoiceStatus;
  branchId: string;
  supplier: ISupplierRef;
  /** Del XML del proveedor o capturada desde las órdenes (el XML se adjunta después). */
  source: "xml" | "orders";
  hasXml: boolean;
  uuid: string | null;
  cfdiSeries: string | null;
  cfdiFolio: string | null;
  date: string;
  currency: Currency;
  exchangeRate: number;
  paymentMethod: string | null;
  paymentForm: string | null;
  subtotal: number;
  discount: number;
  transferred: number;
  withheld: number;
  total: number;
  creditDays: number;
  dueDate: string;
  overdue: boolean;
  purchaseOrders: { id: string; folio: string }[];
  // De dónde salen sus condiciones de pago: su orden de compra o las vigentes del proveedor; con las de la orden, el
  // presupuesto de pronto pago desde la fecha de la factura (solo en el detalle)
  paymentTermsSource?: "order" | "supplier";
  paymentPlan?: IPaymentPlan;
  expenseCategory: string | null;
  related: { invoiceId: string; folio: string | null; uuid: string } | null;
  difference: number;
  differenceExceeded: boolean;
  balance: number;
  paymentStatus: SupplierBalanceStatus;
  discountTaken: number;
  satStatus: { state: string; checkedAt: string } | null;
  notes: string | null;
  fileName: string | null;
  lines?: ISupplierInvoiceLine[];
  allocations?: ISupplierAllocation[];
  creditNotes: { id: string; folio: string | null; status: SupplierInvoiceStatus; total: number; date: string }[];
  payments: { id: string; folio: string; status: SupplierPaymentStatus; scheduledDate: string; paidDate: string | null; amount: number }[];
  statusHistory: { status: SupplierInvoiceStatus; at: string; note: string | null }[];
  registeredAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IBillableOrder {
  id: string;
  folio: string;
  date: string;
  currency: Currency;
  branchId: string;
  billingStatus: "none" | "partial" | "full";
  lines: { id: string; number: number; productId: string; description: string; unitPrice: number; discount: number; available: number; subtotal: number }[];
}

export interface SupplierInvoiceUpload {
  xml: string;
  fileName?: string | null;
  purchaseOrderIds?: string[];
  expenseCategory?: string | null;
  branchId?: string | null;
  notes?: string | null;
}

export interface ISupplierPaymentApplication {
  invoiceId: string;
  folio: string;
  uuid: string | null;
  currency: Currency;
  invoiceExchangeRate: number;
  amount: number;
  discount: number;
  paidAmount: number;
  fxDifference: number;
}

export interface ISupplierPayment {
  id: string;
  folio: string;
  status: SupplierPaymentStatus;
  branchId: string;
  supplier: ISupplierRef;
  scheduledDate: string;
  paidDate: string | null;
  currency: Currency;
  exchangeRate: number;
  paymentForm: string;
  account: string | null;
  reference: string | null;
  applications: ISupplierPaymentApplication[];
  amount: number;
  discountTotal: number;
  fxDifference: number;
  rep: { uuid: string; uploadedAt: string } | null;
  needsRep: boolean;
  /** La empresa pide autorizar antes de pagar (Configuración de Facturación). */
  requiresAuthorization: boolean;
  notes: string | null;
  cancelReason: string | null;
  statusHistory: { status: SupplierPaymentStatus; at: string; by: string | null; note: string | null }[];
  scheduledBy: string | null;
  authorizedBy: string | null;
  paidBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IPayableSupplierInvoice {
  id: string;
  folio: string;
  cfdiFolio: string;
  uuid: string | null;
  date: string;
  dueDate: string;
  overdue: boolean;
  currency: Currency;
  exchangeRate: number;
  paymentMethod: string | null;
  total: number;
  balance: number;
  reserved: number;
  available: number;
  suggestedDiscount: { percent: number; amount: number } | null;
  expenseCategory: string | null;
  purchaseFolios: string[];
}

export interface SupplierPaymentInput {
  supplierId: string;
  scheduledDate: string;
  currency: Currency;
  paymentForm: string;
  account?: string | null;
  reference?: string | null;
  notes?: string | null;
  applications: { invoiceId: string; amount: number; discount: number }[];
}

type Buckets = { current: number; d1_30: number; d31_60: number; d61_90: number; d90: number };
export interface IPayablesRow extends Buckets {
  supplier: ISupplierRef;
  invoices: number;
  balance: number;
  balanceUsd: number;
  scheduled: number;
  overdue: number;
  nextDue: string | null;
}
export interface IPayables {
  rows: IPayablesRow[];
  totals: Buckets & { balance: number; balanceUsd: number; scheduled: number; overdue: number };
}

/** Lee el RFC del emisor y el tipo de comprobante del XML (solo para orientar al usuario; el API lo valida). */
export function peekCfdi(xml: string): {
  type: string | null;
  issuerRfc: string | null;
  issuerName: string | null;
  total: number | null;
  currency: string | null;
} {
  const attr = (tag: string, name: string) => {
    const match = new RegExp(`<(?:\\w+:)?${tag}\\b[^>]*?\\s${name}="([^"]*)"`, "i").exec(xml);
    return match ? match[1] : null;
  };
  const total = attr("Comprobante", "Total");
  return {
    type: attr("Comprobante", "TipoDeComprobante"),
    issuerRfc: attr("Emisor", "Rfc")?.toUpperCase() ?? null,
    issuerName: attr("Emisor", "Nombre"),
    total: total ? Number(total) : null,
    currency: attr("Comprobante", "Moneda"),
  };
}
