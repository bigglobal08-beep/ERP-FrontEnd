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
