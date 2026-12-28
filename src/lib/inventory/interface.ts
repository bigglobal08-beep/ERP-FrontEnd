import type { IDocumentRelation } from "@/lib/documents/relations";
export type ReservationPolicy = "on_confirm" | "on_delivery";
export type InitialLoadMethod = "excel" | "manual" | "count";

export const INITIAL_LOAD_METHODS: { value: InitialLoadMethod; label: string; hint: string }[] = [
  { value: "excel", label: "Excel de inventario inicial", hint: "Plantilla con revisión previa; todo o nada" },
  { value: "manual", label: "Captura en pantalla", hint: "Documento de carga inicial renglón por renglón" },
  { value: "count", label: "Conteo completo", hint: "El primer conteo genera la carga" },
];

/** Configuración de Inventario tal como la manda el back (GET /tenant/inventory/settings). */
export interface IInventorySettings {
  // Fijo: costo promedio por empresa (solo se informa)
  costingMethod: "average";
  costingScope: "company";
  reservationPolicy: ReservationPolicy;
  initialLoadMethods: InitialLoadMethod[];
  negativeStockApproverIds: string[];
  adjustmentApproverIds: string[];
  expiryAlertDays: number;
  // Almacenistas (Surtió / Recibió): puestos de empleados o de usuarios; vacío = todos
  stockKeeperPositionIds: string[];
  stockKeeperUserPositions: string[];
  // Traspasos sin existencia suficiente: opción propuesta y si se permite cerrar el faltante
  shortageDefault: "backorder" | "close";
  allowCloseShortage: boolean;
  // Recepción de traspasos: si se permite cerrar lo que no llegó como faltante (si no, sigue en tránsito)
  allowCloseReceiptShortage: boolean;
  updatedAt: string;
}

export type InventorySettingsInput = Pick<
  IInventorySettings,
  | "reservationPolicy"
  | "initialLoadMethods"
  | "negativeStockApproverIds"
  | "adjustmentApproverIds"
  | "expiryAlertDays"
  | "stockKeeperPositionIds"
  | "stockKeeperUserPositions"
  | "shortageDefault"
  | "allowCloseShortage"
  | "allowCloseReceiptShortage"
>;

export const RESERVATION_POLICIES: { value: ReservationPolicy; label: string; hint: string }[] = [
  { value: "on_confirm", label: "Al confirmar el pedido", hint: "La mercancía deja de estar disponible para otros pedidos desde que se confirma" },
  { value: "on_delivery", label: "Al surtir", hint: "Solo se descuenta cuando sale; dos pedidos pueden pedir la misma pieza" },
];

// ---- Existencias, documentos y kardex ----

export type ProductTracking = "none" | "lot" | "serial";
// Recepción de compra y devolución a proveedor las crea Compras (se aplican en un paso)
export type InventoryDocumentType =
  | "initial"
  | "consumption"
  | "adjustment"
  | "transfer"
  | "purchase_receipt"
  | "purchase_return"
  | "putaway"
  // Ventas: surtido (a Embarque, o de regreso si se rechaza) y salida por venta
  | "sale_pick"
  | "sale_exit"
  // Devolución de cliente (entra a Cuarentena) y entrega fallida (regresa a Embarque)
  | "sale_return"
  | "sale_failed";
export const PURCHASE_DOCUMENT_TYPES: InventoryDocumentType[] = ["purchase_receipt", "purchase_return"];
/** Ajuste: in = sobrante (entra), out = faltante (sale). */
export type LineDirection = "in" | "out";
// Ciclo base: borrador (sin folio) → confirmado (folio) → aplicado; cancelado conserva el folio
export type InventoryDocumentStatus = "draft" | "confirmed" | "pending" | "in_transit" | "done" | "cancelled";

/** Renglón de la bitácora de estados del documento. */
export interface IStatusChange {
  status: InventoryDocumentStatus;
  at: string;
  byName: string | null;
  note: string | null;
}
export type WarehouseUse = "general" | "supplier_consignment" | "customer_consignment" | "scrap" | "transit";

/** Producto para elegir y mostrar en Inventario (unidad base y trazabilidad). */
export interface IInventoryProduct {
  id: string;
  name: string;
  sku: string | null;
  tracking: ProductTracking;
  expiryTracking: boolean;
  uom: string | null;
  decimals: number;
  /** Ubicación fija por almacén (se propone al capturar). */
  fixedLocations: { warehouseId: string; locationId: string }[];
}

export interface IInventoryWarehouse {
  // Recibe traspasos de (vacío = de cualquiera)
  acceptsFromIds?: string[];
  id: string;
  name: string;
  code: string;
  type: WarehouseUse;
  branchId: string;
  branchName: string | null;
  usesLocations: boolean;
  active: boolean;
  /** ¿El usuario lo puede ver y operar? Los demás solo sirven como destino de un traspaso. */
  allowed?: boolean;
}

export interface IInventoryLocation {
  id: string;
  fullCode: string;
  name: string;
  /** Recepción / Embarque (de paso): no sirven como ubicación fija. */
  system: boolean;
  // storage, picking, receiving, shipping, quarantine (se acomoda solo en almacenaje y surtido)
  function?: string;
}

export interface IInventoryLine {
  id: string;
  direction: LineDirection | null;
  productId: string;
  product: IInventoryProduct | null;
  locationId: string | null;
  locationCode: string | null;
  lotName: string | null;
  expiryDate: string | null;
  serials: string[];
  quantity: number;
  unitCost: number | null;
  // Costo unitario con el que se aplicó (las salidas, al promedio vigente)
  postedUnitCost: number | null;
  // Envío parcial (backorder): lo pedido; quantity / serials es lo enviado
  requestedQuantity?: number | null;
  requestedSerials?: string[] | null;
  // Recibido parcialmente: lo enviado (quantity / serials es lo recibido)
  shippedQuantity?: number | null;
  shippedSerials?: string[] | null;
  // Compras: renglón de la orden, lo devuelto y la inspección en Cuarentena
  purchaseLineId?: string | null;
  // Partida del documento de origen (orden de compra o pedido): el # que hereda
  orderLineNumber?: number | null;
  // Devolución de cliente: motivo de la partida
  returnReason?: string | null;
  returnedQuantity?: number;
  inspection?: { pending: number; pendingSerials: string[]; released: number; rejected: number } | null;
  // Traspaso: ubicación en el almacén destino
  destLocationId: string | null;
  destLocationCode: string | null;
}

export interface IInventoryDocument {
  // Otros trámites ligados: devolución, nota de crédito, viaje... (RelationBadges)
  relations?: IDocumentRelation[];
  id: string;
  type: InventoryDocumentType;
  typeLabel: string;
  folio: string | null;
  branchId: string;
  branchName: string | null;
  warehouseId: string;
  warehouseName: string | null;
  warehouseCode: string | null;
  // Traspaso: destino y cuándo se recibió
  destWarehouseId: string | null;
  destWarehouseName: string | null;
  destWarehouseCode: string | null;
  destBranchName: string | null;
  receivedAt: string | null;
  // Traspaso entre sucursales: cuándo se envió (KPI)
  inTransitAt?: string | null;
  date: string;
  status: InventoryDocumentStatus;
  notes: string | null;
  source: InitialLoadMethod | null;
  // Consumo interno: motivo, quién pidió la autorización y, si se rechazó, por qué
  reason: string | null;
  requestedByName: string | null;
  requestedAt: string | null;
  rejectedByName: string | null;
  rejectionReason: string | null;
  appliedByName: string | null;
  confirmedByName: string | null;
  // Backorder: el traspaso original de este pendiente y los pendientes que dejó este
  backorderOf?: { id: string; folio: string | null; status: InventoryDocumentStatus } | null;
  backorders?: { id: string; folio: string | null; status: InventoryDocumentStatus; stage?: "send" | "receive" | null }[];
  // send = faltó existencia al enviar (Backorder); receive = no llegó al recibir (Por recibir)
  backorderStage?: "send" | "receive" | null;
  // Compras: orden, proveedor, tipo de cambio y (devolución) la recepción de la que sale
  purchaseOrderId?: string | null;
  purchaseFolio?: string | null;
  supplierName?: string | null;
  currency?: "MXN" | "USD" | null;
  exchangeRate?: number | null;
  receiptId?: string | null;
  fromInspection?: boolean;
  // Ventas: pedido, cliente y envío (surtido, salida, devolución de cliente y entrega fallida)
  saleOrderId?: string | null;
  saleFolio?: string | null;
  clientName?: string | null;
  shipmentId?: string | null;
  // Almacenistas: Surtió y Recibió (nombre en ese momento)
  picker?: { source: "employee" | "user"; id: string; name: string } | null;
  receiver?: { source: "employee" | "user"; id: string; name: string } | null;
  confirmedAt: string | null;
  statusHistory: IStatusChange[];
  // Solo en el detalle: el usuario de la sesión puede autorizarlo
  canApprove?: boolean;
  lineCount: number;
  // null: costos ocultos (Usuarios › Permisos)
  total: number | null;
  // Solo en el detalle
  lines?: IInventoryLine[];
  appliedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryDocumentInput {
  type?: InventoryDocumentType;
  warehouseId: string;
  destWarehouseId: string | null;
  date: string;
  notes: string | null;
  reason: string | null;
  lines: {
    id?: string;
    direction: LineDirection | null;
    productId: string;
    locationId: string | null;
    lotName: string | null;
    expiryDate: string | null;
    serials: string[];
    quantity: number;
    unitCost: number | null;
    destLocationId: string | null;
  }[];
}

export interface IStockRow {
  id: string;
  productId: string;
  product: IInventoryProduct | null;
  warehouseId: string;
  warehouseName: string | null;
  warehouseCode: string | null;
  available: boolean;
  // Función de la ubicación (receiving = por acomodar, quarantine = en Cuarentena)
  locationFunction?: string | null;
  // Mercancía nuestra: cuenta en el valor aunque no esté disponible (merma, consignación en cliente)
  valued: boolean;
  locationId: string | null;
  locationCode: string | null;
  lotId: string | null;
  lotKind: "lot" | "serial" | null;
  lotName: string | null;
  expiryDate: string | null;
  quantity: number;
  reserved: number;
  averageCost: number | null; // null: costos ocultos (Usuarios › Permisos)
}

/** Existencias por producto y almacén: a la mano, no disponible, apartado por pedidos y disponible para vender. */
export interface IStockProductRow {
  id: string;
  productId: string;
  product: IInventoryProduct | null;
  warehouseId: string;
  warehouseName: string | null;
  warehouseCode: string | null;
  // Almacén de uso General (vende); en los demás el disponible es 0
  sellable: boolean;
  onHand: number;
  // Recepción (por acomodar), Cuarentena o lote caducado
  notAvailable: number;
  reserved: number;
  available: number;
  averageCost: number | null;
  valued: boolean;
}

/** Pedido de venta que tiene apartado un producto en un almacén. */
export interface IStockReservation {
  orderId: string;
  folio: string;
  client: string;
  expectedDate: string | null;
  confirmedAt: string | null;
  reserved: number;
  // Surtido y en Embarque (aún no sale)
  inShipping: number;
}

export interface IKardexRow {
  id: string;
  // De dónde viene y a dónde va, con ubicación: "MA · A" → "CU · 1"; del otro lado de lo que no es traspaso, el tipo de documento
  origin: string | null;
  destination: string | null;
  date: string;
  folio: string;
  documentId: string;
  documentType: InventoryDocumentType;
  warehouseName: string | null;
  warehouseCode: string | null;
  locationCode: string | null;
  lotKind: "lot" | "serial" | null;
  lotName: string | null;
  quantity: number;
  unitCost: number | null;
  totalCost: number | null;
  valued: boolean;
  warehouseQuantityAfter: number;
  valuedQuantityAfter: number;
  averageCostAfter: number | null;
  createdAt: string;
}

export const DOCUMENT_STATUS_LABELS: Record<InventoryDocumentStatus, string> = {
  draft: "Borrador",
  confirmed: "Confirmado",
  pending: "Por autorizar",
  in_transit: "En tránsito",
  done: "Aplicado",
  cancelled: "Cancelado",
};
export const DOCUMENT_STATUS_BADGE: Record<InventoryDocumentStatus, string> = {
  draft: "badge-warning",
  confirmed: "badge-primary",
  pending: "badge-info",
  in_transit: "badge-secondary",
  done: "badge-success",
  cancelled: "badge-neutral",
};
/**
 * Pasos de la barra de estados según el tipo. Carga inicial y traspaso: Borrador → Confirmado → Aplicado (entre
 * sucursales con En tránsito antes de Aplicado). Consumo interno y ajuste: Borrador → Por autorizar → Aplicado.
 */
/** Acciones de flujo que el usuario de la sesión puede hacer en Inventario (permisos: operations de la sección). */
export interface InventoryOperations {
  // Vista: qué documentos puede crear
  createInitial: boolean;
  createTransfer: boolean;
  createAdjustment: boolean;
  createConsumption: boolean;
  startCount: boolean;
  // Flujo del documento
  confirm: boolean;
  apply: boolean;
  receive: boolean;
  revert: boolean;
  cancel: boolean;
  // Enviar lo disponible y cerrar el faltante sin pendiente
  closeShortage: boolean;
  // Al recibir: cerrar lo que no llegó como faltante (merma)
  closeReceiptShortage: boolean;
  // Acomodar lo que está en Recepción (Pendientes de acomodar)
  putaway: boolean;
  finishCount: boolean;
}

export function documentStatusSteps(type: InventoryDocumentType, interBranch = false): { value: InventoryDocumentStatus; label: string }[] {
  const keys: InventoryDocumentStatus[] =
    type === "consumption" || type === "adjustment"
      ? ["draft", "pending", "done"]
      : type === "transfer" && interBranch
        ? ["draft", "confirmed", "in_transit", "done"]
        : type === "purchase_receipt" ||
            type === "purchase_return" ||
            type === "putaway" ||
            type === "sale_pick" ||
            type === "sale_exit" ||
            type === "sale_return" ||
            type === "sale_failed"
          ? ["done"]
          : ["draft", "confirmed", "done"];
  return keys.map((value) => ({ value, label: DOCUMENT_STATUS_LABELS[value] }));
}

export const DOCUMENT_TYPE_LABELS: Record<InventoryDocumentType, string> = {
  initial: "Carga inicial",
  consumption: "Consumo interno",
  adjustment: "Ajuste",
  transfer: "Traspaso",
  purchase_receipt: "Recepción de compra",
  purchase_return: "Devolución a proveedor",
  putaway: "Acomodo",
  sale_pick: "Surtido de venta",
  sale_exit: "Salida por venta",
  sale_return: "Devolución de cliente",
  sale_failed: "Entrega fallida",
};
/** Tipos que se aplican con la autorización de un autorizador de ajustes. */
export const APPROVAL_DOCUMENT_TYPES: InventoryDocumentType[] = ["consumption", "adjustment"];
/** Usos cuya mercancía es nuestra: piden costo en las entradas (igual que el back). */
export const VALUED_WAREHOUSE_USES: WarehouseUse[] = ["general", "customer_consignment", "scrap", "transit"];

const money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", minimumFractionDigits: 2, maximumFractionDigits: 4 });
// null: el costo está oculto para el usuario
export const moneyText = (value: number | null) => (value === null ? "-" : money.format(value));
export const quantityText = (value: number, decimals = 0) =>
  new Intl.NumberFormat("es-MX", { minimumFractionDigits: 0, maximumFractionDigits: Math.max(decimals, 0) || 4 }).format(value);

// ---- Conteos ----

export type CountScope = "full" | "locations" | "products";
export type CountPurpose = "cycle" | "initial";
export type CountStatus = "counting" | "done" | "cancelled";

export interface ICountLine {
  id: string;
  productId: string;
  product: IInventoryProduct | null;
  locationId: string | null;
  locationCode: string | null;
  lotName: string | null;
  expiryDate: string | null;
  expected: number;
  counted: number | null;
  unitCost: number | null;
  added: boolean;
}

export interface IInventoryCount {
  id: string;
  folio: string;
  branchName: string | null;
  warehouseId: string;
  warehouseName: string | null;
  warehouseCode: string | null;
  usesLocations: boolean;
  date: string;
  scope: CountScope;
  locationIds: string[];
  productIds: string[];
  purpose: CountPurpose;
  status: CountStatus;
  notes: string | null;
  lineCount: number;
  countedCount: number;
  differenceCount: number;
  resultDocumentId: string | null;
  lines?: ICountLine[];
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export const COUNT_SCOPES: { value: CountScope; label: string; hint: string }[] = [
  { value: "full", label: "Todo el almacén", hint: "Conteo completo" },
  { value: "locations", label: "Algunas ubicaciones", hint: "Conteo cíclico por zona, pasillo o rack (con sus ubicaciones internas)" },
  { value: "products", label: "Algunos productos", hint: "Conteo cíclico de productos elegidos" },
];
export const COUNT_STATUS_LABELS: Record<CountStatus, string> = { counting: "Contando", done: "Terminado", cancelled: "Cancelado" };
export const COUNT_STATUS_BADGE: Record<CountStatus, string> = { counting: "badge-info", done: "badge-success", cancelled: "badge-neutral" };

/** Renglón de Pendientes de acomodar: lo que está en la ubicación de Recepción de un almacén. */
export interface IPendingPutaway {
  quantId: string;
  warehouseId: string;
  warehouseCode: string;
  warehouseName: string;
  branchId: string;
  locationId: string;
  locationCode: string;
  productId: string;
  product: { sku: string | null; name: string; tracking: string } | null;
  lotKind: "lot" | "serial" | null;
  lotName: string | null;
  expiryDate: string | null;
  quantity: number;
  // Documentos con los que llegó lo que hay en Recepción (y su orden de compra), el más antiguo primero; since = desde
  // cuándo espera lo más antiguo
  sources: { documentId: string; folio: string; type: InventoryDocumentType; purchaseFolio: string | null; quantity: number }[];
  since: string | null;
  // Sugerida: la ubicación fija del producto o donde ya hay existencia
  suggestedLocationId: string | null;
  suggestedReason: "fixed" | "stock" | null;
  // Ya tiene ubicación fija en ese almacén: al acomodar no se ofrece guardarla
  hasFixed: boolean;
}

export interface PutawayInput {
  warehouseId: string;
  pickerId?: string;
  notes?: string | null;
  lines: {
    productId: string;
    lotName?: string | null;
    serials?: string[];
    quantity: number;
    fromLocationId: string;
    toLocationId: string;
    setFixed?: boolean;
  }[];
}
