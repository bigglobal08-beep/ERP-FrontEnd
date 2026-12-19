import type { FieldRestriction, IModuleAccess, ITenantPermissions, ITenantUser } from "@/lib/tenantAuth/interface";

export type { FieldRestriction, IModuleAccess, ITenantPermissions, ITenantUser };

/**
 * Sección con permisos propios de un módulo contratado (GET /tenant/users/permissions-catalog): un módulo puede
 * tener varias, una por submenú (Productos: productos, unidades de medida e impuestos).
 */
export interface IPermissionModule {
  // Clave en user.permissions
  key: string;
  // Módulo contratado al que pertenece
  module: string;
  label: string;
  // Ruta de su submenú
  href: string;
  // Qué significa cada acción en el módulo; delete null = no aplica
  actions: { read: string; create: string | null; update: string; delete: string | null };
  // Acciones de flujo de sus documentos (confirmar, aplicar...), cada una ligada a una acción base
  // group view = botones de la lista (qué puede crear); flow = botones del documento (confirmar, aplicar...)
  operations?: { key: string; label: string; description: string; action: "create" | "update" | "delete"; group: "view" | "flow" }[];
  // Todos los campos de su formulario. required: si se restringe, el usuario ya no puede crear ahí
  fields: { key: string; label: string; required?: boolean }[];
}

/** Almacén elegible como permitido de un usuario (GET /tenant/users/warehouse-options). */
export interface IUserWarehouseOption {
  id: string;
  name: string;
  code: string;
  branchId: string;
  active: boolean;
}

/** Body de alta y edición de un usuario de la empresa. */
export interface TenantUserInput {
  name: string;
  email: string;
  position: string;
  phone: string;
  branchIds: string[];
  defaultBranchId: string | null;
  warehouseIds?: string[];
  active?: boolean;
  // Solo al dar de alta o al editar a otro usuario que no sea el dueño
  permissions?: ITenantPermissions;
}
