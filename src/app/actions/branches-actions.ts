"use server";

import { apiRequest, pathId, runAction } from "@/lib/api";
import type { BranchInput, IBranch, ITenantUserOption } from "@/lib/branches/interface";

// Sucursales de la empresa de la sesión (módulo branches-tenants). Por ahora solo el dueño las administra;
// el back lo valida. Ruta real en disco: el proxy reescribe /app hacia /tenant/app
const revalidate = { path: "/tenant/app/branches", type: "layout" } as const;

export async function fetchBranches(args: { search?: string; active?: boolean } = {}) {
  return runAction(() => apiRequest<IBranch[]>("GET", "/tenant/branches", { query: args }));
}

export async function findBranchById(id: string) {
  return runAction(() => apiRequest<IBranch>("GET", `/tenant/branches/${pathId(id)}`));
}

export async function createBranch(data: BranchInput) {
  return runAction(() => apiRequest<IBranch>("POST", "/tenant/branches", { body: { ...data } }), revalidate);
}

export async function updateBranch(id: string, data: BranchInput) {
  return runAction(() => apiRequest<IBranch>("PATCH", `/tenant/branches/${pathId(id)}`, { body: { ...data } }), revalidate);
}

// Definitivo: solo si nunca se usó (el back dice por qué no)
export async function deleteBranch(id: string) {
  return runAction(() => apiRequest<null>("DELETE", `/tenant/branches/${pathId(id)}`), revalidate);
}

// Usuarios activos de la empresa para elegir (responsable de sucursal)
export async function fetchTenantUserOptions() {
  return runAction(() => apiRequest<ITenantUserOption[]>("GET", "/tenant/users/options"));
}
