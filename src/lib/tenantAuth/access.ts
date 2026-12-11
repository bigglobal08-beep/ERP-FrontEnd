import type { IModuleAccess, ITenantUser } from "./interface";

export const FULL_ACCESS: IModuleAccess = { read: true, create: true, update: true, delete: true, fields: {}, operations: {} };
export const NO_ACCESS: IModuleAccess = { read: false, create: false, update: false, delete: false, fields: {}, operations: {} };

/**
 * Qué puede hacer el usuario de la sesión en un módulo (mismas reglas que helpers/access.ts del back, que es quien
 * decide): el dueño todo; los demás lo que tengan asignado, y sin read nada más.
 */
export function moduleAccess(user: Pick<ITenantUser, "role" | "permissions">, moduleKey: string): IModuleAccess {
  if (user.role === "owner") return FULL_ACCESS;
  const access = user.permissions?.[moduleKey];
  if (!access?.read) return NO_ACCESS;
  return { ...NO_ACCESS, ...access, fields: access.fields ?? {}, operations: access.operations ?? {} };
}

/**
 * Acción de flujo (confirmar, aplicar, cancelar...): la tiene quien tiene su acción base y no se la quitaron
 * (mismas reglas que canOperate del back). action: la acción base que pide en el catálogo.
 */
export function canOperate(access: IModuleAccess, operation: string, action: "create" | "update" | "delete"): boolean {
  return access.read && access[action] && access.operations?.[operation] !== false;
}
