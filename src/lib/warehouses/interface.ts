import type { IAddress } from "@/schemas/address.schema";

/** Uso del almacén (lista fija). "transit" lo crea el sistema: no se elige ni se lista. */
export type WarehouseType = "general" | "supplier_consignment" | "customer_consignment" | "scrap" | "transit";

/** Almacén tal como lo manda el back (GET /tenant/warehouses). */
export interface IWarehouse {
  id: string;
  branchId: string;
  branchName: string | null;
  branchCode: string | null;
  name: string;
  code: string;
  type: WarehouseType;
  address: IAddress | null;
  responsibleUserId: string | null;
  // Con ubicaciones internas (pestaña Ubicaciones); al activarlo el back crea Recepción y Embarque
  usesLocations: boolean;
  // Recibe traspasos de: almacenes que le pueden mandar; vacío = de cualquiera
  acceptsFromIds: string[];
  // Almacén de ventas de su sucursal (uno por sucursal; lo proponen los pedidos de venta)
  salesDefault?: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  // Solo en el detalle
  deletable?: { allowed: boolean; reason: string | null };
}

/** Body de alta y edición (address null = sin domicilio). */
export interface WarehouseInput {
  branchId: string;
  name: string;
  code: string;
  type: Exclude<WarehouseType, "transit">;
  address: IAddress | null;
  responsibleUserId: string | null;
  usesLocations: boolean;
  acceptsFromIds: string[];
  salesDefault: boolean;
  active: boolean;
}

/** Usos que se eligen (tránsito lo administra el sistema). */
export const WAREHOUSE_TYPES: { value: Exclude<WarehouseType, "transit">; label: string; hint: string }[] = [
  { value: "general", label: "General", hint: "Se compra, se vende y se surte; es la existencia disponible" },
  { value: "supplier_consignment", label: "Consignación de proveedor", hint: "Mercancía del proveedor con nosotros; al venderse genera la compra" },
  { value: "customer_consignment", label: "Consignación en cliente", hint: "Mercancía nuestra en la planta del cliente; se factura al consumirse" },
  { value: "scrap", label: "Merma", hint: "Dañado, caducado, garantías y devoluciones; sepáralos con ubicaciones internas" },
];

export const warehouseTypeLabel = (type: WarehouseType) =>
  type === "transit" ? "En tránsito" : (WAREHOUSE_TYPES.find((item) => item.value === type)?.label ?? type);

/** Sucursal para elegir en el almacén (GET /tenant/warehouses/branches). */
export interface IWarehouseBranch {
  id: string;
  name: string;
  code: string;
  active: boolean;
  address: IAddress | null;
}

// ---- Ubicaciones ----

export type LocationFunction = "storage" | "picking" | "receiving" | "shipping" | "quarantine";
export type LocationCondition = "none" | "humidity" | "gas" | "flammable" | "heavy";
export type SystemLocationKey = "receiving" | "shipping";

/** Ubicación tal como la manda el back (lista plana; el árbol se arma con parentId). */
export interface ILocation {
  id: string;
  warehouseId: string;
  parentId: string | null;
  depth: number;
  code: string;
  fullCode: string;
  name: string;
  barcode: string | null;
  function: LocationFunction;
  condition: LocationCondition;
  pickSequence: number | null;
  active: boolean;
  systemKey: SystemLocationKey | null;
  createdAt: string;
  updatedAt: string;
}

/** Body de alta y edición de una ubicación. */
export interface LocationInput {
  parentId: string | null;
  code: string;
  name: string;
  barcode: string | null;
  function: LocationFunction;
  condition: LocationCondition;
  pickSequence: number | null;
  active: boolean;
}

/** Niveles del árbol (mismo tope que el back). */
export const MAX_LOCATION_DEPTH = 6;

export const LOCATION_FUNCTIONS: { value: LocationFunction; label: string; hint: string }[] = [
  { value: "storage", label: "Almacenaje", hint: "Donde se guarda la mercancía" },
  { value: "picking", label: "Surtido", hint: "De donde se toma para surtir pedidos" },
  { value: "receiving", label: "Recepción", hint: "Donde llega la mercancía antes de acomodarse" },
  { value: "shipping", label: "Embarque", hint: "Donde se prepara para salir" },
  { value: "quarantine", label: "Cuarentena", hint: "En revisión: no se surte de ahí" },
];

export const LOCATION_CONDITIONS: { value: LocationCondition; label: string; hint: string }[] = [
  { value: "none", label: "Ninguna", hint: "Sin cuidado especial" },
  { value: "humidity", label: "Humedad controlada", hint: "Ej. horno de electrodos" },
  { value: "gas", label: "Gas comprimido", hint: "Cilindros" },
  { value: "flammable", label: "Inflamable", hint: "Solventes, gases combustibles" },
  { value: "heavy", label: "Carga pesada", hint: "Rack o piso para peso alto" },
];

export const locationFunctionLabel = (value: LocationFunction) => LOCATION_FUNCTIONS.find((item) => item.value === value)?.label ?? value;
export const locationConditionLabel = (value: LocationCondition) => LOCATION_CONDITIONS.find((item) => item.value === value)?.label ?? value;
