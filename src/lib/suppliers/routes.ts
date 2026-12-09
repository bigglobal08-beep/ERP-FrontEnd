// Rutas de Proveedores (módulo contratable catalog-suppliers). Lista, ficha y alta viven en la misma página.
export const SUPPLIERS_MODULE = "catalog-suppliers";
export const SUPPLIERS_PATH = "/app/suppliers/suppliers";
export const supplierHref = (id: string) => `${SUPPLIERS_PATH}?id=${encodeURIComponent(id)}`;
export const newSupplierHref = `${SUPPLIERS_PATH}?view_type=form`;

export const SUPPLIERS_DOWNLOAD_PATH = `${SUPPLIERS_PATH}/download`;
export const suppliersTemplateHref = `${SUPPLIERS_DOWNLOAD_PATH}?kind=template`;
// Filtros y orden de la lista que respeta la exportación (ids = solo los seleccionados)
export const SUPPLIER_EXPORT_FILTERS = [
  "search",
  "active",
  "credit",
  "origin",
  "currency",
  "buyerId",
  "code",
  "name",
  "tradeName",
  "rfc",
  "activity",
  "tag",
  "city",
  "order",
  "ids",
] as const;
