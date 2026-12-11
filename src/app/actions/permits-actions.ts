"use server";

import type { IPermit, IncidenceStatus, PermitMode } from "@/lib/adminEmployees/permits";
import { apiRequest, pathId, runAction } from "@/lib/api";

// Vista de RH de los permisos (admin-employees-permits): ver y eliminar. Pedir y firmar es en el portal.
// Ruta real en disco: el proxy reescribe /app hacia /tenant/app
const permitsPage = { path: "/tenant/app/admin-employees/permits", type: "page" } as const;
const BASE = "/tenant/admin-employees/permits";

/** from/to traen los permisos que tocan ese rango. */
export async function fetchPermits(args: {
  page?: number;
  limit?: number;
  from?: string;
  to?: string;
  employeeId?: string;
  departmentId?: string;
  typeId?: string;
  mode?: PermitMode;
  status?: IncidenceStatus;
}) {
  return runAction(() => apiRequest<IPermit[]>("GET", BASE, { query: args }));
}

export async function findPermit(id: string) {
  return runAction(() => apiRequest<IPermit>("GET", `${BASE}/${pathId(id)}`));
}

/** Motivo obligatorio. Si ya estaba autorizado, sus días ya pasados vuelven a llevar falta. */
export async function deletePermit(id: string, reason: string) {
  return runAction(() => apiRequest<{ id: string }>("DELETE", `${BASE}/${pathId(id)}`, { body: { reason } }), permitsPage);
}
