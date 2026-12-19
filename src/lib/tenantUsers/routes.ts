// Rutas de Usuarios de la empresa (módulo users-for-tenants). Módulo normal (no "use client")
export const TENANT_USERS_PATH = "/app/users/users";
export const tenantUserHref = (id: string) => `${TENANT_USERS_PATH}?id=${encodeURIComponent(id)}`;
export const newTenantUserHref = `${TENANT_USERS_PATH}?view_type=form`;
/** Clave del módulo en el admin. */
export const TENANT_USERS_MODULE = "users-for-tenants";

/** Alta de un usuario copiando puesto, sucursales, almacenes y permisos de otro. */
export const copyTenantUserHref = (id: string) => `${newTenantUserHref}&copy=${encodeURIComponent(id)}`;
