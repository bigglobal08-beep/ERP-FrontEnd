"use server";

import { apiRequest, listQuery, pathId, runAction } from "@/lib/api";
import type { DocumentEmailInput, IDocumentEmailInfo } from "@/lib/emailTemplates/interface";
import type { ActionResponse, ListArgs } from "@/lib/definitions";
import { MAX_IMPORT_FILE_BYTES, XLSX_TYPE, type IImportSummary } from "@/lib/import/interface";
import type {
  IReturnReason,
  IPickingState,
  ISaleAuditEvent,
  PickLineInput,
  IPickSources,
  IShipment,
  IStockKeeperOption,
  IToPickOrder,
  PickInput,
  ShipmentStatus,
  ISaleClientOption,
  ISaleOrder,
  ISaleProductOption,
  ISaleSettings,
  ISaleTaxOption,
  ISaleWarehouseOption,
  IShippingMethod,
  SaleOrderInput,
} from "@/lib/sales/interface";
import type { IInventoryDocument } from "@/lib/inventory/interface";
import { saleFiltersQuery, type ISaleFilters } from "@/lib/sales/routes";

// Ventas (módulo sale-sale; el back valida módulos, permisos y acciones de flujo).
// Ruta real en disco: el proxy reescribe /app hacia /tenant/app
const revalidate = { path: "/tenant/app/sales", type: "layout" } as const;

export async function fetchSaleOrders(args: ListArgs = {}, filters: ISaleFilters = {}, order?: string) {
  return runAction(() =>
    apiRequest<ISaleOrder[]>("GET", "/tenant/sales/orders", {
      // filters va DESPUÉS: listQuery trae search y active aunque vengan vacíos
      query: { ...listQuery(args), ...saleFiltersQuery(filters), order },
    }),
  );
}

export async function findSaleOrder(id: string) {
  return runAction(() => apiRequest<ISaleOrder>("GET", `/tenant/sales/orders/${pathId(id)}`));
}

export async function fetchSaleNeighbors(id: string, filters: ISaleFilters = {}, order?: string) {
  return runAction(() =>
    apiRequest<{ position: number; total: number; previousId: string | null; nextId: string | null }>("GET", `/tenant/sales/orders/${pathId(id)}/neighbors`, {
      query: { ...saleFiltersQuery(filters), order },
    }),
  );
}

export async function createSaleOrder(data: SaleOrderInput) {
  return runAction(() => apiRequest<ISaleOrder>("POST", "/tenant/sales/orders", { body: { ...data } }), revalidate);
}

export async function updateSaleOrder(id: string, data: Partial<SaleOrderInput>) {
  return runAction(() => apiRequest<ISaleOrder>("PATCH", `/tenant/sales/orders/${pathId(id)}`, { body: { ...data } }), revalidate);
}

/** Flujo: send, draft (regresar a borrador), cancel (con motivo), refresh (precios de hoy) y reserve (apartar lo que falta). */
export async function saleFlow(id: string, step: "send" | "draft" | "cancel" | "refresh" | "reserve", reason?: string) {
  return runAction(() => apiRequest<ISaleOrder>("POST", `/tenant/sales/orders/${pathId(id)}/${step}`, { body: reason ? { reason } : {} }), revalidate);
}

/** Confirmar; releaseCredit libera el crédito si rebasa el límite (409 con dataExtra.credit si no se libera). */
export async function confirmSaleOrder(id: string, releaseCredit = false) {
  return runAction(() => apiRequest<ISaleOrder>("POST", `/tenant/sales/orders/${pathId(id)}/confirm`, { body: { releaseCredit } }), revalidate);
}

/** Marca servicios del pedido como realizados (todos los pendientes, o los indicados): quedan listos para facturar. */
export async function completeSaleServices(id: string, lineIds?: string[]) {
  return runAction(() => apiRequest<ISaleOrder>("POST", `/tenant/sales/orders/${pathId(id)}/services-done`, { body: { lineIds } }), revalidate);
}

export async function fetchSaleSettings() {
  return runAction(() => apiRequest<ISaleSettings>("GET", "/tenant/sales/settings"));
}

export async function updateSaleSettings(data: {
  quotationValidityDays?: number;
  maxDiscount?: number;
  defaultPriceList?: string | null;
  requireClientPriceList?: boolean;
  shippingMethods?: (Omit<IShippingMethod, "id"> & { id?: string })[];
  servicesEnabled?: boolean;
  serviceInvoicing?: "on_confirm" | "on_done";
  clientWithholdingsOn?: "services" | "all";
  returnReasons?: (Omit<IReturnReason, "id"> & { id?: string })[];
  deliveryPhotoRequired?: boolean;
  deliverySignatureRequired?: boolean;
  notifyClientOnRoute?: boolean;
}) {
  return runAction(() => apiRequest<ISaleSettings>("PATCH", "/tenant/sales/settings", { body: { ...data } }), revalidate);
}

// Opciones de los selectores: quien tiene Ventas no necesita permiso de Clientes ni de Productos
export async function fetchSaleClientOptions(search = "") {
  return runAction(() => apiRequest<ISaleClientOption[]>("GET", "/tenant/sales/options/clients", { query: { search } }));
}

export async function fetchSaleProductOptions(search = "", warehouseId?: string) {
  return runAction(() => apiRequest<ISaleProductOption[]>("GET", "/tenant/sales/options/products", { query: { search, warehouseId } }));
}

export async function fetchSaleWarehouseOptions() {
  return runAction(() => apiRequest<ISaleWarehouseOption[]>("GET", "/tenant/sales/options/warehouses"));
}

export async function fetchSaleTaxOptions() {
  return runAction(() => apiRequest<ISaleTaxOption[]>("GET", "/tenant/sales/options/taxes"));
}

export async function fetchSalespeopleOptions() {
  return runAction(() => apiRequest<{ id: string; name: string; email: string }[]>("GET", "/tenant/sales/options/salespeople"));
}

export async function fetchSalePriceLists(search = "") {
  return runAction(() => apiRequest<string[]>("GET", "/tenant/sales/options/price-lists", { query: { search } }));
}

// Importación de cotizaciones por plantilla: review solo revisa; apply crea todas o ninguna (cada una con su folio)
async function importSales(formData: FormData, mode: "review" | "apply"): Promise<ActionResponse<IImportSummary>> {
  const file = formData.get("file");
  if (!(file instanceof File) || !file.size) return { success: false, status: 400, message: "Elige el archivo de Excel" };
  if (!file.name.toLowerCase().endsWith(".xlsx")) return { success: false, status: 415, message: "El archivo debe ser de Excel (.xlsx)" };
  if (file.size > MAX_IMPORT_FILE_BYTES) return { success: false, status: 413, message: "El archivo pesa más de 5 MB" };
  const data = await file.arrayBuffer();
  return runAction(
    () => apiRequest<IImportSummary>("POST", "/tenant/sales/import", { query: { mode }, file: { data, contentType: XLSX_TYPE, name: file.name } }),
    mode === "apply" ? revalidate : undefined,
  );
}

export async function reviewSalesImport(formData: FormData) {
  return importSales(formData, "review");
}

export async function applySalesImport(formData: FormData) {
  return importSales(formData, "apply");
}

// ---- Surtido y envíos ----

export async function fetchToPick(
  filters: { branchId?: string; search?: string; shippingMethodId?: string; state?: "unassigned" | "picking"; overdue?: boolean } = {},
) {
  return runAction(() => apiRequest<IToPickOrder[]>("GET", "/tenant/sales/to-pick", { query: { ...filters } }));
}

export async function fetchPickSources(orderId: string) {
  return runAction(() => apiRequest<IPickSources>("GET", `/tenant/sales/orders/${pathId(orderId)}/pick-sources`));
}

export async function pickSaleOrder(orderId: string, input: PickInput) {
  return runAction(() => apiRequest<IShipment>("POST", `/tenant/sales/orders/${pathId(orderId)}/pick`, { body: { ...input } }), revalidate);
}

export async function fetchShipments(
  args: {
    page?: number;
    limit?: number;
    status?: ShipmentStatus;
    active?: boolean;
    rejected?: boolean;
    // Con al menos una entrega fallida
    failed?: boolean;
    branchId?: string;
    search?: string;
    shippingMethodId?: string;
    keeperId?: string;
    dateFrom?: string;
    dateTo?: string;
    sort?: string;
  } = {},
) {
  return runAction(() => apiRequest<IShipment[]>("GET", "/tenant/sales/shipments", { query: { ...args } }));
}

export async function findShipment(id: string) {
  return runAction(() => apiRequest<IShipment>("GET", `/tenant/sales/shipments/${pathId(id)}`));
}

export async function fetchOrderShipments(orderId: string) {
  return runAction(() => apiRequest<IShipment[]>("GET", `/tenant/sales/orders/${pathId(orderId)}/shipments`));
}

/** Etapas del envío: check (checkerId), reject (checkerId, reason), ready (keeperId), ship (shipperId...), deliver (delivererId, receivedByName). */
export async function shipmentStep(id: string, step: "check" | "reject" | "ready" | "ship" | "deliver" | "fail", body: Record<string, string | null>) {
  return runAction(() => apiRequest<IShipment>("POST", `/tenant/sales/shipments/${pathId(id)}/${step}`, { body: { ...body } }), revalidate);
}

/** Números de las pestañas Por surtir y En proceso, de la sucursal actual y mis almacenes. */
export async function fetchShipmentCounts(branchId?: string) {
  return runAction(() => apiRequest<{ toPick: number; active: number }>("GET", "/tenant/sales/shipments/counts", { query: { branchId } }));
}

/** Motivos de devolución activos (Configuración de Ventas). */
export async function fetchReturnReasons() {
  return runAction(() => apiRequest<Pick<IReturnReason, "id" | "name">[]>("GET", "/tenant/sales/options/return-reasons"));
}

/** Devolución de cliente de un envío entregado: entra a Cuarentena (DVC). */
export async function returnShipment(
  id: string,
  body: { notes?: string | null; lines: { shipmentLineId: string; reasonId: string; quantity: number; serials?: string[] }[] },
) {
  return runAction(() => apiRequest<IShipment>("POST", `/tenant/sales/shipments/${pathId(id)}/return`, { body: { ...body } }), revalidate);
}

/** Pide a Logística recoger con el cliente lo que va a devolver de un envío entregado. */
export async function requestReturnPickup(
  id: string,
  body: { lines: { shipmentLineId: string; quantity: number }[]; reason: string; dueDate: string | null },
) {
  return runAction(
    () => apiRequest<{ id: string; folio: string }>("POST", `/tenant/sales/shipments/${pathId(id)}/return-pickup`, { body: { ...body } }),
    revalidate,
  );
}

/** Devoluciones de clientes (DVC); inspection = con algo en Cuarentena. */
export async function fetchSaleReturns(args: ListArgs & { inspection?: "pending"; branchId?: string; shipmentId?: string; saleOrderId?: string }) {
  const { inspection, branchId, shipmentId, saleOrderId, ...list } = args;
  return runAction(() =>
    apiRequest<IInventoryDocument[]>("GET", "/tenant/sales/returns", { query: { ...listQuery(list), inspection, branchId, shipmentId, saleOrderId } }),
  );
}

export async function findSaleReturn(id: string) {
  return runAction(() => apiRequest<IInventoryDocument>("GET", `/tenant/sales/returns/${pathId(id)}`));
}

/** Inspección de lo devuelto: liberar (a Recepción) o mandar a Merma (motivo). */
export async function inspectSaleReturn(
  id: string,
  action: "release" | "scrap",
  body: { lineId: string; quantity: number; serials?: string[]; pickerId?: string; reason?: string },
) {
  return runAction(() => apiRequest<IInventoryDocument>("POST", `/tenant/sales/returns/${pathId(id)}/${action}`, { body: { ...body } }), revalidate);
}

/** Bitácora del pedido: estados, asignaciones del surtido, etapas de envíos, entregas fallidas y devoluciones. */
export async function fetchSaleOrderAudit(orderId: string) {
  return runAction(() => apiRequest<ISaleAuditEvent[]>("GET", `/tenant/sales/orders/${pathId(orderId)}/audit`));
}

export async function fetchSaleStockKeepers(branchId?: string) {
  return runAction(() => apiRequest<IStockKeeperOption[]>("GET", "/tenant/sales/options/stock-keepers", { query: { branchId } }));
}

/** Tomar el pedido: queda surtiendo el usuario de la sesión (quitárselo a otro pide la acción Asignar surtidor). */
export async function takeSaleOrder(orderId: string) {
  return runAction(
    () => apiRequest<{ orderId: string; picking: IPickingState | null }>("POST", `/tenant/sales/orders/${pathId(orderId)}/take`, { body: {} }),
    revalidate,
  );
}

export async function releaseSaleOrder(orderId: string) {
  return runAction(
    () => apiRequest<{ orderId: string; picking: IPickingState | null }>("POST", `/tenant/sales/orders/${pathId(orderId)}/release`, { body: {} }),
    revalidate,
  );
}

/** Palomear una partida (cantidad 0 la desmarca); no mueve inventario hasta terminar el surtido. */
export async function checkPickLine(orderId: string, line: PickLineInput) {
  return runAction(() =>
    apiRequest<{ orderId: string; picking: IPickingState | null }>("POST", `/tenant/sales/orders/${pathId(orderId)}/pick-line`, { body: { ...line } }),
  );
}

/** Correo comercial: destinatarios del contacto principal y correo general. */
export async function fetchSaleEmailRecipients(id: string) {
  return runAction(() => apiRequest<IDocumentEmailInfo>("GET", `/tenant/sales/orders/${pathId(id)}/email`));
}

export async function sendSaleEmail(id: string, body: DocumentEmailInput) {
  return runAction(() => apiRequest<unknown>("POST", `/tenant/sales/orders/${pathId(id)}/email`, { body: { ...body } }), revalidate);
}
