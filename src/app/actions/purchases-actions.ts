"use server";

import { apiRequest, listQuery, pathId, runAction } from "@/lib/api";
import type { DocumentEmailInput, IDocumentEmailInfo } from "@/lib/emailTemplates/interface";
import { MAX_IMPORT_FILE_BYTES, XLSX_TYPE, type IImportSummary } from "@/lib/import/interface";
import type { ActionResponse, ListArgs } from "@/lib/definitions";
import type { IInventoryDocument } from "@/lib/inventory/interface";
import type {
  IPurchaseDocumentRef,
  IPurchaseOrder,
  IStockKeeperOption,
  ReceiveInput,
  IPurchaseProductOption,
  IPurchaseSettings,
  IPurchaseSupplierOption,
  IPurchaseTaxOption,
  IPurchaseWarehouseOption,
  PurchaseOrderInput,
} from "@/lib/purchases/interface";
import { purchaseFiltersQuery, type IPurchaseFilters } from "@/lib/purchases/routes";

// Compras (módulo purchases; el back valida módulos, permisos y acciones de flujo).
// Ruta real en disco: el proxy reescribe /app hacia /tenant/app
const revalidate = { path: "/tenant/app/purchases", type: "layout" } as const;

export async function fetchPurchaseOrders(args: ListArgs = {}, filters: IPurchaseFilters = {}, order?: string) {
  return runAction(() =>
    apiRequest<IPurchaseOrder[]>("GET", "/tenant/purchases/orders", {
      // filters va DESPUÉS: listQuery trae search y active aunque vengan vacíos
      query: { ...listQuery(args), ...purchaseFiltersQuery(filters), order },
    }),
  );
}

export async function findPurchaseOrder(id: string) {
  return runAction(() => apiRequest<IPurchaseOrder>("GET", `/tenant/purchases/orders/${pathId(id)}`));
}

export async function fetchPurchaseNeighbors(id: string, filters: IPurchaseFilters = {}, order?: string) {
  return runAction(() =>
    apiRequest<{ position: number; total: number; previousId: string | null; nextId: string | null }>(
      "GET",
      `/tenant/purchases/orders/${pathId(id)}/neighbors`,
      {
        query: { ...purchaseFiltersQuery(filters), order },
      },
    ),
  );
}

export async function createPurchaseOrder(data: PurchaseOrderInput) {
  return runAction(() => apiRequest<IPurchaseOrder>("POST", "/tenant/purchases/orders", { body: { ...data } }), revalidate);
}

export async function updatePurchaseOrder(id: string, data: Partial<PurchaseOrderInput>) {
  return runAction(() => apiRequest<IPurchaseOrder>("PATCH", `/tenant/purchases/orders/${pathId(id)}`, { body: { ...data } }), revalidate);
}

/** Acciones de flujo: send, confirm, draft (regresar a borrador) y cancel (con motivo). */
export async function purchaseFlow(id: string, step: "send" | "confirm" | "draft" | "cancel", reason?: string) {
  return runAction(() => apiRequest<IPurchaseOrder>("POST", `/tenant/purchases/orders/${pathId(id)}/${step}`, { body: reason ? { reason } : {} }), revalidate);
}

/** Quién trae la mercancía, también en una orden ya confirmada: nosotros (Logística) o el proveedor. */
export async function setPurchasePickup(id: string, body: { pickup: boolean; pickupPlace: string | null }) {
  return runAction(() => apiRequest<IPurchaseOrder>("POST", `/tenant/purchases/orders/${pathId(id)}/pickup`, { body }), revalidate);
}

export async function fetchPurchaseSettings() {
  return runAction(() => apiRequest<IPurchaseSettings>("GET", "/tenant/purchases/settings"));
}

export async function updatePurchaseSettings(data: Partial<Pick<IPurchaseSettings, "overReceiptTolerance" | "allowCloseShortage">>) {
  return runAction(() => apiRequest<IPurchaseSettings>("PATCH", "/tenant/purchases/settings", { body: { ...data } }), revalidate);
}

// Opciones de los selectores: quien tiene Compras no necesita permiso de Proveedores ni de Productos
export async function fetchPurchaseSupplierOptions(search = "") {
  return runAction(() => apiRequest<IPurchaseSupplierOption[]>("GET", "/tenant/purchases/options/suppliers", { query: { search } }));
}

export async function fetchPurchaseProductOptions(search = "") {
  return runAction(() => apiRequest<IPurchaseProductOption[]>("GET", "/tenant/purchases/options/products", { query: { search } }));
}

export async function fetchPurchaseWarehouseOptions() {
  return runAction(() => apiRequest<IPurchaseWarehouseOption[]>("GET", "/tenant/purchases/options/warehouses"));
}

export async function fetchPurchaseTaxOptions() {
  return runAction(() => apiRequest<IPurchaseTaxOption[]>("GET", "/tenant/purchases/options/taxes"));
}

export async function fetchPurchaseBuyerOptions() {
  return runAction(() => apiRequest<{ id: string; name: string; email: string }[]>("GET", "/tenant/purchases/options/buyers"));
}

// ---- Recepciones, cuarentena y devoluciones ----

export async function receivePurchase(id: string, input: ReceiveInput) {
  return runAction(() => apiRequest<IPurchaseOrder>("POST", `/tenant/purchases/orders/${pathId(id)}/receive`, { body: { ...input } }), revalidate);
}

export async function closePurchaseShortage(id: string, reason: string) {
  return runAction(() => apiRequest<IPurchaseOrder>("POST", `/tenant/purchases/orders/${pathId(id)}/close`, { body: { reason } }), revalidate);
}

export async function fetchPurchaseDocuments(id: string) {
  return runAction(() => apiRequest<IPurchaseDocumentRef[]>("GET", `/tenant/purchases/orders/${pathId(id)}/documents`));
}

export async function fetchPurchaseReceipts(args: ListArgs & { type: "purchase_receipt" | "purchase_return"; inspection?: "pending"; branchId?: string }) {
  const { type, inspection, branchId, ...list } = args;
  return runAction(() => apiRequest<IInventoryDocument[]>("GET", "/tenant/purchases/receipts", { query: { ...listQuery(list), type, inspection, branchId } }));
}

export async function findPurchaseReceipt(id: string) {
  return runAction(() => apiRequest<IInventoryDocument>("GET", `/tenant/purchases/receipts/${pathId(id)}`));
}

export async function releaseInspection(id: string, body: { lineId: string; quantity: number; serials?: string[]; pickerId?: string }) {
  return runAction(() => apiRequest<IInventoryDocument>("POST", `/tenant/purchases/receipts/${pathId(id)}/release`, { body: { ...body } }), revalidate);
}

export async function rejectInspection(id: string, body: { lineId: string; quantity: number; serials?: string[]; reason: string; pickerId?: string }) {
  return runAction(() => apiRequest<IInventoryDocument>("POST", `/tenant/purchases/receipts/${pathId(id)}/reject`, { body: { ...body } }), revalidate);
}

export async function returnToSupplier(
  id: string,
  body: { reason: string; pickerId?: string; lines: { lineId: string; quantity: number; serials?: string[]; locationId?: string }[] },
) {
  return runAction(() => apiRequest<IInventoryDocument>("POST", `/tenant/purchases/receipts/${pathId(id)}/return`, { body: { ...body } }), revalidate);
}

export async function fetchPurchaseStockKeepers(branchId?: string) {
  return runAction(() => apiRequest<IStockKeeperOption[]>("GET", "/tenant/purchases/options/stock-keepers", { query: { branchId } }));
}

export async function fetchPurchaseLocations(warehouseId: string) {
  return runAction(() =>
    apiRequest<{ id: string; fullCode: string; name: string; function: string }[]>(
      "GET",
      `/tenant/purchases/options/warehouses/${pathId(warehouseId)}/locations`,
    ),
  );
}

// Importación de cotizaciones por plantilla: review solo revisa; apply crea todas o ninguna (cada una con su folio)
async function importPurchases(formData: FormData, mode: "review" | "apply"): Promise<ActionResponse<IImportSummary>> {
  const file = formData.get("file");
  if (!(file instanceof File) || !file.size) return { success: false, status: 400, message: "Elige el archivo de Excel" };
  if (!file.name.toLowerCase().endsWith(".xlsx")) return { success: false, status: 415, message: "El archivo debe ser de Excel (.xlsx)" };
  if (file.size > MAX_IMPORT_FILE_BYTES) return { success: false, status: 413, message: "El archivo pesa más de 5 MB" };
  const data = await file.arrayBuffer();
  return runAction(
    () => apiRequest<IImportSummary>("POST", "/tenant/purchases/import", { query: { mode }, file: { data, contentType: XLSX_TYPE, name: file.name } }),
    mode === "apply" ? revalidate : undefined,
  );
}

export async function reviewPurchasesImport(formData: FormData) {
  return importPurchases(formData, "review");
}

export async function applyPurchasesImport(formData: FormData) {
  return importPurchases(formData, "apply");
}

/** Correo comercial: destinatarios del contacto principal y correo general. */
export async function fetchPurchaseEmailRecipients(id: string) {
  return runAction(() => apiRequest<IDocumentEmailInfo>("GET", `/tenant/purchases/orders/${pathId(id)}/email`));
}

export async function sendPurchaseEmail(id: string, body: DocumentEmailInput) {
  return runAction(() => apiRequest<unknown>("POST", `/tenant/purchases/orders/${pathId(id)}/email`, { body: { ...body } }), revalidate);
}
