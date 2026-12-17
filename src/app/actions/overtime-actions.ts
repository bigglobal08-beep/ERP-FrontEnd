"use server";

import type { IncidenceStatus } from "@/lib/adminEmployees/permits";
import type { IOvertime } from "@/lib/adminEmployees/overtime";
import { apiRequest, pathId, runAction } from "@/lib/api";

// Vista de RH de las horas extras (admin-employees-overtime): ver y eliminar. Capturar y firmar es en el portal.
// Ruta real en disco: el proxy reescribe /app hacia /tenant/app
const overtimePage = { path: "/tenant/app/admin-employees/overtime", type: "page" } as const;
const BASE = "/tenant/admin-employees/overtime";

/** from/to filtran por la fecha en que se hicieron; payPeriodId por el periodo en que se pagan. */
export async function fetchOvertime(args: {
  page?: number;
  limit?: number;
  from?: string;
  to?: string;
  employeeId?: string;
  departmentId?: string;
  payPeriodId?: string;
  status?: IncidenceStatus;
}) {
  return runAction(() => apiRequest<IOvertime[]>("GET", BASE, { query: args }));
}

export async function findOvertime(id: string) {
  return runAction(() => apiRequest<IOvertime>("GET", `${BASE}/${pathId(id)}`));
}

/** Motivo obligatorio. */
export async function deleteOvertime(id: string, reason: string) {
  return runAction(() => apiRequest<{ id: string }>("DELETE", `${BASE}/${pathId(id)}`, { body: { reason } }), overtimePage);
}
