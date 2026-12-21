"use server";

import { apiRequest, pathId, runAction } from "@/lib/api";
import type { IPermissionModule, ITenantUser, IUserWarehouseOption, TenantUserInput } from "@/lib/tenantUsers/interface";

// Usuarios de la empresa de la sesión (módulo users-for-tenants), según los permisos de quien los administra; el
// back lo valida. La contraseña temporal llega UNA vez en dataExtra.temporaryPassword (alta y restablecer).
const revalidate = { path: "/tenant/app/users", type: "layout" } as const;

export async function fetchTenantUsers(args: { search?: string; active?: boolean } = {}) {
  return runAction(() => apiRequest<ITenantUser[]>("GET", "/tenant/users", { query: args }));
}

export async function findTenantUserById(id: string) {
  return runAction(() => apiRequest<ITenantUser>("GET", `/tenant/users/${pathId(id)}`));
}

export async function createTenantUser(data: TenantUserInput) {
  return runAction(() => apiRequest<ITenantUser>("POST", "/tenant/users", { body: { ...data } }), revalidate);
}

export async function updateTenantUser(id: string, data: Partial<TenantUserInput>) {
  return runAction(() => apiRequest<ITenantUser>("PATCH", `/tenant/users/${pathId(id)}`, { body: { ...data } }), revalidate);
}

export async function resetTenantUserPassword(id: string) {
  return runAction(() => apiRequest<ITenantUser>("POST", `/tenant/users/${pathId(id)}/reset-password`), revalidate);
}

/** Almacenes para elegir los permitidos de un usuario (con su sucursal); vacío sin Sucursales. */
export async function fetchUserWarehouseOptions() {
  return runAction(() => apiRequest<IUserWarehouseOption[]>("GET", "/tenant/users/warehouse-options"));
}

/** Permisos asignables por módulo contratado: acciones y campos. */
export async function fetchPermissionsCatalog() {
  return runAction(() => apiRequest<IPermissionModule[]>("GET", "/tenant/users/permissions-catalog"));
}
