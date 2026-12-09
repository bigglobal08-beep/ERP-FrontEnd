// Rutas de Clientes (módulo contratable catalog-clients). Módulo normal (no "use client"): lo usan páginas de servidor
// y componentes de cliente. Lista, ficha y alta viven en la misma página.
export const CLIENTS_MODULE = "catalog-clients";
export const CLIENTS_PATH = "/app/clients/clients";
export const clientHref = (id: string) => `${CLIENTS_PATH}?id=${encodeURIComponent(id)}`;
export const newClientHref = `${CLIENTS_PATH}?view_type=form`;

// Descargas del Excel (route handler que reenvía los bytes del API con la sesión)
export const CLIENTS_DOWNLOAD_PATH = `${CLIENTS_PATH}/download`;
export const clientsTemplateHref = `${CLIENTS_DOWNLOAD_PATH}?kind=template`;
// Filtros y orden de la lista que respeta la exportación (ids = solo los seleccionados)
export const CLIENT_EXPORT_FILTERS = [
  "search",
  "active",
  "credit",
  "salespersonId",
  "code",
  "name",
  "tradeName",
  "rfc",
  "activity",
  "tag",
  "priceList",
  "city",
  "order",
  "ids",
] as const;
