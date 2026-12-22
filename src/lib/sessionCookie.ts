// Separado de session.ts porque proxy.ts solo necesita los nombres
export const SESSION_COOKIE = "erp_admin_session";
// Sin atributo domain: queda solo en el subdominio de esa empresa
export const TENANT_SESSION_COOKIE = "erp_tenant_session";

// Sucursal actual del usuario de empresa (selector de la barra superior). No es secreta: el back revisa en cada
// petición que el usuario pueda trabajar en ella; si no, usa su sucursal por defecto.
export const CURRENT_BRANCH_COOKIE = "erp_branch";

/** Header que pone proxy.ts con la ruta visible de la empresa (/app/...?filtros) para regresar después del login. */
export const VISIBLE_PATH_HEADER = "x-erp-path";

/** Solo se regresa a pantallas de la app: nunca a otro sitio, a /auth ni a una descarga (PDF, XML, Excel). */
export const safeNextPath = (value: string | null | undefined): string | null =>
  value && /^\/app(\/|\?|$)/.test(value) && !/\/(download|pdf|xml|excel|nomipaq|template|preview|vouchers|attendance-bonus|fixed-bonuses\/[^/?]+)(\?|$)/.test(value) ? value : null;
