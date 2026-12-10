// Rutas de Inventario: vive dentro del módulo Sucursales (branches-tenants). Módulo normal (no "use client")
export const INVENTORY_MODULE = "branches-tenants";
/** La configuración es la pestaña Inventario de la Configuración de Sucursales. */
export const INVENTORY_SETTINGS_PATH = "/app/branches/settings";
/** Sección de permisos de la configuración. */
export const INVENTORY_SETTINGS_PERMISSION = "inventory-settings";

/** Pantalla de Inventario: pestañas Existencias y Documentos; la ficha de un documento con ?id=. */
export const INVENTORY_PATH = "/app/branches/inventory";
export const INVENTORY_PERMISSION = "inventory-operations";
export type InventoryTab = "stock" | "documents" | "counts";
export const inventoryTabHref = (tab: InventoryTab) => `${INVENTORY_PATH}?tab=${tab}`;
export const inventoryCountHref = (id: string) => `${INVENTORY_PATH}?tab=counts&id=${encodeURIComponent(id)}`;
export const newInventoryCountHref = `${INVENTORY_PATH}?tab=counts&view_type=form`;
export const inventoryDocumentHref = (id: string) => `${INVENTORY_PATH}?tab=documents&id=${encodeURIComponent(id)}`;
export const newInventoryDocumentHref = (type: "initial" | "consumption" | "adjustment" | "transfer" = "initial") => `${INVENTORY_PATH}?tab=documents&view_type=form&type=${type}`;

/** Plantilla de carga inicial por Excel (route handler que reenvía el .xlsx del API). */
export const initialLoadTemplateHref = `${INVENTORY_PATH}/initial-load/template`;
