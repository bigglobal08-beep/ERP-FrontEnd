"use server";

import { apiRequest, pathId, runAction } from "@/lib/api";
import type { DocumentEmailInput, IDocumentEmailInfo } from "@/lib/emailTemplates/interface";
import type {
  AdvanceInput,
  CreditNoteInput,
  IAvailableAdvance,
  IClientStatement,
  EmailTarget,
  GlobalInvoiceInput,
  GlobalPeriodicity,
  IGlobalCandidate,
  ICreditable,
  IInvoice,
  IInvoiceableOrder,
  IInvoiceClientOption,
  IInvoicingSettings,
  InvoiceInput,
  InvoiceKind,
  IPayableInvoice,
  IPayment,
  IReceivables,
  PaymentInput,
} from "@/lib/invoices/interface";
import type { IInvoiceFilters } from "@/lib/invoices/routes";

const revalidate = { path: "/tenant/app", type: "layout" } as const;
const INVOICES_API = "/tenant/invoicing/customer-invoices";
const CREDIT_NOTES_API = "/tenant/invoicing/customer-credit-notes";
const PAYMENTS_API = "/tenant/invoicing/customer-payments";
const ADVANCES_API = "/tenant/invoicing/customer-advances";
/** API de la pantalla según el tipo: facturas o notas de crédito de cliente. */
const docsApi = (kind: InvoiceKind) => (kind === "credit_note" ? CREDIT_NOTES_API : kind === "advance" ? ADVANCES_API : INVOICES_API);

export async function fetchInvoices(kind: InvoiceKind, args: IInvoiceFilters & { page?: number; limit?: number; orderId?: string; relatedId?: string }) {
  return runAction(() => apiRequest<IInvoice[]>("GET", docsApi(kind), { query: { ...args, kind: undefined } }));
}

export async function findInvoice(kind: InvoiceKind, id: string) {
  return runAction(() => apiRequest<IInvoice>("GET", `${docsApi(kind)}/${pathId(id)}`));
}

export async function fetchInvoiceClients() {
  return runAction(() => apiRequest<IInvoiceClientOption[]>("GET", `${INVOICES_API}/clients`));
}

/**
 * Pedidos del cliente con lo entregado por facturar (exceptId = la factura que se edita). counterFolio agrega una venta
 * de mostrador (No requiere factura / Público en general) cuyo comprador pide su factura.
 */
export async function fetchInvoiceable(clientId: string, exceptId?: string, counterFolio?: string) {
  return runAction(() => apiRequest<IInvoiceableOrder[]>("GET", `${INVOICES_API}/invoiceable`, { query: { clientId, exceptId, counterFolio } }));
}

/** Si la factura global está activa y su periodicidad (para la pantalla de facturas). */
export async function fetchGlobalSettings() {
  return runAction(() => apiRequest<{ enabled: boolean; periodicity: GlobalPeriodicity }>("GET", `${INVOICES_API}/global/settings`));
}

/** Ventas de mostrador de la sucursal en el periodo, disponibles para la factura global. */
export async function fetchGlobalCandidates(args: { branchId: string; from: string; to: string }) {
  return runAction(() => apiRequest<IGlobalCandidate[]>("GET", `${INVOICES_API}/global/candidates`, { query: { ...args } }));
}

/** Factura global a público en general en borrador. */
export async function createGlobalInvoice(body: GlobalInvoiceInput) {
  return runAction(() => apiRequest<IInvoice>("POST", `${INVOICES_API}/global`, { body: { ...body } }), revalidate);
}

export async function saveInvoice(id: string | null, body: InvoiceInput) {
  return runAction(
    () =>
      id
        ? apiRequest<IInvoice>("PATCH", `${INVOICES_API}/${pathId(id)}`, { body: { ...body } })
        : apiRequest<IInvoice>("POST", INVOICES_API, { body: { ...body } }),
    revalidate,
  );
}

/** Lo acreditable de una factura timbrada (renglones, saldo y devoluciones sin nota). */
export async function fetchCreditable(id: string) {
  return runAction(() => apiRequest<ICreditable>("GET", `${INVOICES_API}/${pathId(id)}/creditable`));
}

/** Nota de crédito en borrador de una factura (devolución o bonificación). */
export async function createCreditNote(id: string, body: CreditNoteInput) {
  return runAction(() => apiRequest<IInvoice>("POST", `${INVOICES_API}/${pathId(id)}/credit-notes`, { body: { ...body } }), revalidate);
}

/** Sustituta (04) de una factura timbrada: borrador con sus partidas; al timbrarla se cancela la original. */
export async function substituteInvoice(id: string, excludedOrderIds?: string[]) {
  return runAction(() => apiRequest<IInvoice>("POST", `${INVOICES_API}/${pathId(id)}/substitute`, { body: { excludedOrderIds } }), revalidate);
}

/** Consulta en el SAT una factura o nota en cancelación. */
export async function refreshCancellation(kind: InvoiceKind, id: string) {
  return runAction(() => apiRequest<IInvoice>("POST", `${docsApi(kind)}/${pathId(id)}/cancellation-status`), revalidate);
}

export async function deleteInvoice(kind: InvoiceKind, id: string) {
  return runAction(() => apiRequest<null>("DELETE", `${docsApi(kind)}/${pathId(id)}`), revalidate);
}

/** Confirma el borrador: toma folio sin timbrar (ya no se edita). */
export async function confirmInvoice(kind: InvoiceKind, id: string) {
  return runAction(() => apiRequest<IInvoice>("POST", `${docsApi(kind)}/${pathId(id)}/confirm`), revalidate);
}

export async function stampInvoice(kind: InvoiceKind, id: string) {
  return runAction(() => apiRequest<IInvoice>("POST", `${docsApi(kind)}/${pathId(id)}/stamp`), revalidate);
}

export async function cancelInvoice(kind: InvoiceKind, id: string, body: { motive: string; substitution?: string | null; reason: string }) {
  return runAction(() => apiRequest<IInvoice>("POST", `${docsApi(kind)}/${pathId(id)}/cancel`, { body: { ...body } }), revalidate);
}

// ---- Pagos de cliente y cuentas por cobrar ----

export async function fetchPayments(args: {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  repStatus?: string;
  clientId?: string;
  invoiceId?: string;
  branchId?: string;
  dateFrom?: string;
  sort?: string;
}) {
  return runAction(() => apiRequest<IPayment[]>("GET", PAYMENTS_API, { query: { ...args } }));
}

export async function findPayment(id: string) {
  return runAction(() => apiRequest<IPayment>("GET", `${PAYMENTS_API}/${pathId(id)}`));
}

/** Facturas timbradas del cliente con saldo. */
export async function fetchPayable(clientId: string) {
  return runAction(() => apiRequest<IPayableInvoice[]>("GET", `${PAYMENTS_API}/payable`, { query: { clientId } }));
}

export async function createPayment(body: PaymentInput) {
  return runAction(() => apiRequest<IPayment>("POST", PAYMENTS_API, { body: { ...body } }), revalidate);
}

export async function stampPaymentRep(id: string) {
  return runAction(() => apiRequest<IPayment>("POST", `${PAYMENTS_API}/${pathId(id)}/stamp-rep`), revalidate);
}

export async function cancelPayment(id: string, body: { motive: string; substitution?: string | null; reason: string }) {
  return runAction(() => apiRequest<IPayment>("POST", `${PAYMENTS_API}/${pathId(id)}/cancel`, { body: { ...body } }), revalidate);
}

export async function fetchReceivables(args: { branchId?: string; search?: string; overdue?: boolean }) {
  return runAction(() => apiRequest<IReceivables>("GET", "/tenant/invoicing/receivables", { query: { ...args } }));
}

// ---- Correo ----

const emailPath = (target: EmailTarget) =>
  target.kind === "payment" ? `${PAYMENTS_API}/${pathId(target.id)}/email` : `${docsApi(target.kind)}/${pathId(target.id)}/email`;

/** Correos sugeridos (los del cliente) y si la empresa ya configuró el SMTP. */
export async function fetchEmailRecipients(target: EmailTarget) {
  return runAction(() => apiRequest<IDocumentEmailInfo>("GET", emailPath(target)));
}

/** Manda el PDF y el XML timbrados. */
export async function sendDocumentEmail(target: EmailTarget, body: DocumentEmailInput) {
  return runAction(() => apiRequest<unknown>("POST", emailPath(target), { body: { ...body } }), revalidate);
}

/**
 * Factura de todo lo entregado sin facturar del pedido; stamp = timbrarla de una vez (y mandarla si está activo).
 * paymentForm: la que se elige al facturar si el pedido de contado no la trae.
 */
export async function invoiceFromOrder(orderId: string, stamp: boolean, paymentForm: string | null = null) {
  return runAction(() => apiRequest<IInvoice>("POST", `${INVOICES_API}/from-order/${pathId(orderId)}`, { body: { stamp, ...(paymentForm && { paymentForm }) } }), revalidate);
}

// ---- Configuración de Facturación ----

export async function fetchInvoicingSettings() {
  return runAction(() => apiRequest<IInvoicingSettings>("GET", "/tenant/invoicing/settings"));
}

export async function saveInvoicingSettings(body: {
  branchSeries?: { branchId: string; invoice: string | null; creditNote: string | null; payment: string | null }[];
  globalInvoice?: { enabled: boolean; periodicity: GlobalPeriodicity };
  supplierTolerance?: number;
  supplierPaymentAuthorization?: boolean;
  supplierRequireXml?: boolean;
}) {
  return runAction(() => apiRequest<IInvoicingSettings>("PATCH", "/tenant/invoicing/settings", { body: { ...body } }), revalidate);
}

// ---- Anticipos ----

/** Anticipo en borrador (lo recibido del cliente antes de facturar). */
export async function createAdvance(body: AdvanceInput) {
  return runAction(() => apiRequest<IInvoice>("POST", ADVANCES_API, { body: { ...body } }), revalidate);
}

/** Anticipos timbrados del cliente con saldo por aplicar (exceptId = la factura que se edita). */
export async function fetchAvailableAdvances(clientId: string, currency?: "MXN" | "USD", exceptId?: string) {
  return runAction(() => apiRequest<IAvailableAdvance[]>("GET", `${ADVANCES_API}/available`, { query: { clientId, currency, exceptId } }));
}

// ---- Estado de cuenta ----

export async function fetchStatement(clientId: string, from?: string, to?: string) {
  return runAction(() => apiRequest<IClientStatement>("GET", `/tenant/invoicing/statements/${pathId(clientId)}`, { query: { from, to } }));
}

/** Destinatarios sugeridos y plantillas del estado de cuenta. */
export async function fetchStatementEmail(clientId: string, period: { from: string; to: string }) {
  return runAction(() => apiRequest<IDocumentEmailInfo>("GET", `/tenant/invoicing/statements/${pathId(clientId)}/email`, { query: { ...period } }));
}

export async function sendStatement(clientId: string, period: { from: string; to: string }, body: DocumentEmailInput) {
  return runAction(() =>
    apiRequest<{ to: string[] }>("POST", `/tenant/invoicing/statements/${pathId(clientId)}/email`, { query: { ...period }, body: { ...body } }),
  );
}
