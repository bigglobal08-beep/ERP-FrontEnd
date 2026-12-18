"use server";

import { apiRequest, pathId, runAction } from "@/lib/api";
import type { FleetKind, IFleetCatalogs, IFleetOption, IFleetRecord, IFleetSettings } from "@/lib/fleet/interface";
import { MAX_IMPORT_FILE_BYTES, XLSX_TYPE, type IImportSummary } from "@/lib/import/interface";

const revalidate = { path: "/tenant/app", type: "layout" } as const;
const api = (kind: FleetKind) => `/tenant/fleet/${kind}`;

export async function fetchFleet(kind: FleetKind, query: Record<string, string | number | boolean | string[] | undefined>) {
  return runAction(() => apiRequest<IFleetRecord[]>("GET", api(kind), { query }));
}

export async function findFleet(kind: FleetKind, id: string) {
  return runAction(() => apiRequest<IFleetRecord>("GET", `${api(kind)}/${pathId(id)}`));
}

export async function saveFleet(kind: FleetKind, id: string | null, body: Record<string, unknown>) {
  return runAction(
    () => (id ? apiRequest<IFleetRecord>("PUT", `${api(kind)}/${pathId(id)}`, { body }) : apiRequest<IFleetRecord>("POST", api(kind), { body })),
    revalidate,
  );
}

/** pause = taller (vehículos y remolques) o suspender (choferes); retire = baja con motivo. */
export async function changeFleetStatus(kind: FleetKind, id: string, action: "pause" | "resume" | "retire" | "reactivate", reason?: string | null) {
  return runAction(() => apiRequest<IFleetRecord>("POST", `${api(kind)}/${pathId(id)}/status`, { body: { action, reason: reason ?? null } }), revalidate);
}

export async function bulkFleet(
  kind: FleetKind,
  body: { ids: string[]; action: "retire" | "reactivate" | "branch"; reason?: string | null; branchId?: string | null },
) {
  return runAction(() => apiRequest<{ changed: number; skipped: number }>("POST", `${api(kind)}/bulk`, { body }), revalidate);
}

export async function fetchFleetOptions(kind: FleetKind) {
  return runAction(() => apiRequest<IFleetOption[]>("GET", `${api(kind)}/options`));
}

export async function fetchFleetCatalogs() {
  return runAction(() => apiRequest<IFleetCatalogs>("GET", "/tenant/fleet/catalogs"));
}

export async function fetchFleetSettings() {
  return runAction(() => apiRequest<IFleetSettings>("GET", "/tenant/fleet/settings"));
}

export async function saveFleetSettings(body: Partial<Omit<IFleetSettings, "updatedAt">>) {
  return runAction(() => apiRequest<IFleetSettings>("PATCH", "/tenant/fleet/settings", { body }), revalidate);
}

async function importFleet(kind: FleetKind, formData: FormData, mode: "review" | "apply") {
  const file = formData.get("file");
  if (!(file instanceof File) || !file.size) return { success: false, status: 400, message: "Elige el archivo de Excel" };
  if (!file.name.toLowerCase().endsWith(".xlsx")) return { success: false, status: 415, message: "El archivo debe ser de Excel (.xlsx)" };
  if (file.size > MAX_IMPORT_FILE_BYTES) return { success: false, status: 413, message: "El archivo pesa más de 5 MB" };
  const data = await file.arrayBuffer();
  return runAction(
    () => apiRequest<IImportSummary>("POST", `${api(kind)}/import`, { query: { mode }, file: { data, contentType: XLSX_TYPE, name: file.name } }),
    mode === "apply" ? revalidate : undefined,
  );
}

export async function reviewFleetImport(kind: FleetKind, formData: FormData) {
  return importFleet(kind, formData, "review");
}

export async function applyFleetImport(kind: FleetKind, formData: FormData) {
  return importFleet(kind, formData, "apply");
}
