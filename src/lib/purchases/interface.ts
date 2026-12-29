import type { IDocumentRelation } from "@/lib/documents/relations";
import type { IPaymentPlan, ISupplierPaymentTerm } from "@/lib/suppliers/interface";
import type { IDocumentEmail } from "@/lib/invoices/interface";
// Compras (módulo contratable purchases; requiere Inventario y Proveedores). Cotización y orden de compra son el
// mismo documento en distintos estados: dos vistas (Cotizaciones y Órdenes de compra).
import type { IStatusChange } from "@/lib/inventory/interface";

export type PurchaseStatus = "draft" | "sent" | "confirmed" | "partial" | "done" | "cancelled";
export type PurchaseCurrency = "MXN" | "USD";

export const PURCHASE_STATUS_LABELS: Record<PurchaseStatus, string> = {
  draft: "Borrador",
  sent: "Enviada",
  confirmed: "Confirmada",
  partial: "Recibida parcial",
  done: "Recibida",
  cancelled: "Cancelada",
};

export const PURCHASE_STATUS_BADGE: Record<PurchaseStatus, string> = {
  draft: "badge-ghost",
  sent: "badge-info",
  confirmed: "badge-primary",
  partial: "badge-warning",
  done: "badge-success",
  cancelled: "badge-neutral",
};

/** Pasos de la barra de estados: cotización (borrador → enviada) y orden (confirmada → recibida parcial → recibida). */
export const PURCHASE_STEPS = [
  { value: "draft", label: "Borrador" },
  { value: "sent", label: "Enviada" },
  { value: "confirmed", label: "Confirmada" },
  { value: "partial", label: "Recibida parcial" },
  { value: "done", label: "Recibida" },
];

export const isQuotation = (status: PurchaseStatus) => status === "draft" || status === "sent";

export interface IPurchaseLine {
  id: string;
  // Número de partida (fijo desde que se confirma la orden)
  number: number;
  productId: string;
  product: { id: string; sku: string | null; name: string; tracking: "none" | "lot" | "serial"; expiryTracking: boolean; requiresInspection: boolean } | null;
  description: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  expectedDate: string | null;
  taxIds: string[];
  taxes: { taxId: string; name: string; kind: "transfer" | "withholding"; amount: number }[];
  subtotal: number;
  taxTotal: number;
  total: number;
  receivedQuantity: number;
  returnedQuantity: number;
  invoicedQuantity: number;
}

export interface IPurchaseOrder {
  // Otros trámites ligados: devolución, nota de crédito, viaje... (RelationBadges)
  relations?: IDocumentRelation[];
  emails?: IDocumentEmail[];
  id: string;
  folio: string;
  branchId: string;
  branchName: string | null;
  warehouseId: string;
  warehouseCode: string | null;
  warehouseName: string | null;
  supplier: { id: string; code: string; name: string; rfc: string | null };
  buyerId: string | null;
  buyerName: string | null;
  currency: PurchaseCurrency;
  exchangeRate: number | null;
  date: string;
  expectedDate: string | null;
  supplierReference: string | null;
  notes: string | null;
  // La recogemos nosotros (Logística) y dónde, si no es en el domicilio del proveedor
  pickup: boolean;
  pickupPlace: string | null;
  // Condiciones de pago de la orden y su presupuesto de pronto pago (solo en el detalle). paymentPlanSaved: se fijó al
  // confirmar; si no, es una proyección desde hoy (cotización)
  paymentTerms?: ISupplierPaymentTerm[];
  paymentPlan?: IPaymentPlan;
  paymentPlanSaved?: boolean;
  status: PurchaseStatus;
  subtotal: number;
  taxTotal: number;
  total: number;
  billingStatus: "none" | "partial" | "full";
  closeReason: string | null;
  lineCount: number;
  // Avance de la recepción (0 a 1) y si algún renglón tiene devoluciones
  receivedRatio: number;
  hasReturns: boolean;
  sentAt: string | null;
  confirmedAt: string | null;
  partialAt: string | null;
  receivedAt: string | null;
  cancelledAt: string | null;
  createdByName: string | null;
  statusHistory: IStatusChange[];
  lines?: IPurchaseLine[];
  createdAt: string;
  updatedAt: string;
}

export interface IPurchaseLineInput {
  id?: string;
  productId: string;
  description?: string | null;
  quantity: number;
  unitPrice: number;
  discount?: number;
  expectedDate?: string | null;
  taxIds?: string[];
}

export interface PurchaseOrderInput {
  supplierId: string;
  warehouseId: string;
  buyerId?: string | null;
  currency?: PurchaseCurrency;
  exchangeRate?: number | null;
  date: string;
  expectedDate?: string | null;
  supplierReference?: string | null;
  notes?: string | null;
  pickup?: boolean;
  pickupPlace?: string | null;
  lines: IPurchaseLineInput[];
  paymentTerms?: (Partial<Pick<ISupplierPaymentTerm, "id">> & Omit<ISupplierPaymentTerm, "id">)[];
}

export interface IPurchaseSettings {
  overReceiptTolerance: number;
  allowCloseShortage: boolean;
  // La empresa tiene Logística: la orden puede pedir que la recojamos
  logistics?: boolean;
  updatedAt: string;
}

// Opciones de los selectores (GET /tenant/purchases/options/*)
export interface IPurchaseSupplierOption {
  id: string;
  code: string;
  name: string;
  tradeName: string | null;
  rfc: string | null;
  currency: PurchaseCurrency;
  buyerId: string | null;
  leadTimeDays: number | null;
  creditDays: number;
  paymentTerms: ISupplierPaymentTerm[];
}
export interface IPurchaseProductOption {
  id: string;
  sku: string | null;
  name: string;
  tracking: "none" | "lot" | "serial";
  purchaseTaxIds: string[];
}
export interface IPurchaseWarehouseOption {
  id: string;
  code: string;
  name: string;
  branchId: string;
  usesLocations: boolean;
}
export interface IPurchaseTaxOption {
  id: string;
  name: string;
  kind: "transfer" | "withholding";
  factorType: "Tasa" | "Cuota" | "Exento";
  rate: number | null;
}

/** Acciones de Usuarios › Permisos de Compras (el back también las exige). */
export interface PurchaseOperations {
  email: boolean;
  createQuotation: boolean;
  send: boolean;
  confirm: boolean;
  revert: boolean;
  cancel: boolean;
  // Recibir, devolver, cerrar lo que no entregó el proveedor y liberar o rechazar de Cuarentena
  receive: boolean;
  createReturn: boolean;
  closeShortage: boolean;
  inspect: boolean;
  // Cambiar quién la trae en una orden confirmada
  pickup: boolean;
  // Subir la factura del proveedor de la orden (Facturación → Facturas de proveedor)
  invoice?: boolean;
}

/** Recepción o devolución de una orden (GET /orders/:id/documents). */
export interface IPurchaseDocumentRef {
  id: string;
  type: "purchase_receipt" | "purchase_return";
  typeLabel: string;
  folio: string | null;
  date: string;
  status: string;
  lineCount: number;
  total: number | null;
  reason: string | null;
  fromInspection: boolean;
}

export interface IStockKeeperOption {
  id: string;
  name: string;
  source: "employee" | "user";
  position: string | null;
}

export interface ReceiveInput {
  date?: string;
  exchangeRate?: number | null;
  receiverId?: string;
  notes?: string | null;
  lines: { purchaseLineId: string; quantity: number; lotName?: string | null; expiryDate?: string | null; serials?: string[] }[];
  shortage?: "backorder" | "close";
  shortageReason?: string | null;
}

const moneyFormats = new Map<string, Intl.NumberFormat>();
export const purchaseMoney = (value: number, currency: PurchaseCurrency = "MXN") => {
  if (!moneyFormats.has(currency)) moneyFormats.set(currency, new Intl.NumberFormat("es-MX", { style: "currency", currency }));
  return moneyFormats.get(currency)!.format(value);
};

/** Importes de un renglón como los calcula el back (tasa sobre el subtotal, cuota por unidad; retenciones restan). */
export function lineAmounts(line: { quantity: number; unitPrice: number; discount: number; taxIds: string[] }, taxes: IPurchaseTaxOption[]) {
  const round = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
  // Importe y descuento se redondean por separado, como en el CFDI
  const amount = round(line.quantity * line.unitPrice);
  const subtotal = round(amount - round((amount * line.discount) / 100));
  const taxTotal = round(
    line.taxIds.reduce((sum, id) => {
      const tax = taxes.find((item) => item.id === id);
      if (!tax) return sum;
      const amount = tax.factorType === "Tasa" ? subtotal * (tax.rate ?? 0) : tax.factorType === "Cuota" ? line.quantity * (tax.rate ?? 0) : 0;
      return sum + (tax.kind === "withholding" ? -1 : 1) * round(amount);
    }, 0),
  );
  return { subtotal, taxTotal, total: round(subtotal + taxTotal) };
}

/**
 * Contador contra la fecha de entrega programada (lista de Órdenes): por recibir → faltan, hoy o atrasada;
 * recibida → días antes o después de lo programado (cumplimiento del proveedor). Sin fecha: null.
 */
export function deliveryCounter(
  order: Pick<IPurchaseOrder, "status" | "expectedDate" | "receivedAt">,
): { text: string; tone: "normal" | "warning" | "error" | "success" } | null {
  if (!order.expectedDate || order.status === "cancelled") return null;
  const day = (value: string) => Date.UTC(Number(value.slice(0, 4)), Number(value.slice(5, 7)) - 1, Number(value.slice(8, 10)));
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });
  const plural = (n: number) => `${n} ${n === 1 ? "día" : "días"}`;
  if (order.status === "done") {
    if (!order.receivedAt) return null;
    const received = new Date(order.receivedAt).toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });
    const diff = Math.round((day(received) - day(order.expectedDate)) / 86_400_000);
    if (diff === 0) return { text: "A tiempo", tone: "success" };
    return diff < 0 ? { text: `${plural(-diff)} antes`, tone: "success" } : { text: `${plural(diff)} tarde`, tone: "error" };
  }
  if (order.status !== "confirmed" && order.status !== "partial") return null;
  const diff = Math.round((day(order.expectedDate) - day(today)) / 86_400_000);
  if (diff === 0) return { text: "Hoy", tone: "warning" };
  return diff > 0 ? { text: `Faltan ${plural(diff)}`, tone: "normal" } : { text: `Atrasada ${plural(-diff)}`, tone: "error" };
}
