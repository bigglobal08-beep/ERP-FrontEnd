import type {
  ICompanyModuleAssigned,
  ICompanyModuleChild,
} from "@/lib/companyModules/interface";
import type { IMenuItem } from "@/lib/menu/interface";

// Los módulos tienen la misma forma que en el admin: se reusan esos tipos
export type { ICompanyModuleAssigned, ICompanyModuleChild };

export interface ITenantUser {
  id: string;
  email: string;
  name: string;
  role: "owner" | "user";
  active: boolean;
  // true mientras tenga la contraseña temporal que le puso el admin
  mustChangePassword: boolean;
  passwordChangedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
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
