// Rutas de Impuestos. Módulo normal (no "use client"): las usan páginas de servidor y componentes de cliente
export const TAXES_PATH = "/app/products/taxes";
export const taxHref = (id: string) => `${TAXES_PATH}?id=${encodeURIComponent(id)}`;
export const newTaxHref = `${TAXES_PATH}?view_type=form`;
