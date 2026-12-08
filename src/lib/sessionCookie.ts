// Separado de session.ts porque proxy.ts solo necesita los nombres
export const SESSION_COOKIE = "erp_admin_session";
// Sin atributo domain: queda solo en el subdominio de esa empresa
export const TENANT_SESSION_COOKIE = "erp_tenant_session";

// Sucursal actual del usuario de empresa (selector de la barra superior). No es secreta: el back revisa en cada
// petición que el usuario pueda trabajar en ella; si no, usa su sucursal por defecto.
export const CURRENT_BRANCH_COOKIE = "erp_branch";
