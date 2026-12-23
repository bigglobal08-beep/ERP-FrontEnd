import type { IDocumentRelation } from "@/lib/documents/relations";
// Facturación (módulo sale-invoice; requiere Ventas): facturas de lo entregado de los pedidos.
export type InvoiceStatus = "draft" | "confirmed" | "stamped" | "cancelling" | "cancelled";
export type InvoicePaymentStatus = "pending" | "partial" | "paid";

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  draft: "Borrador",
  confirmed: "Confirmada",
  stamped: "Timbrada",
  cancelling: "En cancelación",
  cancelled: "Cancelada",
};
export const INVOICE_STATUS_BADGE: Record<InvoiceStatus, string> = {
  draft: "badge-ghost",
  confirmed: "badge-info",
  stamped: "badge-success",
  cancelling: "badge-warning",
  cancelled: "badge-error",
};
export const INVOICE_PAYMENT_LABELS: Record<InvoicePaymentStatus, string> = { pending: "Por cobrar", partial: "Cobro parcial", paid: "Cobrada" };
// Motivos de cancelación del SAT
export const CANCEL_MOTIVES = [
  { value: "01", label: "01 · Comprobante emitido con errores con relación (se sustituye)" },
  { value: "02", label: "02 · Comprobante emitido con errores sin relación" },
  { value: "03", label: "03 · No se llevó a cabo la operación" },
  { value: "04", label: "04 · Operación nominativa relacionada en una factura global" },
] as const;

export interface IInvoiceLine {
  id: string;
  // Nota de crédito por devolución: renglón de la factura que acredita; factura: lo ya acreditado
  invoiceLineId: string | null;
  creditedQuantity: number;
  orderId: string;
  orderFolio: string;
  saleLineId: string;
  lineNumber: number;
  productId: string;
  description: string;
  satProductKey: string;
  satUnitKey: string;
  unitName: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  amount: number;
  discountAmount: number;
  subtotal: number;
  ivaRate: number;
  /** IVA, IEPS, exentos y retenciones del renglón (importe positivo; las retenciones restan). */
  taxes: IInvoiceLineTax[];
  taxTotal: number;
  total: number;
}

export type InvoiceKind = "invoice" | "credit_note" | "advance";

export interface IInvoiceLineTax {
  name: string;
  label: string;
  satTax: "001" | "002" | "003";
  kind: "transfer" | "withholding";
  factorType: "Tasa" | "Cuota" | "Exento";
  rate: number | null;
  base: number;
  amount: number;
}
/** Impuestos del documento agrupados (como en el CFDI). */
export interface ITaxSummary {
  label: string;
  kind: "transfer" | "withholding";
  base: number;
  amount: number;
}

// ---- Correo ----
/** Envío por correo del documento timbrado (PDF y XML). */
export interface IDocumentEmail {
  at: string;
  to: string[];
  cc: string[];
  auto: boolean;
  ok: boolean;
  error: string | null;
  byName: string | null;
}
/** Qué documento se manda: factura, nota de crédito o complemento de pago. */
export type EmailTarget = { kind: InvoiceKind | "payment"; id: string };
export interface IInvoicingEmailSettings {
  enabled: boolean;
  host: string;
  port: number;
  secure: boolean;
  user: string | null;
  hasPassword: boolean;
  fromName: string;
  fromEmail: string;
  replyTo: string | null;
  bcc: string | null;
  autoSend: boolean;
}

// ---- Factura global (público en general) ----
export type GlobalPeriodicity = "01" | "02" | "03" | "04" | "05";
export const GLOBAL_PERIODICITY_LABELS: Record<GlobalPeriodicity, string> = {
  "01": "Diaria",
  "02": "Semanal",
  "03": "Quincenal",
  "04": "Mensual",
  "05": "Bimestral",
};
export interface IInvoiceGlobal {
  periodicity: GlobalPeriodicity;
  months: string;
  year: number;
  from: string;
  to: string;
}
/** Venta de mostrador del periodo con lo disponible para la global. */
export interface IGlobalCandidate {
  orderId: string;
  folio: string;
  date: string;
  client: string;
  paymentForm: string | null;
  total: number;
  lines: { saleLineId: string; quantity: number }[];
}
export interface GlobalInvoiceInput {
  branchId: string;
  periodicity: GlobalPeriodicity;
  from: string;
  to: string;
  excludedOrderIds?: string[];
  notes?: string | null;
}
export type CreditReason = "return" | "discount" | "advance";
export const CREDIT_REASON_LABELS: Record<CreditReason, string> = { return: "Devolución", discount: "Bonificación", advance: "Aplicación de anticipo" };

export interface IInvoice {
  // Otros trámites ligados: devolución, nota de crédito, viaje... (RelationBadges)
  relations?: IDocumentRelation[];
  id: string;
  kind: InvoiceKind;
  // Nota de crédito: la factura relacionada (01), por qué y las devoluciones (DVC) que acredita
  related: { invoiceId: string; folio: string; uuid: string; relationType: string } | null;
  creditReason: CreditReason | null;
  returnIds: string[];
  // Factura (detalle): sus notas de crédito
  creditNotes: { id: string; folio: string | null; status: InvoiceStatus; total: number; reason: CreditReason | null; date: string }[];
  folio: string | null;
  series: string;
  status: InvoiceStatus;
  branchId: string;
  client: { id: string; code: string; name: string; rfc: string; businessName: string; taxRegime: string; zipCode: string };
  orders: { id: string; folio: string }[];
  date: string;
  paymentForm: string;
  paymentMethod: "PUE" | "PPD";
  cfdiUse: string;
  currency: "MXN" | "USD";
  // Pesos por dólar del día de emisión (1 en MXN)
  exchangeRate: number;
  creditDays: number;
  dueDate: string;
  subtotal: number;
  discountTotal: number;
  /** Trasladados menos retenidos. */
  taxTotal: number;
  transferredTotal: number;
  withheldTotal: number;
  taxSummary: ITaxSummary[];
  total: number;
  balance: number;
  paymentStatus: InvoicePaymentStatus;
  overdue: boolean;
  stamp: { provider: "sw-sapien" | "simulated"; environment: "test" | "production" | null; uuid: string; issuerRfc: string; stampedAt: string } | null;
  cancellation: {
    motive: string;
    substitution: string | null;
    reason: string;
    satCode: string | null;
    lastCheck: { at: string; state: string; cancelStatus: string | null } | null;
  } | null;
  // Factura global a público en general: periodicidad (c_Periodicidad), meses (c_Meses), año y periodo de las ventas
  global: IInvoiceGlobal | null;
  emails: IDocumentEmail[];
  // Factura: anticipos aplicados (relación 07). Anticipo: lo disponible y lo aplicado. Nota de aplicación: su anticipo
  advances: { advanceId: string; folio: string; uuid: string; amount: number }[];
  advance: { available: number; applied: number; paidAt: string; orderId: string | null; orderFolio: string | null } | null;
  advanceId: string | null;
  // Factura sustituida: la que la sustituye (relación 04)
  substitutedBy: { id: string; folio: string | null; status: InvoiceStatus; uuid: string | null } | null;
  notes: string | null;
  lineCount: number;
  lines?: IInvoiceLine[];
  statusHistory: { status: InvoiceStatus; at: string; byName: string | null; note: string | null }[];
  stampedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Pedido con lo entregado por facturar por renglón (available). */
export interface IInvoiceableOrder {
  orderId: string;
  folio: string;
  branchId: string;
  date: string;
  paymentForm: string | null;
  paymentMethod: "PUE" | "PPD" | null;
  cfdiUse: string | null;
  creditDays: number;
  lines: {
    saleLineId: string;
    lineNumber: number;
    productId: string;
    description: string;
    quantity: number;
    delivered: number;
    returned: number;
    invoiced: number;
    available: number;
    unitPrice: number;
    discount: number;
  }[];
}

export interface IInvoiceClientOption {
  id: string;
  code: string;
  name: string;
  orders: number;
}

export interface InvoiceInput {
  advances?: { advanceId: string; amount: number }[];
  clientId: string;
  date?: string;
  paymentForm?: string | null;
  paymentMethod?: "PUE" | "PPD" | null;
  cfdiUse?: string | null;
  notes?: string | null;
  lines: { orderId: string; saleLineId: string; quantity: number }[];
}

/** Lo acreditable de una factura timbrada. */
export interface ICreditable {
  balance: number;
  /** Impuestos netos por peso de base (para estimar). */
  taxFactor: number;
  lines: {
    invoiceLineId: string;
    lineNumber: number;
    orderFolio: string;
    description: string;
    quantity: number;
    credited: number;
    available: number;
    unitPrice: number;
    discount: number;
    ivaRate: number;
    taxFactor: number;
    /** Impuestos del renglón (ej. "IVA 16%", "Ret. ISR 1.25%"). */
    taxes: string[];
  }[];
  returns: {
    id: string;
    folio: string | null;
    date: string;
    reason: string | null;
    saleFolio: string | null;
    lines: { invoiceLineId: string | null; description: string | null; quantity: number }[];
  }[];
}

export interface CreditNoteInput {
  reason: CreditReason;
  lines?: { invoiceLineId: string; quantity: number }[];
  returnIds?: string[];
  amount?: number | null;
  description?: string | null;
  paymentForm?: string | null;
  notes?: string | null;
}

export interface InvoiceOperations {
  creditNote: boolean;
  // Cobranza: registrar cobros desde la factura
  payment: boolean;
  create: boolean;
  update: boolean;
  delete: boolean;
  // Confirmar: toma folio sin timbrar (timbrar un borrador también lo confirma)
  confirm: boolean;
  stamp: boolean;
  cancel: boolean;
  email: boolean;
}

const money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
export const moneyText = (value: number) => money.format(value);

// ---- Cobros y cuentas por cobrar ----
export type PaymentStatus = "applied" | "cancelled";
export type RepStatus = "none" | "pending" | "stamped" | "cancelled";
export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = { applied: "Aplicado", cancelled: "Cancelado" };
export const REP_STATUS_LABELS: Record<RepStatus, string> = { none: "No lleva", pending: "Por timbrar", stamped: "Timbrado", cancelled: "Cancelado" };
export const REP_STATUS_BADGE: Record<RepStatus, string> = {
  none: "badge-ghost",
  pending: "badge-warning",
  stamped: "badge-success",
  cancelled: "badge-error",
};

export interface IPayment {
  id: string;
  folio: string;
  status: PaymentStatus;
  branchId: string;
  client: { id: string; code: string; name: string; rfc: string };
  paidAt: string;
  paymentForm: string;
  amount: number;
  // Moneda del pago, tipo de cambio del día del pago y diferencia cambiaria (pesos)
  currency: "MXN" | "USD";
  exchangeRate: number;
  fxDifference: number;
  reference: string | null;
  notes: string | null;
  applications: {
    invoiceId: string;
    folio: string;
    uuid: string;
    paymentMethod: "PUE" | "PPD";
    installment: number;
    previousBalance: number;
    // Aplicado en la moneda de la factura; en la del pago; diferencia cambiaria (pesos)
    amount: number;
    newBalance: number;
    currency: "MXN" | "USD";
    invoiceExchangeRate: number;
    paidAmount: number;
    fxDifference: number;
  }[];
  repStatus: RepStatus;
  rep: { provider: "sw-sapien" | "simulated"; environment: "test" | "production" | null; uuid: string; stampedAt: string } | null;
  cancellation: { motive: string; reason: string; satCode: string | null; at: string } | null;
  statusHistory: { status: string; at: string; byName: string | null; note: string | null }[];
  emails: IDocumentEmail[];
  createdAt: string;
  updatedAt: string;
}

export interface IPayableInvoice {
  id: string;
  folio: string;
  branchId: string;
  date: string;
  dueDate: string;
  paymentMethod: "PUE" | "PPD";
  currency: "MXN" | "USD";
  exchangeRate: number;
  total: number;
  balance: number;
  overdue: boolean;
  orders: string[];
}

export interface IReceivableRow {
  clientId: string;
  code: string;
  name: string;
  rfc: string;
  invoices: number;
  // En pesos (las facturas en dólares por su tipo de cambio); aparte, el saldo en dólares
  balance: number;
  balanceUsd: number;
  // Saldo a favor: anticipos por aplicar (pesos)
  advanceAvailable: number;
  current: number;
  d30: number;
  d60: number;
  d90: number;
  d90plus: number;
  overdue: number;
  oldestDue: string | null;
  creditLimit: number | null;
  creditDays: number;
}

export interface IReceivables {
  rows: IReceivableRow[];
  totals: { balance: number; current: number; d30: number; d60: number; d90: number; d90plus: number; overdue: number; advanceAvailable: number };
}

export interface PaymentInput {
  clientId: string;
  paidAt?: string;
  paymentForm: string;
  currency?: "MXN" | "USD";
  exchangeRate?: number | null;
  reference?: string | null;
  notes?: string | null;
  applications: { invoiceId: string; amount: number }[];
}

// ---- Configuración de Facturación ----
export interface IInvoicingSettings {
  branchSeries: {
    branchId: string;
    branchName: string;
    branchCode: string;
    invoice: string | null;
    creditNote: string | null;
    payment: string | null;
    defaults: { invoice: string; creditNote: string; payment: string };
  }[];
  globalInvoice: { enabled: boolean; periodicity: GlobalPeriodicity };
  publicClient: { id: string; code: string; name: string } | null;
  /** Cuentas por pagar: diferencia aceptada contra las órdenes y si los pagos a proveedores se autorizan. */
  supplierTolerance: number;
  supplierPaymentAuthorization: boolean;
  supplierRequireXml: boolean;
  updatedAt: string | null;
}

// ---- Anticipos y estado de cuenta ----
export interface IAvailableAdvance {
  id: string;
  folio: string;
  uuid: string;
  date: string;
  currency: "MXN" | "USD";
  exchangeRate: number;
  total: number;
  available: number;
  orderFolio: string | null;
}

export interface AdvanceInput {
  clientId: string;
  branchId: string;
  amount: number;
  currency?: "MXN" | "USD";
  exchangeRate?: number | null;
  taxIds?: string[];
  paymentForm: string;
  paidAt?: string;
  orderId?: string | null;
  description?: string | null;
  notes?: string | null;
}

export interface IStatementMovement {
  date: string;
  type: "invoice" | "credit_note" | "payment";
  folio: string;
  reference: string | null;
  charge: number;
  credit: number;
  balance: number;
}

export interface IClientStatement {
  client: { id: string; code: string; name: string; rfc: string | null; creditDays: number; creditLimit: number | null };
  from: string;
  to: string;
  generatedAt: string;
  sections: { currency: "MXN" | "USD"; opening: number; charges: number; credits: number; closing: number; movements: IStatementMovement[] }[];
  openInvoices: { id: string; folio: string; date: string; dueDate: string; currency: "MXN" | "USD"; total: number; balance: number; daysLate: number }[];
  aging: { currency: "MXN" | "USD"; current: number; d30: number; d60: number; d90: number; d90plus: number }[];
  advances: { folio: string; date: string; currency: "MXN" | "USD"; total: number; available: number }[];
}
