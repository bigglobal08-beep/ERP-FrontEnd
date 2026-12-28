import type { SupplierDocKind } from "./interface";

// Cuentas por pagar (en el módulo de Facturación): requiere sucursales y el catálogo de proveedores; Compras es opcional.
export const SUPPLIER_INVOICES_PERMISSION = "supplier-invoices";
export const SUPPLIER_CREDIT_NOTES_PERMISSION = "supplier-credit-notes";
export const SUPPLIER_PAYMENTS_PERMISSION = "supplier-payments";
// Solo el módulo propio: los que requiere los garantiza el contrato (el back lo valida). modules trae lo que el usuario
// puede ver, y pedir aquí los demás dejaba fuera a quien no tiene permiso de Clientes o Sucursales.
export const PAYABLES_REQUIRED_MODULES = ["invoicing"];
export const SUPPLIER_INVOICES_PATH = "/app/invoicing/supplier-invoices";
export const SUPPLIER_CREDIT_NOTES_PATH = "/app/invoicing/supplier-credit-notes";
export const SUPPLIER_PAYMENTS_PATH = "/app/invoicing/supplier-payments";
export const PAYABLES_PATH = "/app/invoicing/payables";

export const supplierDocsPath = (kind: SupplierDocKind) => (kind === "credit_note" ? SUPPLIER_CREDIT_NOTES_PATH : SUPPLIER_INVOICES_PATH);
export const supplierInvoiceHref = (id: string, kind: SupplierDocKind = "invoice") => `${supplierDocsPath(kind)}?id=${encodeURIComponent(id)}`;
/** Subir XML; desde Compras con las órdenes elegidas (?orderIds=a,b). */
export const uploadSupplierInvoiceHref = (kind: SupplierDocKind = "invoice", orderIds: string[] = []) =>
  `${supplierDocsPath(kind)}?view_type=form${orderIds.length ? `&orderIds=${orderIds.map(encodeURIComponent).join(",")}` : ""}`;
export const supplierPaymentHref = (id: string) => `${SUPPLIER_PAYMENTS_PATH}?id=${encodeURIComponent(id)}`;
export const newSupplierPaymentHref = (supplierId?: string, invoiceId?: string) =>
  `${SUPPLIER_PAYMENTS_PATH}?view_type=form${supplierId ? `&supplierId=${encodeURIComponent(supplierId)}` : ""}${invoiceId ? `&invoiceId=${encodeURIComponent(invoiceId)}` : ""}`;
export const editSupplierPaymentHref = (id: string) => `${SUPPLIER_PAYMENTS_PATH}?view_type=form&id=${encodeURIComponent(id)}`;
export const supplierXmlHref = (id: string, kind: SupplierDocKind) => `/app/invoicing/download?kind=supplier-xml&doc=${kind}&id=${encodeURIComponent(id)}`;
export const supplierRepHref = (id: string) => `/app/invoicing/download?kind=supplier-rep&id=${encodeURIComponent(id)}`;
