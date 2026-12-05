// Rutas de Unidades de medida. Módulo normal (no "use client") por la misma razón que lib/products/routes.ts
export const UOMS_PATH = "/app/products/uom";
export const uomHref = (id: string) => `${UOMS_PATH}?id=${encodeURIComponent(id)}`;
export const newUomHref = `${UOMS_PATH}?view_type=form`;
