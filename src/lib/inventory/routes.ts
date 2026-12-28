// Rutas de Inventario: módulo contratable propio (catalog-inventory) que requiere Sucursales. Módulo normal (no "use client")
export const INVENTORY_MODULE = "catalog-inventory";
/** Inventario necesita los dos módulos contratados. */
// Solo el módulo propio: los que requiere los garantiza el contrato (el back lo valida). modules trae lo que el usuario
// puede ver, y pedir aquí los demás dejaba fuera a quien no tiene permiso de Clientes o Sucursales.
export const INVENTORY_REQUIRED_MODULES = [INVENTORY_MODULE];
/** Configuración del módulo Inventario. */
export const INVENTORY_SETTINGS_PATH = "/app/inventory/settings";
/** Sección de permisos de la configuración. */
export const INVENTORY_SETTINGS_PERMISSION = "inventory-settings";

/** Pantalla de Inventario: pestañas Existencias y Documentos; la ficha de un documento con ?id=. */
export const INVENTORY_PATH = "/app/inventory/stock";
export const INVENTORY_PERMISSION = "inventory-operations";
export type InventoryTab = "stock" | "documents" | "counts" | "putaway";
export const inventoryTabHref = (tab: InventoryTab) => `${INVENTORY_PATH}?tab=${tab}`;
export const inventoryCountHref = (id: string) => `${INVENTORY_PATH}?tab=counts&id=${encodeURIComponent(id)}`;
export const newInventoryCountHref = `${INVENTORY_PATH}?tab=counts&view_type=form`;
export const inventoryDocumentHref = (id: string) => `${INVENTORY_PATH}?tab=documents&id=${encodeURIComponent(id)}`;
export const newInventoryDocumentHref = (type: "initial" | "consumption" | "adjustment" | "transfer" = "initial") =>
  `${INVENTORY_PATH}?tab=documents&view_type=form&type=${type}`;

/** Plantilla de carga inicial por Excel (route handler que reenvía el .xlsx del API). */
export const initialLoadTemplateHref = `${INVENTORY_PATH}/initial-load/template`;

/**
 * Filtro "Sucursal" de las listas de Inventario: por defecto la sucursal actual del selector; "all" = todas las
 * sucursales del usuario. null sin el módulo de Sucursales (sin sucursales en la sesión).
 */
export function branchFilterGroup(branches: { id: string; name: string }[], currentBranchId: string | null) {
  if (!branches.length) return null;
  return {
    key: "branchId",
    label: "Sucursal",
    defaultValue: currentBranchId ?? undefined,
    options: [...branches.map((branch) => ({ value: branch.id, label: branch.name })), { value: "all", label: "Todas mis sucursales" }],
  };
}
