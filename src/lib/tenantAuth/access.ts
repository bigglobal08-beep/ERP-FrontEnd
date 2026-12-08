import type { IModuleAccess, ITenantUser } from "./interface";

export const FULL_ACCESS: IModuleAccess = { read: true, create: true, update: true, delete: true, fields: {} };
export const NO_ACCESS: IModuleAccess = { read: false, create: false, update: false, delete: false, fields: {} };

/**
 * Qué puede hacer el usuario de la sesión en un módulo (mismas reglas que helpers/access.ts del back, que es quien
 * decide): el dueño todo; los demás lo que tengan asignado, y sin read nada más.
 */
export function moduleAccess(user: Pick<ITenantUser, "role" | "permissions">, moduleKey: string): IModuleAccess {
  if (user.role === "owner") return FULL_ACCESS;
  const access = user.permissions?.[moduleKey];
  if (!access?.read) return NO_ACCESS;
  return { ...NO_ACCESS, ...access, fields: access.fields ?? {} };
}
