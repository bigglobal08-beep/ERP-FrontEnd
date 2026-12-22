"use server";

import type {
  ApplyEmployeePermissionsInput,
  IApplyEmployeePermissionsResult,
  IEmployeePermissionRow,
  IPermissionTemplate,
} from "@/lib/adminEmployees/employeePermissions";
import { apiRequest, runAction } from "@/lib/api";
import type { IPermissionModule, ITenantPermissions } from "@/lib/tenantUsers/interface";

// Permisos de empleados (admin-employees-employee-permissions). El back valida módulo, permiso y que nadie dé más de
// lo que tiene. El proxy reescribe /app hacia /tenant/app
const employeePermissionsPage = { path: "/tenant/app/admin-employees/employee-permissions", type: "page" } as const;
const ROOT = "/tenant/admin-employees/employee-permissions";

/** Empleados activos con usuario ligado y sus permisos de RH, por número. dataExtra.withoutUser. */
export async function fetchEmployeePermissions(args: {
  page?: number;
  limit?: number;
  search?: string;
  departmentId?: string;
  positionId?: string;
  branchId?: string;
}) {
  return runAction(() => apiRequest<IEmployeePermissionRow[]>("GET", ROOT, { query: args }));
}

/** Secciones de RH para el editor (mismo formato que el catálogo de Usuarios). */
export async function fetchEmployeePermissionsCatalog() {
  return runAction(() => apiRequest<IPermissionModule[]>("GET", `${ROOT}/catalog`));
}

export async function fetchPermissionTemplate() {
  return runAction(() => apiRequest<IPermissionTemplate>("GET", `${ROOT}/template`));
}

/** Guarda la plantilla base ({} = sin permisos de RH). No cambia a los que ya están ligados. */
export async function savePermissionTemplate(permissions: ITenantPermissions) {
  return runAction(
    () => apiRequest<IPermissionTemplate>("PUT", `${ROOT}/template`, { body: { permissions } }),
    employeePermissionsPage,
  );
}

/** Reemplaza los permisos de RH de los elegidos (los de otros módulos se conservan). */
export async function applyEmployeePermissions(data: ApplyEmployeePermissionsInput) {
  return runAction(
    () => apiRequest<IApplyEmployeePermissionsResult>("POST", `${ROOT}/apply`, { body: { ...data } }),
    employeePermissionsPage,
  );
}
