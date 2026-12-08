// Rutas de Sucursales. Módulo normal (no "use client"): las usan páginas de servidor y componentes de cliente
export const BRANCHES_PATH = "/app/branches/branches";
export const branchHref = (id: string) => `${BRANCHES_PATH}?id=${encodeURIComponent(id)}`;
export const newBranchHref = `${BRANCHES_PATH}?view_type=form`;
/** Clave del módulo en el admin. */
export const BRANCHES_MODULE = "branches-tenants";
