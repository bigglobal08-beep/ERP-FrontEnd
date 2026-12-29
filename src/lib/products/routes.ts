export const PRODUCTS_MODULE = "products";

// Rutas de Productos. Van en un módulo normal (no "use client"): las usan páginas de servidor y componentes
// de cliente. Exportadas desde un componente de cliente, en el servidor llegarían como función y no como texto.
// Lista, ficha y alta viven en la misma página (como Empresas)
export const PRODUCTS_PATH = "/app/products/products";
export const productHref = (id: string) => `${PRODUCTS_PATH}?id=${encodeURIComponent(id)}`;
export const newProductHref = `${PRODUCTS_PATH}?view_type=form`;

// Descargas del Excel (route handler que reenvía los bytes del API con la sesión)
export const PRODUCTS_DOWNLOAD_PATH = `${PRODUCTS_PATH}/download`;
export const productsTemplateHref = `${PRODUCTS_DOWNLOAD_PATH}?kind=template`;
// Filtros y orden de la lista que respeta la exportación (ids = solo los seleccionados)
export const PRODUCT_EXPORT_FILTERS = [
  "search",
  "active",
  "type",
  "tracking",
  "name",
  "sku",
  "barcode",
  "category",
  "brand",
  "family",
  "tag",
  "order",
  "ids",
] as const;
