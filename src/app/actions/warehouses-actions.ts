"use server";

import { apiRequest, pathId, runAction } from "@/lib/api";
import type { ActionResponse } from "@/lib/definitions";
import { MAX_IMPORT_FILE_BYTES, XLSX_TYPE, type IImportSummary } from "@/lib/import/interface";
import type { ILocation, IWarehouse, IWarehouseBranch, LocationInput, WarehouseInput } from "@/lib/warehouses/interface";

// Almacenes de la empresa de la sesión (módulo branches-tenants, sección branches-warehouses); el back valida los
// permisos. Se revalida todo /branches: la ficha de la sucursal también lista sus almacenes
// Almacenes vive en Inventario; la ficha de la sucursal también los muestra
const revalidate = { path: "/tenant/app", type: "layout" } as const;

export async function fetchWarehouses(args: { search?: string; branchId?: string; active?: boolean } = {}) {
  return runAction(() => apiRequest<IWarehouse[]>("GET", "/tenant/warehouses", { query: args }));
}

export async function findWarehouseById(id: string) {
  return runAction(() => apiRequest<IWarehouse>("GET", `/tenant/warehouses/${pathId(id)}`));
}

export async function createWarehouse(data: WarehouseInput) {
  return runAction(() => apiRequest<IWarehouse>("POST", "/tenant/warehouses", { body: { ...data } }), revalidate);
}

export async function updateWarehouse(id: string, data: WarehouseInput) {
  return runAction(() => apiRequest<IWarehouse>("PATCH", `/tenant/warehouses/${pathId(id)}`, { body: { ...data } }), revalidate);
}

// Definitivo: solo si nunca se usó (el back dice por qué no)
export async function deleteWarehouse(id: string) {
  return runAction(() => apiRequest<null>("DELETE", `/tenant/warehouses/${pathId(id)}`), revalidate);
}

// Sucursales para elegir en el almacén (con su domicilio para autollenar); no pide permiso de Sucursales
export async function fetchWarehouseBranches() {
  return runAction(() => apiRequest<IWarehouseBranch[]>("GET", "/tenant/warehouses/branches"));
}

// ---- Ubicaciones de un almacén ----

export async function fetchLocations(warehouseId: string) {
  return runAction(() => apiRequest<ILocation[]>("GET", `/tenant/warehouses/${pathId(warehouseId)}/locations`));
}

export async function createLocation(warehouseId: string, data: LocationInput) {
  return runAction(() => apiRequest<ILocation>("POST", `/tenant/warehouses/${pathId(warehouseId)}/locations`, { body: { ...data } }), revalidate);
}

export async function updateLocation(warehouseId: string, id: string, data: Partial<LocationInput>) {
  return runAction(
    () => apiRequest<ILocation>("PATCH", `/tenant/warehouses/${pathId(warehouseId)}/locations/${pathId(id)}`, { body: { ...data } }),
    revalidate,
  );
}

// Definitivo: no las del sistema ni las que tienen ubicaciones internas (el back dice por qué no)
export async function deleteLocation(warehouseId: string, id: string) {
  return runAction(() => apiRequest<null>("DELETE", `/tenant/warehouses/${pathId(warehouseId)}/locations/${pathId(id)}`), revalidate);
}

async function importLocations(warehouseId: string, formData: FormData, mode: "review" | "apply"): Promise<ActionResponse<IImportSummary>> {
  const file = formData.get("file");
  if (!(file instanceof File) || !file.size) return { success: false, status: 400, message: "Elige el archivo de Excel" };
  if (!file.name.toLowerCase().endsWith(".xlsx")) return { success: false, status: 415, message: "El archivo debe ser de Excel (.xlsx)" };
  if (file.size > MAX_IMPORT_FILE_BYTES) return { success: false, status: 413, message: "El archivo pesa más de 5 MB" };
  const data = await file.arrayBuffer();
  return runAction(
    () =>
      apiRequest<IImportSummary>("POST", `/tenant/warehouses/${pathId(warehouseId)}/locations/import`, {
        query: { mode },
        file: { data, contentType: XLSX_TYPE, name: file.name },
      }),
    mode === "apply" ? revalidate : undefined,
  );
}

// Se usan con .bind(null, warehouseId): ImportDialog solo manda el archivo
export async function reviewLocationsImport(warehouseId: string, formData: FormData) {
  return importLocations(warehouseId, formData, "review");
}

export async function applyLocationsImport(warehouseId: string, formData: FormData) {
  return importLocations(warehouseId, formData, "apply");
}
