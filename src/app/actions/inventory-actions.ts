"use server";

import { apiRequest, pathId, runAction } from "@/lib/api";
import type { ActionResponse } from "@/lib/definitions";
import { MAX_IMPORT_FILE_BYTES, XLSX_TYPE, type IImportSummary } from "@/lib/import/interface";
import type { IStockLocation } from "@/lib/inventory/suggest";
import type {
  IInventoryCount,
  IInventoryDocument,
  IInventoryLocation,
  IInventoryProduct,
  IInventorySettings,
  IInventoryWarehouse,
  IKardexRow,
  IPendingPutaway,
  IStockRow,
  InventoryDocumentInput,
  InventorySettingsInput,
  PutawayInput,
  IStockProductRow,
  IStockReservation,
} from "@/lib/inventory/interface";

// Inventario de la empresa de la sesión (pestaña Inventario de la Configuración de Sucursales); el back valida los permisos.
// Ruta real en disco: el proxy reescribe /app hacia /tenant/app
const revalidate = { path: "/tenant/app/inventory/settings", type: "layout" } as const;

export async function fetchInventorySettings() {
  return runAction(() => apiRequest<IInventorySettings>("GET", "/tenant/inventory/settings"));
}

export async function updateInventorySettings(data: Partial<InventorySettingsInput>) {
  return runAction(() => apiRequest<IInventorySettings>("PATCH", "/tenant/inventory/settings", { body: { ...data } }), revalidate);
}

// ---- Existencias, documentos y kardex ----

const revalidateInventory = { path: "/tenant/app/inventory", type: "layout" } as const;

export async function fetchInventoryWarehouses() {
  return runAction(() => apiRequest<IInventoryWarehouse[]>("GET", "/tenant/inventory/options/warehouses"));
}

export async function fetchInventoryLocations(warehouseId: string) {
  return runAction(() => apiRequest<IInventoryLocation[]>("GET", `/tenant/inventory/options/warehouses/${pathId(warehouseId)}/locations`));
}

// Ubicaciones con existencia de esos productos en un almacén (para sugerir la ubicación destino)
export async function fetchStockLocations(warehouseId: string, productIds: string[]) {
  return runAction(() =>
    apiRequest<IStockLocation[]>("GET", `/tenant/inventory/options/warehouses/${pathId(warehouseId)}/stock-locations`, {
      query: { productIds: productIds.join(",") },
    }),
  );
}

export async function searchInventoryProducts(search: string) {
  return runAction(() => apiRequest<IInventoryProduct[]>("GET", "/tenant/inventory/options/products", { query: { search } }));
}

export async function fetchStock(args: { page?: number; limit?: number; search?: string; warehouseId?: string; productId?: string; branchId?: string }) {
  return runAction(() => apiRequest<IStockRow[]>("GET", "/tenant/inventory/stock", { query: args }));
}

export async function fetchStockByProduct(args: {
  page?: number;
  limit?: number;
  search?: string;
  warehouseId?: string;
  productId?: string;
  branchId?: string;
}) {
  return runAction(() => apiRequest<IStockProductRow[]>("GET", "/tenant/inventory/stock/by-product", { query: args }));
}

export async function fetchStockReservations(productId: string, warehouseId: string) {
  return runAction(() => apiRequest<IStockReservation[]>("GET", "/tenant/inventory/stock/reservations", { query: { productId, warehouseId } }));
}

export async function fetchKardex(args: { productId: string; warehouseId?: string; from?: string; to?: string; page?: number; limit?: number }) {
  return runAction(() => apiRequest<IKardexRow[]>("GET", "/tenant/inventory/kardex", { query: args }));
}

export async function fetchInventoryDocuments(args: {
  page?: number;
  limit?: number;
  search?: string;
  type?: string;
  status?: string;
  backorder?: boolean;
  warehouseId?: string;
  branchId?: string;
}) {
  return runAction(() => apiRequest<IInventoryDocument[]>("GET", "/tenant/inventory/documents", { query: args }));
}

export async function findInventoryDocument(id: string) {
  return runAction(() => apiRequest<IInventoryDocument>("GET", `/tenant/inventory/documents/${pathId(id)}`));
}

export async function createInventoryDocument(data: InventoryDocumentInput) {
  return runAction(() => apiRequest<IInventoryDocument>("POST", "/tenant/inventory/documents", { body: { ...data } }), revalidateInventory);
}

export async function updateInventoryDocument(id: string, data: Partial<InventoryDocumentInput>) {
  return runAction(() => apiRequest<IInventoryDocument>("PATCH", `/tenant/inventory/documents/${pathId(id)}`, { body: { ...data } }), revalidateInventory);
}

// Aplica el borrador: folio y movimientos en el kardex (todo o nada)
// Almacenistas (Surtió / Recibió) que se capturan con la acción
export type StaffInput = {
  pickerId?: string | null;
  receiverId?: string | null;
  // Traspaso sin existencia suficiente: dejar pendiente lo que falta o cerrarlo (con motivo)
  shortage?: "backorder" | "close";
  shortageReason?: string | null;
};

// Traspaso: pedido contra disponible por renglón en el origen, y la política de faltantes (dataExtra)
export async function fetchTransferAvailability(id: string) {
  return runAction(() =>
    apiRequest<{ lineId: string; productId: string; productName: string; requested: number; available: number; availableSerials?: string[] }[]>(
      "GET",
      `/tenant/inventory/documents/${pathId(id)}/availability`,
    ),
  );
}

export async function applyInventoryDocument(id: string, staff: StaffInput = {}) {
  return runAction(
    () => apiRequest<IInventoryDocument>("POST", `/tenant/inventory/documents/${pathId(id)}/apply`, { body: { ...staff } }),
    revalidateInventory,
  );
}

// Almacenistas para Surtió / Recibió de la sucursal del lado que toca (dataExtra.source: employee o user)
export async function fetchStockKeepers(branchId?: string | null) {
  return runAction(() =>
    apiRequest<{ source: "employee" | "user"; id: string; name: string; position: string | null }[]>("GET", "/tenant/inventory/options/stock-keepers", {
      query: { branchId: branchId ?? "" },
    }),
  );
}

// Puestos para el filtro de almacenistas (del catálogo de empleados o los capturados en usuarios)
export async function fetchStockKeeperPositions() {
  return runAction(() => apiRequest<{ value: string; label: string }[]>("GET", "/tenant/inventory/options/stock-keeper-positions"));
}

// Con folio y sin aplicar: queda cancelado y conserva su folio
export async function cancelInventoryDocument(id: string) {
  return runAction(() => apiRequest<IInventoryDocument>("POST", `/tenant/inventory/documents/${pathId(id)}/cancel`), revalidateInventory);
}

// Borrador → confirmado: recibe su folio y ya no se edita (carga inicial y traspaso)
export async function confirmInventoryDocument(id: string) {
  return runAction(() => apiRequest<IInventoryDocument>("POST", `/tenant/inventory/documents/${pathId(id)}/confirm`), revalidateInventory);
}

// Confirmado o por autorizar → borrador para corregirlo; conserva el folio
export async function revertInventoryDocument(id: string) {
  return runAction(() => apiRequest<IInventoryDocument>("POST", `/tenant/inventory/documents/${pathId(id)}/draft`), revalidateInventory);
}

// Borrador que nunca tuvo folio: se elimina sin dejar rastro
export async function deleteInventoryDraft(id: string) {
  return runAction(() => apiRequest<{ id: string }>("DELETE", `/tenant/inventory/documents/${pathId(id)}`), revalidateInventory);
}

// ---- Consumo interno: autorización ----

export async function requestInventoryApproval(id: string) {
  return runAction(() => apiRequest<IInventoryDocument>("POST", `/tenant/inventory/documents/${pathId(id)}/request-approval`), revalidateInventory);
}

export async function approveInventoryDocument(id: string, staff: StaffInput = {}) {
  return runAction(
    () => apiRequest<IInventoryDocument>("POST", `/tenant/inventory/documents/${pathId(id)}/approve`, { body: { ...staff } }),
    revalidateInventory,
  );
}

export async function rejectInventoryDocument(id: string, reason: string) {
  return runAction(() => apiRequest<IInventoryDocument>("POST", `/tenant/inventory/documents/${pathId(id)}/reject`, { body: { reason } }), revalidateInventory);
}

// ---- Carga inicial por Excel (se usa con .bind(null, warehouseId, date)) ----

async function importInitialLoad(warehouseId: string, date: string, formData: FormData, mode: "review" | "apply", addToStock = false): Promise<ActionResponse<IImportSummary>> {
  const file = formData.get("file");
  if (!(file instanceof File) || !file.size) return { success: false, status: 400, message: "Elige el archivo de Excel" };
  if (!file.name.toLowerCase().endsWith(".xlsx")) return { success: false, status: 415, message: "El archivo debe ser de Excel (.xlsx)" };
  if (file.size > MAX_IMPORT_FILE_BYTES) return { success: false, status: 413, message: "El archivo pesa más de 5 MB" };
  const data = await file.arrayBuffer();
  return runAction(
    () =>
      apiRequest<IImportSummary>("POST", "/tenant/inventory/initial-load/import", {
        query: { mode, warehouseId, date, addToStock: addToStock || undefined },
        file: { data, contentType: XLSX_TYPE, name: file.name },
      }),
    mode === "apply" ? revalidateInventory : undefined,
  );
}

export async function reviewInitialLoad(warehouseId: string, date: string, formData: FormData) {
  return importInitialLoad(warehouseId, date, formData, "review");
}

export async function applyInitialLoad(warehouseId: string, date: string, formData: FormData, addToStock = false) {
  return importInitialLoad(warehouseId, date, formData, "apply", addToStock);
}

// ---- Conteos ----

export async function fetchCounts(args: { page?: number; limit?: number; search?: string; status?: string; warehouseId?: string; branchId?: string }) {
  return runAction(() => apiRequest<IInventoryCount[]>("GET", "/tenant/inventory/counts", { query: args }));
}

export async function findCount(id: string) {
  return runAction(() => apiRequest<IInventoryCount>("GET", `/tenant/inventory/counts/${pathId(id)}`));
}

export async function startCount(data: {
  warehouseId: string;
  date: string;
  scope: string;
  locationIds: string[];
  productIds: string[];
  purpose: string;
  notes: string | null;
}) {
  return runAction(() => apiRequest<IInventoryCount>("POST", "/tenant/inventory/counts", { body: { ...data } }), revalidateInventory);
}

export async function saveCount(
  id: string,
  lines: {
    id?: string;
    productId: string;
    locationId: string | null;
    lotName: string | null;
    expiryDate: string | null;
    counted: number | null;
    unitCost: number | null;
  }[],
) {
  return runAction(() => apiRequest<IInventoryCount>("PATCH", `/tenant/inventory/counts/${pathId(id)}`, { body: { lines } }), revalidateInventory);
}

/** Actualizar cantidades: vuelve a leer lo que dice el sistema (lo movido mientras se contaba); lo contado no cambia. */
export async function refreshCount(id: string) {
  return runAction(() => apiRequest<IInventoryCount>("POST", `/tenant/inventory/counts/${pathId(id)}/refresh`), revalidateInventory);
}

export async function finishCount(id: string, zeroUncounted: boolean) {
  return runAction(
    () => apiRequest<IInventoryCount>("POST", `/tenant/inventory/counts/${pathId(id)}/finish`, { body: { zeroUncounted } }),
    revalidateInventory,
  );
}

export async function cancelCount(id: string) {
  return runAction(() => apiRequest<IInventoryCount>("POST", `/tenant/inventory/counts/${pathId(id)}/cancel`), revalidateInventory);
}

// Traspaso entre sucursales: se recibe completo en el destino
/** Recepción: sin received, llegó completo; si no llegó todo, difference dice qué pasa con lo que falta. */
export type ReceiveInput = StaffInput & {
  received?: { lineId: string; quantity: number; serials?: string[] }[];
  difference?: "transit" | "close";
  differenceReason?: string | null;
};

export async function receiveTransfer(id: string, input: ReceiveInput = {}) {
  return runAction(
    () => apiRequest<IInventoryDocument>("POST", `/tenant/inventory/documents/${pathId(id)}/receive`, { body: { ...input } }),
    revalidateInventory,
  );
}

// ---- Pendientes de acomodar y acomodo (de Recepción a su ubicación) ----

export async function fetchPendingPutaway(args: { branchId?: string; warehouseId?: string } = {}) {
  return runAction(() => apiRequest<IPendingPutaway[]>("GET", "/tenant/inventory/putaway", { query: args }));
}

export async function putawayStock(input: PutawayInput) {
  return runAction(() => apiRequest<IInventoryDocument>("POST", "/tenant/inventory/putaway", { body: { ...input } }), revalidateInventory);
}
