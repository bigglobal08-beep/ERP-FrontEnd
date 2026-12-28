import { allValues, type RawSearchParams } from "@/lib/listParams";
import type { InvoicePaymentStatus, InvoiceStatus } from "./interface";

export const INVOICE_MODULE = "invoicing";
export const INVOICES_PERMISSION = "customer-invoices";
export const CREDIT_NOTES_PERMISSION = "customer-credit-notes";
export const INVOICING_SETTINGS_PERMISSION = "invoicing-settings";
// Facturación requiere Ventas (y lo que Ventas requiere)
// Solo el módulo propio: los que requiere los garantiza el contrato (el back lo valida). modules trae lo que el usuario
// puede ver, y pedir aquí los demás dejaba fuera a quien no tiene permiso de Clientes o Sucursales.
export const INVOICES_REQUIRED_MODULES = [INVOICE_MODULE];
export const INVOICES_PATH = "/app/invoicing/customer-invoices";
export const CREDIT_NOTES_PATH = "/app/invoicing/customer-credit-notes";
export const INVOICING_SETTINGS_PATH = "/app/invoicing/settings";
export const PAYMENTS_PATH = "/app/invoicing/customer-payments";
export const ADVANCES_PATH = "/app/invoicing/customer-advances";
export const ADVANCES_PERMISSION = "customer-advances";
export const STATEMENTS_PATH = "/app/invoicing/statements";
export const statementHref = (clientId: string) => `${STATEMENTS_PATH}?clientId=${encodeURIComponent(clientId)}`;
export const newAdvanceHref = (clientId?: string, amount?: number) =>
  `${ADVANCES_PATH}?view_type=form${clientId ? `&clientId=${encodeURIComponent(clientId)}` : ""}${amount ? `&amount=${amount}` : ""}`;
export const RECEIVABLES_PATH = "/app/invoicing/receivables";
export const PAYMENTS_PERMISSION = "customer-payments";
export const paymentHref = (id: string) => `${PAYMENTS_PATH}?id=${encodeURIComponent(id)}`;
export const newPaymentHref = (clientId?: string, invoiceId?: string) =>
  `${PAYMENTS_PATH}?view_type=form${clientId ? `&clientId=${encodeURIComponent(clientId)}` : ""}${invoiceId ? `&invoiceId=${encodeURIComponent(invoiceId)}` : ""}`;
export const INVOICES_DOWNLOAD_PATH = "/app/invoicing/download";
// La ficha se abre en la pantalla de su tipo (factura o nota de crédito)
export const invoiceHref = (id: string, kind: "invoice" | "credit_note" | "advance" = "invoice") =>
  `${kind === "credit_note" ? CREDIT_NOTES_PATH : kind === "advance" ? ADVANCES_PATH : INVOICES_PATH}?id=${encodeURIComponent(id)}`;
export const newInvoiceHref = `${INVOICES_PATH}?view_type=form`;
export const newGlobalInvoiceHref = `${INVOICES_PATH}?view_type=global`;

export interface IInvoiceFilters {
  search?: string;
  status?: InvoiceStatus;
  kind?: "invoice" | "credit_note" | "advance";
  /** Solo globales (true) o solo nominativas (false). */
  global?: boolean;
  clientId?: string;
  paymentStatus?: InvoicePaymentStatus;
  overdue?: boolean;
  branchId?: string;
  dateFrom?: string;
  sort?: string;
}

/** Desde qué día (México) filtra el periodo: este mes, mes pasado o este año. */
function periodStart(period: string | undefined): string | undefined {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });
  if (period === "month") return `${today.slice(0, 8)}01`;
  if (period === "year") return `${today.slice(0, 5)}01-01`;
  return undefined;
}

export function parseInvoiceFilters(params: RawSearchParams | URLSearchParams, currentBranchId: string | null): IInvoiceFilters {
  const one = (key: string) => allValues(params, key)[0];
  const status = one("status");
  const payment = one("payment");
  const branchParam = one("branchId");
  const kind = one("kind");
  const type = one("type");
  return {
    global: type === "global" ? true : type === "nominal" ? false : undefined,
    search: one("search")?.slice(0, 100),
    status: status === "draft" || status === "confirmed" || status === "stamped" || status === "cancelling" || status === "cancelled" ? status : undefined,
    kind: kind === "invoice" || kind === "credit_note" ? kind : undefined,
    clientId: /^[a-f\d]{24}$/i.test(one("clientId") ?? "") ? one("clientId") : undefined,
    paymentStatus: payment === "pending" || payment === "partial" || payment === "paid" ? payment : undefined,
    overdue: payment === "overdue" || undefined,
    branchId: branchParam === "all" ? undefined : branchParam || currentBranchId || undefined,
    dateFrom: periodStart(one("period")),
    sort: one("order") || undefined,
  };
}
