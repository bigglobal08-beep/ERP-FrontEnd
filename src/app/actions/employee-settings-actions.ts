"use server";

import type {
  EmployeeSettingsInput,
  HolidayInput,
  IEmployeeSettings,
  IHoliday,
  IPayPeriod,
  IPermissionType,
  IShift,
  PermissionTypeInput,
  ShiftInput,
} from "@/lib/adminEmployees/interface";
import { apiRequest, pathId, runAction } from "@/lib/api";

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
  return runAction(() => apiRequest<IEmployeeSettings>("PATCH", `${BASE}/settings`, { body: data }), revalidate);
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
export async function updateShift(id: string, data: Partial<ShiftInput>) {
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
