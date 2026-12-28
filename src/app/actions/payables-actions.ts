"use server";

import { apiRequest, pathId, runAction } from "@/lib/api";
import type {
  IBillableOrder,
  IPayables,
  IPayableSupplierInvoice,
  ISupplierInvoice,
  ISupplierPayment,
  SupplierDocKind,
  SupplierInvoiceStatus,
  SupplierInvoiceUpload,
  SupplierPaymentInput,
  SupplierPaymentStatus,
} from "@/lib/payables/interface";

const revalidate = { path: "/tenant/app", type: "layout" } as const;
const docsApi = (kind: SupplierDocKind) => (kind === "credit_note" ? "/tenant/invoicing/supplier-credit-notes" : "/tenant/invoicing/supplier-invoices");
const PAYMENTS_API = "/tenant/invoicing/supplier-payments";

// ---- Facturas y notas de crédito de proveedor ----

export async function fetchSupplierInvoices(
  kind: SupplierDocKind,
  args: {
    page?: number;
    limit?: number;
    search?: string;
    status?: SupplierInvoiceStatus;
    supplierId?: string;
    paymentStatus?: string;
    overdue?: boolean;
    branchId?: string;
    dateFrom?: string;
    purchaseOrderId?: string;
    relatedId?: string;
    expense?: boolean;
  },
) {
  return runAction(() => apiRequest<ISupplierInvoice[]>("GET", docsApi(kind), { query: { ...args } }));
}

export async function findSupplierInvoice(kind: SupplierDocKind, id: string) {
  return runAction(() => apiRequest<ISupplierInvoice>("GET", `${docsApi(kind)}/${pathId(id)}`));
}

export async function uploadSupplierInvoice(kind: SupplierDocKind, body: SupplierInvoiceUpload) {
  return runAction(() => apiRequest<ISupplierInvoice>("POST", docsApi(kind), { body: { ...body } }), revalidate);
}

/** Factura del proveedor capturada desde órdenes de compra, sin XML (queda en borrador). */
export async function createSupplierInvoiceFromOrders(body: {
  purchaseOrderIds: string[];
  date?: string | null;
  supplierFolio?: string | null;
  notes?: string | null;
}) {
  return runAction(() => apiRequest<ISupplierInvoice>("POST", "/tenant/invoicing/supplier-invoices/from-orders", { body: { ...body } }), revalidate);
}

/** Adjunta el XML del proveedor a una factura capturada sin él. */
export async function attachSupplierInvoiceXml(kind: SupplierDocKind, id: string, xml: string, fileName?: string | null) {
  return runAction(() => apiRequest<ISupplierInvoice>("POST", `${docsApi(kind)}/${pathId(id)}/xml`, { body: { xml, fileName: fileName ?? null } }), revalidate);
}

export async function updateSupplierInvoice(
  kind: SupplierDocKind,
  id: string,
  body: {
    purchaseOrderIds?: string[];
    allocations?: { orderId: string; lineId: string; quantity: number }[];
    expenseCategory?: string | null;
    notes?: string | null;
  },
) {
  return runAction(() => apiRequest<ISupplierInvoice>("PATCH", `${docsApi(kind)}/${pathId(id)}`, { body: { ...body } }), revalidate);
}

export async function deleteSupplierInvoice(kind: SupplierDocKind, id: string) {
  return runAction(() => apiRequest<null>("DELETE", `${docsApi(kind)}/${pathId(id)}`), revalidate);
}

export async function registerSupplierInvoice(kind: SupplierDocKind, id: string, allowDifference = false) {
  return runAction(() => apiRequest<ISupplierInvoice>("POST", `${docsApi(kind)}/${pathId(id)}/register`, { body: { allowDifference } }), revalidate);
}

export async function cancelSupplierInvoice(kind: SupplierDocKind, id: string, reason: string) {
  return runAction(() => apiRequest<ISupplierInvoice>("POST", `${docsApi(kind)}/${pathId(id)}/cancel`, { body: { reason } }), revalidate);
}

export async function refreshSupplierSat(kind: SupplierDocKind, id: string) {
  return runAction(() => apiRequest<ISupplierInvoice>("POST", `${docsApi(kind)}/${pathId(id)}/sat-status`), revalidate);
}

export async function fetchBillableOrders(supplierId: string) {
  return runAction(() => apiRequest<IBillableOrder[]>("GET", "/tenant/invoicing/supplier-invoices/billable", { query: { supplierId } }));
}

export async function fetchExpenseCategories() {
  return runAction(() => apiRequest<string[]>("GET", "/tenant/invoicing/supplier-invoices/expense-categories"));
}

// ---- Pagos a proveedores ----

export async function fetchSupplierPayments(args: {
  page?: number;
  limit?: number;
  search?: string;
  status?: SupplierPaymentStatus;
  supplierId?: string;
  invoiceId?: string;
  branchId?: string;
  dateFrom?: string;
  dateTo?: string;
  repMissing?: boolean;
}) {
  return runAction(() => apiRequest<ISupplierPayment[]>("GET", PAYMENTS_API, { query: { ...args } }));
}

export async function findSupplierPayment(id: string) {
  return runAction(() => apiRequest<ISupplierPayment>("GET", `${PAYMENTS_API}/${pathId(id)}`));
}

export async function fetchPayableSupplierInvoices(supplierId: string, payDay?: string, exceptId?: string, paymentForm?: string) {
  return runAction(() => apiRequest<IPayableSupplierInvoice[]>("GET", `${PAYMENTS_API}/payable`, { query: { supplierId, payDay, exceptId, paymentForm } }));
}

export async function saveSupplierPayment(id: string | null, body: SupplierPaymentInput) {
  return runAction(
    () =>
      id
        ? apiRequest<ISupplierPayment>("PUT", `${PAYMENTS_API}/${pathId(id)}`, { body: { ...body } })
        : apiRequest<ISupplierPayment>("POST", PAYMENTS_API, { body: { ...body } }),
    revalidate,
  );
}

export async function authorizeSupplierPayment(id: string, note?: string | null) {
  return runAction(() => apiRequest<ISupplierPayment>("POST", `${PAYMENTS_API}/${pathId(id)}/authorize`, { body: { note: note ?? null } }), revalidate);
}

export async function unauthorizeSupplierPayment(id: string, reason: string) {
  return runAction(() => apiRequest<ISupplierPayment>("POST", `${PAYMENTS_API}/${pathId(id)}/unauthorize`, { body: { reason } }), revalidate);
}

export async function paySupplierPayment(
  id: string,
  body: { paidDate: string; reference?: string | null; account?: string | null; exchangeRate?: number | null },
) {
  return runAction(() => apiRequest<ISupplierPayment>("POST", `${PAYMENTS_API}/${pathId(id)}/pay`, { body: { ...body } }), revalidate);
}

export async function cancelSupplierPayment(id: string, reason: string) {
  return runAction(() => apiRequest<ISupplierPayment>("POST", `${PAYMENTS_API}/${pathId(id)}/cancel`, { body: { reason } }), revalidate);
}

export async function attachSupplierRep(id: string, xml: string) {
  return runAction(() => apiRequest<ISupplierPayment>("POST", `${PAYMENTS_API}/${pathId(id)}/rep`, { body: { xml } }), revalidate);
}

export async function fetchPayables(args: { search?: string; overdue?: boolean; supplierId?: string; branchId?: string }) {
  return runAction(() => apiRequest<IPayables>("GET", "/tenant/invoicing/payables", { query: { ...args } }));
}
