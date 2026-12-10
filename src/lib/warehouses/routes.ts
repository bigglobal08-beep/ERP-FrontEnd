// Rutas de Almacenes (dentro del módulo Sucursales). Módulo normal (no "use client"): las usan páginas de servidor
// y componentes de cliente
export const WAREHOUSES_PATH = "/app/branches/warehouses";
export const warehouseHref = (id: string) => `${WAREHOUSES_PATH}?id=${encodeURIComponent(id)}`;
/** Alta; con branchId el almacén nace ligado a esa sucursal (desde la ficha de la sucursal). */
export const newWarehouseHref = (branchId?: string) =>
  `${WAREHOUSES_PATH}?view_type=form${branchId ? `&branch_id=${encodeURIComponent(branchId)}` : ""}`;
/** Sección de permisos de Almacenes. */
export const WAREHOUSES_PERMISSION = "branches-warehouses";

/** Descargas de ubicaciones (plantilla y exportación) de un almacén. */
const LOCATIONS_DOWNLOAD_PATH = `${WAREHOUSES_PATH}/locations/download`;
export const locationsDownloadHref = (warehouseId: string, kind: "template" | "export") =>
  `${LOCATIONS_DOWNLOAD_PATH}?kind=${kind}&warehouseId=${encodeURIComponent(warehouseId)}`;
