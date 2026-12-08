import type {
  ICompanyModuleAssigned,
  ICompanyModuleChild,
} from "@/lib/companyModules/interface";
import type { IMenuItem } from "@/lib/menu/interface";

// Los módulos tienen la misma forma que en el admin: se reusan esos tipos
export type { ICompanyModuleAssigned, ICompanyModuleChild };

/** Permiso de un campo: oculto o de solo lectura (sin entrada = visible y editable). */
export type FieldRestriction = "hidden" | "readonly";

/** Lo que un usuario puede hacer en un módulo contratado. Sin read el módulo no aparece. */
export interface IModuleAccess {
  read: boolean;
  create: boolean;
  update: boolean;
  delete: boolean;
  fields: Record<string, FieldRestriction>;
}

/** Permisos por clave de módulo. El dueño no los usa: tiene todo. */
export type ITenantPermissions = Record<string, IModuleAccess>;

export interface ITenantUser {
  id: string;
  email: string;
  name: string;
  role: "owner" | "user";
  active: boolean;
  // true mientras tenga la contraseña temporal que le puso el admin
  mustChangePassword: boolean;
  // Cuándo vence la temporal (después ya no entra); null si no es temporal o no vence
  temporaryPasswordExpiresAt: string | null;
  // Ya pospuso el cambio las veces permitidas: no opera hasta cambiarla (el back responde 428)
  mustChangePasswordNow: boolean;
  // Cuántas veces más puede posponer el cambio después de esta sesión
  passwordPostponesLeft: number;
  passwordChangedAt: string | null;
  lastLoginAt: string | null;
  position: string | null;
  phone: string | null;
  // Con el módulo Sucursales: dónde trabaja y la de por defecto (el dueño trabaja en todas)
  branchIds: string[];
  defaultBranchId: string | null;
  permissions: ITenantPermissions;
  createdAt: string;
  updatedAt: string;
}

/** Sucursal en la que puede trabajar el usuario de la sesión. */
export interface ISessionBranch {
  id: string;
  name: string;
  code: string;
  isMain: boolean;
}

export interface ITenantCompany {
  id: string;
  tenant: string;
  nameCompany: string;
}

export interface ITenantMe {
  user: ITenantUser;
  company: ITenantCompany;
  modules: ICompanyModuleAssigned[];
  // Vacío sin el módulo Sucursales. currentBranchId: la sucursal en la que está trabajando
  branches: ISessionBranch[];
  currentBranchId: string | null;
}

// Con tenant siempre llega token. companies es del login general, que todavía no se usa
export interface ITenantLoginResponse {
  token?: string;
  user?: ITenantUser;
  company?: ITenantCompany;
  companies?: { tenant: string; nameCompany: string }[];
}

// Lo único del usuario que el login regresa al navegador: decide si se pide cambiar la temporal
export interface ITenantLoginUser {
  id: string;
  name: string;
  mustChangePassword: boolean;
  mustChangePasswordNow: boolean;
  passwordPostponesLeft: number;
  temporaryPasswordExpiresAt: string | null;
}

// El back ya filtra y ordena los módulos: solo se cambia la forma para reusar el menú lateral
export const toMenuItems = (modules: ICompanyModuleAssigned[]): IMenuItem[] =>
  modules.map((module) => ({
    id: module.key,
    className: module.className,
    href: module.href,
    span: module.span,
    defaultActiveKey: module.defaultActiveKey,
    eventKey: module.eventKey,
    active: module.active,
    permission: null,
    children: (module.children ?? []).map((child) => ({
      ...child,
      permission: null,
      children: [],
    })),
  }));
