// Rutas de Productos. Van en un módulo normal (no "use client"): las usan páginas de servidor y componentes
// de cliente. Exportadas desde un componente de cliente, en el servidor llegarían como función y no como texto.
// Lista, ficha y alta viven en la misma página (como Empresas)
export const PRODUCTS_PATH = "/app/products/products";
export const productHref = (id: string) => `${PRODUCTS_PATH}?id=${encodeURIComponent(id)}`;
export const newProductHref = `${PRODUCTS_PATH}?view_type=form`;
