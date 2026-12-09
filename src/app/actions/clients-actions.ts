"use server";

import { apiRequest, listQuery, pathId, runAction } from "@/lib/api";
import type { ActionResponse, ListArgs } from "@/lib/definitions";
import { clientFiltersQuery, type IClientFilters } from "@/lib/clients/filters";
import type { ClientInput, ClientLabels, ClientTarget, IClient, IClientBlocked } from "@/lib/clients/interface";
import { MAX_IMPORT_FILE_BYTES, XLSX_TYPE, type IImportSummary } from "@/lib/import/interface";

// Clientes de la empresa de la sesión (módulo catalog-clients; el back valida módulo y permisos).
// Ruta real en disco: el proxy reescribe /app hacia /tenant/app
const revalidate = { path: "/tenant/app/clients", type: "layout" } as const;

export async function fetchClients(args: ListArgs = {}, filters: IClientFilters = {}, order?: string) {
  return runAction(() =>
    apiRequest<IClient[]>("GET", "/tenant/clients", {
      // filters va DESPUÉS: listQuery trae search y active aunque vengan vacíos, y no deben pisar los de filters
      query: { ...listQuery(args), ...clientFiltersQuery(filters), order },
    }),
  );
}

export async function findClientById(id: string) {
  return runAction(() => apiRequest<IClient>("GET", `/tenant/clients/${pathId(id)}`));
}

export async function fetchClientNeighbors(id: string, filters: IClientFilters = {}, order?: string) {
  return runAction(() =>
    apiRequest<{ position: number; total: number; previousId: string | null; nextId: string | null }>("GET", `/tenant/clients/${pathId(id)}/neighbors`, {
      query: { ...clientFiltersQuery(filters), order },
    }),
  );
}

// El RFC repetido no bloquea: el aviso llega en dataExtra.warnings
export async function createClient(data: ClientInput) {
  return runAction(() => apiRequest<IClient>("POST", "/tenant/clients", { body: { ...data } }), revalidate);
}

export async function updateClient(id: string, data: Partial<ClientInput>) {
  return runAction(() => apiRequest<IClient>("PATCH", `/tenant/clients/${pathId(id)}`, { body: { ...data } }), revalidate);
}

// Sugerencias del formulario. Si alguna lista falla se regresa vacía: el usuario puede escribir el valor
export async function fetchClientLabels(): Promise<ClientLabels> {
  const load = async (label: string) => {
    const res = await runAction(() => apiRequest<string[]>("GET", `/tenant/clients/${label}`));
    return res.success ? (res.data ?? []) : [];
  };
  const [activities, tags, priceLists] = await Promise.all([load("activities"), load("tags"), load("price-lists")]);
  return { activities, tags, priceLists };
}

async function importClients(formData: FormData, mode: "review" | "apply"): Promise<ActionResponse<IImportSummary>> {
  const file = formData.get("file");
  if (!(file instanceof File) || !file.size) return { success: false, status: 400, message: "Elige el archivo de Excel" };
  if (!file.name.toLowerCase().endsWith(".xlsx")) return { success: false, status: 415, message: "El archivo debe ser de Excel (.xlsx)" };
  if (file.size > MAX_IMPORT_FILE_BYTES) return { success: false, status: 413, message: "El archivo pesa más de 5 MB" };
  const data = await file.arrayBuffer();
  return runAction(
    () => apiRequest<IImportSummary>("POST", "/tenant/clients/import", { query: { mode }, file: { data, contentType: XLSX_TYPE, name: file.name } }),
    mode === "apply" ? revalidate : undefined,
  );
}

export async function reviewClientsImport(formData: FormData) {
  return importClients(formData, "review");
}

export async function applyClientsImport(formData: FormData) {
  return importClients(formData, "apply");
}

// Eliminación definitiva: solo los que no tienen movimientos; los demás regresan en blocked para ofrecer archivarlos
export async function deleteClients(target: ClientTarget) {
  return runAction(() => apiRequest<{ deleted: number; blocked: IClientBlocked[] }>("POST", "/tenant/clients/bulk-delete", { body: target }), revalidate);
}

export async function setClientsActive(target: ClientTarget, active: boolean) {
  return runAction(() => apiRequest<{ updated: number }>("POST", "/tenant/clients/bulk-active", { body: { ...target, active } }), revalidate);
}
