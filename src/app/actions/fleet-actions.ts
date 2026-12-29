"use server";

import { apiRequest, pathId, runAction } from "@/lib/api";
import type { DocumentEmailInput } from "@/lib/emailTemplates/interface";
import type { FleetKind, IDriverUser, IFleetCatalogs, IFleetOption, IFleetRecord, IFleetSettings } from "@/lib/fleet/interface";
import type { IAvailableCargo, IExitCoverage, ITrip, ITripDetail, ITripInput, IWaybill, IWaybillCheck, IWaybillEmailInfo, IWaybillSettings, TripAction, TripCargoSource } from "@/lib/fleet/trips";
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

/** Usuarios del ERP para ligar a un chofer. */
export async function fetchDriverUsers() {
  return runAction(() => apiRequest<IDriverUser[]>("GET", "/tenant/fleet/drivers/users"));
}

export async function fetchFleetCatalogs() {
  return runAction(() => apiRequest<IFleetCatalogs>("GET", "/tenant/fleet/catalogs"));
}

export async function fetchFleetSettings() {
  return runAction(() => apiRequest<IFleetSettings>("GET", "/tenant/fleet/settings"));
}

export async function saveFleetSettings(body: Partial<Omit<IFleetSettings, "updatedAt" | "waybill" | "waybillContracted">> & { waybill?: Partial<IWaybillSettings> }) {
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

// ---- Viajes (Carta Porte) ----

const TRIPS = "/tenant/fleet/trips";

export async function fetchTrips(query: Record<string, string | number | boolean | string[] | undefined>) {
  return runAction(() => apiRequest<ITrip[]>("GET", TRIPS, { query }));
}

export async function findTrip(id: string) {
  return runAction(() => apiRequest<ITripDetail>("GET", `${TRIPS}/${pathId(id)}`));
}

export async function fetchAvailableCargo(branchId?: string) {
  return runAction(() => apiRequest<IAvailableCargo[]>("GET", `${TRIPS}/available-cargo`, { query: { branchId } }));
}

export async function saveTrip(id: string | null, body: ITripInput) {
  return runAction(
    () => (id ? apiRequest<ITripDetail>("PUT", `${TRIPS}/${pathId(id)}`, { body }) : apiRequest<ITripDetail>("POST", TRIPS, { body })),
    revalidate,
  );
}

export async function changeTripStatus(id: string, action: TripAction, reason?: string | null) {
  return runAction(() => apiRequest<ITripDetail>("POST", `${TRIPS}/${pathId(id)}/status`, { body: { action, reason: reason ?? null } }), revalidate);
}

export async function saveTripStopTimes(id: string, stopId: string, body: { arrivedAt?: string | null; departedAt?: string | null }) {
  return runAction(() => apiRequest<ITripDetail>("PATCH", `${TRIPS}/${pathId(id)}/stops/${encodeURIComponent(stopId)}`, { body }), revalidate);
}

// ---- Cartas Porte ----

const WAYBILLS = "/tenant/fleet/waybills";

export async function fetchWaybills(query: Record<string, string | number | boolean | string[] | undefined>) {
  return runAction(() => apiRequest<IWaybill[]>("GET", WAYBILLS, { query }));
}

export async function checkWaybill(tripId: string, group: string) {
  return runAction(() => apiRequest<IWaybillCheck>("GET", `${WAYBILLS}/check`, { query: { tripId, group } }));
}

export async function stampWaybill(tripId: string, group: string, force = false) {
  return runAction(() => apiRequest<IWaybill>("POST", WAYBILLS, { body: { tripId, group, force } }), revalidate);
}

export async function cancelWaybill(id: string, motive: "01" | "02" | "03", substitution?: string | null) {
  return runAction(() => apiRequest<IWaybill>("POST", `${WAYBILLS}/${pathId(id)}/cancel`, { body: { motive, substitution: substitution ?? null } }), revalidate);
}

export async function fetchWaybillEmailInfo(id: string) {
  return runAction(() => apiRequest<IWaybillEmailInfo>("GET", `${WAYBILLS}/${pathId(id)}/email`));
}

export async function sendWaybillEmail(id: string, body: DocumentEmailInput & { acknowledgeGrouped?: boolean }) {
  return runAction(() => apiRequest<unknown>("POST", `${WAYBILLS}/${pathId(id)}/email`, { body }), revalidate);
}

/** Cobertura de Carta Porte de una salida (Envíos y Traspasos). Sin el submódulo contratado: no se exige. */
export async function fetchExitCoverage(source: TripCargoSource, sourceId: string) {
  return runAction(() => apiRequest<IExitCoverage>("GET", `${WAYBILLS}/coverage`, { query: { source, sourceId } }));
}
