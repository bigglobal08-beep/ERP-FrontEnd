"use server";

import { revalidatePath } from "next/cache";
import type {
  EmployeeSettingsInput,
  HolidayInput,
  HolidayWorkerInput,
  IEmployeeSettings,
  IHoliday,
  IPayPeriod,
  IPermissionType,
  IShift,
  PermissionTypeInput,
  ShiftInput,
  ShiftUpdateInput,
} from "@/lib/adminEmployees/interface";
import {
  isDocumentFormat,
  isLogoSlot,
  LOGO_TYPES,
  MAX_LOGO_BYTES,
  type DocumentFormatInput,
  type IDocumentSettings,
} from "@/lib/adminEmployees/documentSettings";
import { apiRequest, pathId, runAction } from "@/lib/api";
import type { ActionResponse } from "@/lib/definitions";

// Configuración de Administración de empleados (sección admin-employees-config). El back valida módulo y permisos.
// Ruta real en disco: el proxy reescribe /app hacia /tenant/app
const revalidate = { path: "/tenant/app/admin-employees/configSystem", type: "page" } as const;
const BASE = "/tenant/admin-employees";

// ---- Reglas ----

export async function fetchEmployeeSettings() {
  return runAction(() => apiRequest<IEmployeeSettings>("GET", `${BASE}/settings`));
}

// Una o varias secciones, cada una completa. dataExtra.periods si se reprogramaron los periodos
export async function updateEmployeeSettings(data: EmployeeSettingsInput) {
  const res = await runAction(() => apiRequest<IEmployeeSettings>("PATCH", `${BASE}/settings`, { body: data }), revalidate);
  // Los nombres y el orden de los cargos también se ven en estas pantallas
  if (res.success && data.hierarchy) {
    for (const page of ["departments", "employees", "org-chart"]) revalidatePath(`/tenant/app/admin-employees/${page}`, "page");
  }
  return res;
}

// ---- Periodos ----

// Sin año, el actual. dataExtra: { year, today }
export async function fetchPayPeriods(year?: number) {
  return runAction(() => apiRequest<IPayPeriod[]>("GET", `${BASE}/periods`, { query: { year } }));
}

export async function generatePayPeriods(year: number) {
  return runAction(() => apiRequest<IPayPeriod[]>("POST", `${BASE}/periods/generate`, { body: { year } }), revalidate);
}

// ---- Festivos ----

export async function fetchHolidays(year?: number) {
  return runAction(() => apiRequest<IHoliday[]>("GET", `${BASE}/holidays`, { query: { year } }));
}

// Agrega los de ley que falten; dataExtra.added
export async function loadLftHolidays(year: number) {
  return runAction(() => apiRequest<IHoliday[]>("POST", `${BASE}/holidays/lft`, { body: { year } }), revalidate);
}

export async function createHoliday(data: HolidayInput) {
  return runAction(() => apiRequest<IHoliday>("POST", `${BASE}/holidays`, { body: { ...data } }), revalidate);
}

export async function updateHoliday(id: string, data: Partial<HolidayInput>) {
  return runAction(() => apiRequest<IHoliday>("PATCH", `${BASE}/holidays/${pathId(id)}`, { body: { ...data } }), revalidate);
}

/** Reemplaza la lista completa de quién trabaja el festivo (permiso de editar la configuración). */
export async function setHolidayWorkers(id: string, workers: HolidayWorkerInput[]) {
  return runAction(
    () => apiRequest<IHoliday>("PUT", `${BASE}/holidays/${pathId(id)}/workers`, { body: { workers } }),
    revalidate,
  );
}

export async function deleteHoliday(id: string) {
  return runAction(() => apiRequest<null>("DELETE", `${BASE}/holidays/${pathId(id)}`), revalidate);
}

// ---- Turnos ----

export async function fetchShifts(args: { active?: boolean } = {}) {
  return runAction(() => apiRequest<IShift[]>("GET", `${BASE}/shifts`, { query: args }));
}

export async function createShift(data: ShiftInput) {
  return runAction(() => apiRequest<IShift>("POST", `${BASE}/shifts`, { body: { ...data } }), revalidate);
}

// Archivar = { active: false } (no hay eliminar)
export async function updateShift(id: string, data: ShiftUpdateInput) {
  return runAction(() => apiRequest<IShift>("PATCH", `${BASE}/shifts/${pathId(id)}`, { body: { ...data } }), revalidate);
}

// ---- Tipos de permiso ----

export async function fetchPermissionTypes(args: { active?: boolean } = {}) {
  return runAction(() => apiRequest<IPermissionType[]>("GET", `${BASE}/permission-types`, { query: args }));
}

export async function createPermissionType(data: PermissionTypeInput) {
  return runAction(() => apiRequest<IPermissionType>("POST", `${BASE}/permission-types`, { body: { ...data } }), revalidate);
}

// prepayrollCode '' = quitar la clave propia. Archivar = { active: false }
export async function updatePermissionType(id: string, data: Partial<PermissionTypeInput>) {
  return runAction(
    () => apiRequest<IPermissionType>("PATCH", `${BASE}/permission-types/${pathId(id)}`, { body: { ...data } }),
    revalidate,
  );
}

// ---- Formatos de incidencias (logos y textos de los PDF) ----
// Cada cambio regresa los formatos completos: la pestaña reemplaza su estado con ellos

const DOCS = `${BASE}/document-settings`;

export async function fetchDocumentSettings() {
  return runAction(() => apiRequest<IDocumentSettings>("GET", DOCS));
}

// Solo los textos que cambiaron; null regresa ese texto al del sistema
export async function updateDocumentFormat(format: string, data: DocumentFormatInput) {
  if (!isDocumentFormat(format)) return { success: false, status: 400, message: "Formato no válido" } as ActionResponse<IDocumentSettings>;
  return runAction(() => apiRequest<IDocumentSettings>("PATCH", `${DOCS}/formats/${format}`, { body: { ...data } }));
}

// FormData con "image" y, si el usuario ya los cambió, "width" y "height" (puntos). La imagen va tal cual (bytes)
export async function uploadDocumentLogo(slot: string, formData: FormData): Promise<ActionResponse<IDocumentSettings>> {
  if (!isLogoSlot(slot)) return { success: false, status: 400, message: "Logo no válido" };
  const file = formData.get("image");
  if (!(file instanceof File) || !file.size) return { success: false, status: 400, message: "No llegó la imagen" };
  if (!LOGO_TYPES.includes(file.type)) return { success: false, status: 415, message: "La imagen debe ser PNG o JPG" };
  if (file.size > MAX_LOGO_BYTES) return { success: false, status: 413, message: "La imagen pesa más de 2 MB" };

  const size = (key: string) => {
    const value = Number(formData.get(key));
    return Number.isInteger(value) && value > 0 ? value : undefined;
  };
  const data = await file.arrayBuffer();
  return runAction(() =>
    apiRequest<IDocumentSettings>("PUT", `${DOCS}/logos/${slot}`, {
      query: { width: size("width"), height: size("height") },
      file: { data, contentType: file.type, name: file.name },
    }),
  );
}

export async function resizeDocumentLogo(slot: string, box: { width: number; height: number }) {
  if (!isLogoSlot(slot)) return { success: false, status: 400, message: "Logo no válido" } as ActionResponse<IDocumentSettings>;
  return runAction(() => apiRequest<IDocumentSettings>("PATCH", `${DOCS}/logos/${slot}`, { body: { ...box } }));
}

export async function removeDocumentLogo(slot: string) {
  if (!isLogoSlot(slot)) return { success: false, status: 400, message: "Logo no válido" } as ActionResponse<IDocumentSettings>;
  return runAction(() => apiRequest<IDocumentSettings>("DELETE", `${DOCS}/logos/${slot}`));
}
