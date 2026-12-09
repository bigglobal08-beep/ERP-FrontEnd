"use server";

import { apiRequest, listQuery, pathId, runAction } from "@/lib/api";
import type { ActionResponse, ListArgs } from "@/lib/definitions";
import { supplierFiltersQuery, type ISupplierFilters } from "@/lib/suppliers/filters";
import type { SupplierInput, SupplierLabels, SupplierTarget, ISupplier, ISupplierBlocked } from "@/lib/suppliers/interface";
import { MAX_IMPORT_FILE_BYTES, XLSX_TYPE, type IImportSummary } from "@/lib/import/interface";

// Proveedores de la empresa de la sesión (módulo catalog-suppliers; el back valida módulo y permisos).
// Ruta real en disco: el proxy reescribe /app hacia /tenant/app
const revalidate = { path: "/tenant/app/suppliers", type: "layout" } as const;

export async function fetchSuppliers(args: ListArgs = {}, filters: ISupplierFilters = {}, order?: string) {
  return runAction(() =>
    apiRequest<ISupplier[]>("GET", "/tenant/suppliers", {
      // filters va DESPUÉS: listQuery trae search y active aunque vengan vacíos, y no deben pisar los de filters
      query: { ...listQuery(args), ...supplierFiltersQuery(filters), order },
    }),
  );
}

export async function findSupplierById(id: string) {
  return runAction(() => apiRequest<ISupplier>("GET", `/tenant/suppliers/${pathId(id)}`));
}

export async function fetchSupplierNeighbors(id: string, filters: ISupplierFilters = {}, order?: string) {
  return runAction(() =>
    apiRequest<{ position: number; total: number; previousId: string | null; nextId: string | null }>("GET", `/tenant/suppliers/${pathId(id)}/neighbors`, {
      query: { ...supplierFiltersQuery(filters), order },
    }),
  );
}

// El RFC repetido no bloquea: el aviso llega en dataExtra.warnings. Cambiar crédito o cuentas pide motivo
export async function createSupplier(data: SupplierInput) {
  return runAction(() => apiRequest<ISupplier>("POST", "/tenant/suppliers", { body: { ...data } }), revalidate);
}

export async function updateSupplier(id: string, data: Partial<SupplierInput>) {
  return runAction(() => apiRequest<ISupplier>("PATCH", `/tenant/suppliers/${pathId(id)}`, { body: { ...data } }), revalidate);
}

// Sugerencias del formulario. Si alguna lista falla se regresa vacía: el usuario puede escribir el valor
export async function fetchSupplierLabels(): Promise<SupplierLabels> {
  const load = async (label: string) => {
    const res = await runAction(() => apiRequest<string[]>("GET", `/tenant/suppliers/${label}`));
    return res.success ? (res.data ?? []) : [];
  };
  const [activities, tags] = await Promise.all([load("activities"), load("tags")]);
  return { activities, tags };
}

async function importSuppliers(formData: FormData, mode: "review" | "apply"): Promise<ActionResponse<IImportSummary>> {
  const file = formData.get("file");
  if (!(file instanceof File) || !file.size) return { success: false, status: 400, message: "Elige el archivo de Excel" };
  if (!file.name.toLowerCase().endsWith(".xlsx")) return { success: false, status: 415, message: "El archivo debe ser de Excel (.xlsx)" };
  if (file.size > MAX_IMPORT_FILE_BYTES) return { success: false, status: 413, message: "El archivo pesa más de 5 MB" };
  const data = await file.arrayBuffer();
  return runAction(
    () => apiRequest<IImportSummary>("POST", "/tenant/suppliers/import", { query: { mode }, file: { data, contentType: XLSX_TYPE, name: file.name } }),
    mode === "apply" ? revalidate : undefined,
  );
}

export async function reviewSuppliersImport(formData: FormData) {
  return importSuppliers(formData, "review");
}

export async function applySuppliersImport(formData: FormData) {
  return importSuppliers(formData, "apply");
}

// Eliminación definitiva: solo los que no tienen compras, facturas ni pagos; los demás regresan en blocked para ofrecer archivarlos
export async function deleteSuppliers(target: SupplierTarget) {
  return runAction(() => apiRequest<{ deleted: number; blocked: ISupplierBlocked[] }>("POST", "/tenant/suppliers/bulk-delete", { body: target }), revalidate);
}

export async function setSuppliersActive(target: SupplierTarget, active: boolean) {
  return runAction(() => apiRequest<{ updated: number }>("POST", "/tenant/suppliers/bulk-active", { body: { ...target, active } }), revalidate);
}
