import type { ICompanyModuleAssigned, ICompanyModuleChild } from "@/lib/companyModules/interface";
import type { IMenuItem } from "@/lib/menu/interface";
import type { ThemePreference } from "@/lib/theme";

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
  // Acciones de flujo quitadas (false); las que no vienen las tiene si tiene su acción base
  operations?: Record<string, boolean>;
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
  // Almacenes permitidos dentro de sus sucursales; en una sucursal sin ninguno elegido, todos los de ella
  warehouseIds: string[];
  permissions: ITenantPermissions;
  createdAt: string;
  updatedAt: string;
  /** Foto de perfil: URL firmada de 1 hora, no guardarla. Las respuestas de crear y editar no la traen. */
  photoUrl?: string | null;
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

/** Roles del empleado, calculados en cada sesión (departamentos y aprobadores de la configuración). */
export interface IEmployeeRoles {
  leader: boolean;
  doh: boolean;
  leadersApprover: boolean;
  management: boolean;
  alternate: boolean;
}

/** El propio empleado en su sesión (login y /me). */
export interface IEmployeeSelf {
  id: string;
  employeeNumber: number;
  firstName: string;
  lastName: string;
  fullName: string;
  department: { id: string; name: string } | null;
  position: { id: string; name: string } | null;
  hireDate: string;
  hasPassword: boolean;
  roles: IEmployeeRoles;
}

/** user: usuario del ERP (entra con correo). employee: empleado sin usuario (entra con su número y NIP o contraseña). */
export type TenantProfile = "user" | "employee";

export interface ITenantMe {
  profile: TenantProfile;
  // null en sesiones de empleado
  user: ITenantUser | null;
  // Usuario: su empleado ligado (o null). Empleado: él mismo
  employee: IEmployeeSelf | null;
  // Empleado que todavía entra con su NIP: se le recomienda crear una contraseña
  suggestPassword: boolean;
  company: ITenantCompany;
  // Vacío en sesiones de empleado (sus pantallas llegan después)
  modules: ICompanyModuleAssigned[];
  // Vacío sin el módulo Sucursales. currentBranchId: la sucursal en la que está trabajando
  branches: ISessionBranch[];
  currentBranchId: string | null;
  /** Tema de la cuenta de la sesión (usuario o empleado); null = nunca lo ha elegido. Opcional mientras el back no lo mande. */
  theme?: ThemePreference | null;
  // Plantilla de Apariencia de la cuenta; null = nunca la ha elegido
  palette?: string | null;
  /** Foto de perfil de la cuenta (usuario o empleado): URL firmada de 1 hora, no guardarla. */
  photoUrl?: string | null;
}

/** Sesión de un usuario del ERP: las pantallas de los módulos solo se abren con ella. */
export type ITenantUserMe = ITenantMe & { profile: "user"; user: ITenantUser };

// Con tenant siempre llega token. companies es del login general, que todavía no se usa
export interface ITenantLoginResponse {
  token?: string;
  profile?: TenantProfile;
  user?: ITenantUser | null;
  employee?: IEmployeeSelf | null;
  suggestPassword?: boolean;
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

/** Lo que el login de empresa regresa al navegador (el token se queda en la cookie). */
export interface ITenantLoginResult {
  profile: TenantProfile;
  // Empleado que entró con su NIP
  suggestPassword: boolean;
  // Solo en profile "user": lo que pide el aviso de contraseña temporal
  user: ITenantLoginUser | null;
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
