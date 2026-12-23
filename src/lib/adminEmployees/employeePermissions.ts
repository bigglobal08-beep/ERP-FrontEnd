import { moduleAccess } from "@/lib/tenantAuth/access";
import { CERTIFICATES_PERMISSION } from "@/lib/adminEmployees/routes";
import type { FieldRestriction, IPermissionModule, ITenantPermissions, ITenantUser } from "@/lib/tenantUsers/interface";

/**
 * Permisos de empleados (/tenant/admin-employees/employee-permissions): los permisos de RH (secciones de
 * Administración de empleados) del usuario ligado a cada empleado. Los de otros módulos del usuario no se tocan.
 */

/** Por qué no se le pueden cambiar: owner = el dueño (tiene todos); self = quien consulta. */
export type PermissionLock = "owner" | "self";

export interface IEmployeePermissionRow {
  id: string;
  employeeNumber: number;
  name: string;
  department: { id: string; name: string } | null;
  position: { id: string; name: string } | null;
  branchId: string | null;
  user: { id: string; name: string; email: string; active: boolean };
  // Solo las secciones de RH; la que no viene = sin acceso
  permissions: ITenantPermissions;
  // Secciones de RH que puede ver
  sections: number;
  matchesTemplate: boolean;
  locked: PermissionLock | null;
}

export interface IEmployeePermissionsExtra {
  // Activos sin usuario: entran con su NIP y no llevan permisos
  withoutUser: number;
}

export interface IPermissionTemplate {
  // null = todavía no se guarda ninguna
  permissions: ITenantPermissions | null;
  updatedBy: { id: string; name: string } | null;
  updatedAt: string | null;
}

export interface IEmployeePermissionsFilter {
  search?: string;
  departmentId?: string;
  positionId?: string;
  branchId?: string;
}

/** employeeIds o filter (uno de los dos) y useTemplate o permissions (uno de los dos). */
export type ApplyEmployeePermissionsInput = ({ employeeIds: string[] } | { filter: IEmployeePermissionsFilter }) &
  ({ useTemplate: true } | { permissions: ITenantPermissions });

export interface IApplyEmployeePermissionsResult {
  updated: number;
  unchanged: number;
  skipped: { employeeId: string; name: string; reason: PermissionLock }[];
  permissions: ITenantPermissions;
}

export const LOCK_LABELS: Record<PermissionLock, string> = { owner: "Dueño · todos", self: "Tú" };

/** dataExtra de la lista con un valor seguro si no viene. */
export const employeePermissionsExtra = (dataExtra: unknown): IEmployeePermissionsExtra => ({
  withoutUser: Number((dataExtra as Partial<IEmployeePermissionsExtra> | undefined)?.withoutUser) || 0,
});

const FIELD_LEVEL: Record<"visible" | FieldRestriction, number> = { visible: 0, readonly: 1, hidden: 2 };

/**
 * De los valores del editor a lo que se manda: solo las secciones que puede leer (la que no va = sin acceso), sin
 * acciones si no lee, solo las acciones de flujo quitadas y ningún campo más abierto que como lo tiene quien hace el
 * cambio (el back lo rechazaría con 403).
 */
export function toRhPermissionsInput(
  values: ITenantPermissions,
  actor: Pick<ITenantUser, "role" | "permissions">,
): ITenantPermissions {
  const result: ITenantPermissions = {};
  for (const [key, access] of Object.entries(values)) {
    if (!access?.read) continue;
    const fields: Record<string, FieldRestriction> = { ...(access.fields ?? {}) };
    for (const [field, restriction] of Object.entries(moduleAccess(actor, key).fields)) {
      if (FIELD_LEVEL[fields[field] ?? "visible"] < FIELD_LEVEL[restriction]) fields[field] = restriction;
    }
    const operations = Object.fromEntries(Object.entries(access.operations ?? {}).filter(([, allowed]) => !allowed));
    result[key] = { read: true, create: !!access.create, update: !!access.update, delete: !!access.delete, fields, operations };
  }
  return result;
}

const ACTION_NAMES = { create: "crear", update: "editar", delete: "eliminar" } as const;

/** Para el detalle de "N secciones": cada sección que ve, con lo que además puede hacer (crear, editar, eliminar). */
export function readableSectionList(permissions: ITenantPermissions, catalog: IPermissionModule[]) {
  return catalog
    .filter((section) => permissions[section.key]?.read)
    // CONSTANCIAS OCULTAS
    .filter((section) => section.key !== CERTIFICATES_PERMISSION)
    .map((section) => {
      const access = permissions[section.key];
      const actions = (Object.keys(ACTION_NAMES) as (keyof typeof ACTION_NAMES)[])
        .filter((action) => access[action])
        .map((action) => ACTION_NAMES[action]);
      return { key: section.key, label: section.label, actions };
    });
}
