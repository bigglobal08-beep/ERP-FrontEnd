"use server";

import type {
  IWageApplyResult,
  IWageChange,
  IWagePreview,
  IWageRow,
  WageChangeInput,
  WageSource,
} from "@/lib/adminEmployees/wages";
import { apiRequest, runAction } from "@/lib/api";

// Salarios (admin-employees-wages). El back valida módulo, permiso y que el salario diario de Empleados no esté
// oculto (ni de solo lectura, para cambiarlo). Ruta real en disco: el proxy reescribe /app hacia /tenant/app
const wagesPage = { path: "/tenant/app/admin-employees/wages", type: "page" } as const;
const WAGES = "/tenant/admin-employees/wages";

/** Empleados activos con su salario y su último cambio, por número. */
export async function fetchWages(args: {
  page?: number;
  limit?: number;
  search?: string;
  departmentId?: string;
  positionId?: string;
  branchId?: string;
}) {
  return runAction(() => apiRequest<IWageRow[]>("GET", WAGES, { query: args }));
}

/** Historial, del más reciente al más viejo: general, de un empleado o de una aplicación (batchId). */
export async function fetchWageHistory(args: {
  page?: number;
  limit?: number;
  employeeId?: string;
  batchId?: string;
  source?: WageSource;
}) {
  return runAction(() => apiRequest<IWageChange[]>("GET", `${WAGES}/history`, { query: args }));
}

/** Vista previa: no guarda nada. */
export async function previewWages(data: WageChangeInput) {
  return runAction(() => apiRequest<IWagePreview>("POST", `${WAGES}/preview`, { body: { ...data } }));
}

/** Todo o nada. 409 = el salario de alguno cambió desde la vista previa. */
export async function applyWages(data: WageChangeInput) {
  return runAction(() => apiRequest<IWageApplyResult>("POST", `${WAGES}/apply`, { body: { ...data } }), wagesPage);
}
