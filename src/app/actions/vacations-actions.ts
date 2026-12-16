"use server";

import type { IncidenceStatus } from "@/lib/adminEmployees/permits";
import type { IVacation, IVacationBalance, VacationAdjustmentInput } from "@/lib/adminEmployees/vacations";
import { apiRequest, pathId, runAction } from "@/lib/api";

// Vista de RH de las vacaciones (admin-employees-vacations): ver, saldo, ajustes y eliminar. Pedir y firmar es en el portal.
// Ruta real en disco: el proxy reescribe /app hacia /tenant/app
const vacationsPage = { path: "/tenant/app/admin-employees/vacations", type: "page" } as const;
const BASE = "/tenant/admin-employees/vacations";

/** from/to traen las vacaciones que tocan ese rango. */
export async function fetchVacations(args: {
  page?: number;
  limit?: number;
  from?: string;
  to?: string;
  employeeId?: string;
  departmentId?: string;
  status?: IncidenceStatus;
}) {
  return runAction(() => apiRequest<IVacation[]>("GET", BASE, { query: args }));
}

export async function findVacation(id: string) {
  return runAction(() => apiRequest<IVacation>("GET", `${BASE}/${pathId(id)}`));
}

/** Motivo obligatorio. Los días regresan al saldo y, si ya pasaron, vuelven a llevar falta. */
export async function deleteVacation(id: string, reason: string) {
  return runAction(() => apiRequest<{ id: string }>("DELETE", `${BASE}/${pathId(id)}`, { body: { reason } }), vacationsPage);
}

/** Saldo de un empleado: la misma forma que la tarjeta del portal. */
export async function fetchEmployeeVacationBalance(employeeId: string) {
  return runAction(() => apiRequest<IVacationBalance>("GET", `${BASE}/balance/${pathId(employeeId)}`));
}

/** Días que el empleado ya tomó antes de usar el sistema (positivo) o que se le regresan (negativo). */
export async function createVacationAdjustment(data: VacationAdjustmentInput) {
  return runAction(() => apiRequest<{ id: string }>("POST", `${BASE}/adjustments`, { body: { ...data } }), vacationsPage);
}

export async function deleteVacationAdjustment(id: string) {
  return runAction(() => apiRequest<{ id: string }>("DELETE", `${BASE}/adjustments/${pathId(id)}`), vacationsPage);
}
