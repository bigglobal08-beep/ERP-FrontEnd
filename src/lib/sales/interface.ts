import type { IDocumentRelation } from "@/lib/documents/relations";
import type { IDocumentEmail } from "@/lib/invoices/interface";
// Ventas (módulo contratable sale-sale; requiere Inventario y Clientes). Cotización y pedido de venta son el mismo
// documento en distintos estados: dos vistas (Cotizaciones y Pedidos). La entrega va aparte (deliveryStatus).
import type { IStatusChange } from "@/lib/inventory/interface";
import { lineAmounts, purchaseMoney, type IPurchaseTaxOption } from "@/lib/purchases/interface";

export type SaleStatus = "draft" | "sent" | "confirmed" | "partial_invoiced" | "invoiced" | "cancelled";
export type SaleDeliveryStatus = "pending" | "partial" | "delivered";
export type ShippingKind = "counter" | "pickup" | "own_delivery" | "carrier";

export const SALE_STATUS_LABELS: Record<SaleStatus, string> = {
  draft: "Borrador",
  sent: "Enviada",
  confirmed: "Confirmado",
  partial_invoiced: "Facturado parcial",
  invoiced: "Facturado",
  cancelled: "Cancelado",
};

export const SALE_STATUS_BADGE: Record<SaleStatus, string> = {
  draft: "badge-ghost",
  sent: "badge-info",
  confirmed: "badge-primary",
  partial_invoiced: "badge-warning",
  invoiced: "badge-success",
  cancelled: "badge-neutral",
};

export const SALE_DELIVERY_LABELS: Record<SaleDeliveryStatus, string> = { pending: "Por entregar", partial: "Entregado parcial", delivered: "Entregado" };

/** Etapa de almacén del pedido (la calcula el back de sus envíos y del surtido en curso). */
export type SaleWarehouseStage = "to_pick" | "picking" | "picked" | "checked" | "ready" | "shipped" | "partial_delivered" | "delivered";
export const SALE_STAGE_LABELS: Record<SaleWarehouseStage, string> = {
  to_pick: "Por surtir",
  picking: "Surtiendo",
  picked: "Surtido · por revisar",
  checked: "Revisado",
  ready: "Listo para recoger",
  shipped: "En ruta",
  partial_delivered: "Entregado parcial",
  delivered: "Entregado",
};
export const SALE_STAGE_BADGE: Record<SaleWarehouseStage, string> = {
  to_pick: "badge-warning",
  picking: "badge-info",
  picked: "badge-info",
  checked: "badge-primary",
  ready: "badge-accent",
  shipped: "badge-accent",
  partial_delivered: "badge-info",
  delivered: "badge-success",
};
export const SALE_DELIVERY_BADGE: Record<SaleDeliveryStatus, string> = { pending: "badge-warning", partial: "badge-info", delivered: "badge-success" };

export const SHIPPING_KIND_LABELS: Record<ShippingKind, string> = {
  counter: "Mostrador (se entrega al momento)",
  pickup: "El cliente recoge",
  own_delivery: "Entrega propia (pide dirección)",
  carrier: "Paquetería (pide dirección)",
};
export const needsAddress = (kind: ShippingKind | null | undefined) => kind === "own_delivery" || kind === "carrier";

/** Barra de estados: cotización (borrador → enviada) y pedido (confirmado → facturado parcial → facturado). */
export const SALE_STEPS = [
  { value: "draft", label: "Borrador" },
  { value: "sent", label: "Enviada" },
  { value: "confirmed", label: "Confirmado" },
  { value: "partial_invoiced", label: "Facturado parcial" },
  { value: "invoiced", label: "Facturado" },
];

export const isSaleQuotation = (status: SaleStatus) => status === "draft" || status === "sent";

export interface IProductPriceOption {
  name: string;
  fixedPrice: number;
  minQty: number;
  /** Moneda del precio en el catálogo (MXN por omisión). */
  currency?: "MXN" | "USD";
}

export interface ISaleLine {
  id: string;
  // Número de partida (fijo desde que se confirma el pedido)
  number: number;
  productId: string;
  product: { id: string; sku: string | null; name: string; tracking: "none" | "lot" | "serial"; pricelist: IProductPriceOption[] } | null;
  description: string;
  quantity: number;
  // null = precio libre
  priceListName: string | null;
  // Precio de la lista del cliente para esa cantidad (referencia)
  listPrice: number | null;
  unitPrice: number;
  discount: number;
  taxIds: string[];
  taxes: { taxId: string; name: string; kind: "transfer" | "withholding"; amount: number }[];
  subtotal: number;
  taxTotal: number;
  total: number;
  priceAuthorizedBy: string | null;
  discountAuthorizedBy: string | null;
  reservedQuantity: number;
  // Surtido (en envíos vivos o terminados) y lo que ya salió del almacén
  pickedQuantity: number;
  exitedQuantity: number;
  deliveredQuantity: number;
  returnedQuantity: number;
  invoicedQuantity: number;
  // Servicio: no pasa por el almacén; realizado = listo para facturar
  isService: boolean;
  serviceDoneAt: string | null;
  serviceDoneByName: string | null;
}

export interface ISaleDeliveryAddress {
  id: string;
  alias: string;
  address: {
    street: string;
    exteriorNumber?: string | null;
    interiorNumber?: string | null;
    neighborhood?: string | null;
    city?: string | null;
    state?: string | null;
    zipCode?: string | null;
  };
  receiver: string | null;
  phone: string | null;
}

export interface ISaleOrder {
  // Otros trámites ligados: devolución, nota de crédito, viaje... (RelationBadges)
  relations?: IDocumentRelation[];
  emails?: IDocumentEmail[];
  id: string;
  folio: string;
  branchId: string;
  branchName: string | null;
  warehouseId: string;
  warehouseCode: string | null;
  warehouseName: string | null;
  client: { id: string; code: string; name: string; rfc: string | null };
  // Vendedor asignado al cliente (solo lectura) y quién atendió (por defecto, el de la sesión)
  salespersonId: string | null;
  salespersonName: string | null;
  attendedById: string | null;
  attendedByName: string | null;
  priceList: string | null;
  currency: "MXN" | "USD";
  // Pesos por dólar (1 en MXN)
  exchangeRate: number;
  date: string;
  validUntil: string | null;
  expired: boolean;
  expectedDate: string | null;
  clientReference: string | null;
  notes: string | null;
  creditDays: number;
  paymentForm: string | null;
  paymentMethod: "PUE" | "PPD" | null;
  cfdiUse: string | null;
  /** Venta de mostrador sin factura: entra en la factura global a público en general. */
  noInvoice: boolean;
  shippingMethod: { id: string; name: string; kind: ShippingKind } | null;
  deliveryAddress: ISaleDeliveryAddress | null;
  status: SaleStatus;
  deliveryStatus: SaleDeliveryStatus | null;
  subtotal: number;
  taxTotal: number;
  total: number;
  creditRelease: { byName: string | null; at: string; exposure: number; creditLimit: number } | null;
  closeReason: string | null;
  lineCount: number;
  deliveredRatio: number;
  backorder: boolean;
  // Etapa de almacén y si aún quedan partidas sin surtir
  warehouseStage: SaleWarehouseStage | null;
  moreToPick: boolean;
  // Unidades pendientes de surtir
  toPick: number;
  // Servicios por realizar
  pendingServices: number;
  hasReturns: boolean;
  hasFreePrices: boolean;
  sentAt: string | null;
  confirmedAt: string | null;
  invoicedAt: string | null;
  cancelledAt: string | null;
  createdByName: string | null;
  statusHistory: IStatusChange[];
  lines?: ISaleLine[];
  createdAt: string;
  updatedAt: string;
}

export interface SaleOrderInput {
  clientId: string;
  warehouseId: string;
  attendedById?: string | null;
  priceList?: string | null;
  currency?: "MXN" | "USD";
  exchangeRate?: number | null;
  date: string;
  validUntil?: string | null;
  expectedDate?: string | null;
  clientReference?: string | null;
  notes?: string | null;
  creditDays?: number;
  paymentForm?: string | null;
  paymentMethod?: "PUE" | "PPD" | null;
  cfdiUse?: string | null;
  noInvoice?: boolean;
  shippingMethodId?: string | null;
  deliveryAddressId?: string | null;
  lines: { id?: string; productId: string; quantity: number; priceListName?: string | null; unitPrice?: number | null; discount?: number; taxIds?: string[] }[];
}

export interface IShippingMethod {
  id: string;
  name: string;
  kind: ShippingKind;
  active: boolean;
  isDefault: boolean;
}

export interface ISaleSettings {
  quotationValidityDays: number;
  // Revisión del surtido: puede revisar quien surtió
  allowSameChecker: boolean;
  maxDiscount: number;
  defaultPriceList: string | null;
  // Un cliente sin lista de precios no se cotiza ni se le vende
  requireClientPriceList: boolean;
  shippingMethods: IShippingMethod[];
  // Venta de servicios: cuándo se facturan y a qué renglones van las retenciones del cliente
  servicesEnabled: boolean;
  serviceInvoicing: "on_confirm" | "on_done";
  clientWithholdingsOn: "services" | "all";
  // Motivos de devolución de cliente: uno por partida devuelta
  returnReasons: IReturnReason[];
  // Mis entregas: qué se le exige al chofer, y correo al cliente cuando su pedido sale a ruta
  deliveryPhotoRequired: boolean;
  deliverySignatureRequired: boolean;
  notifyClientOnRoute: boolean;
  updatedAt: string;
}

export interface IReturnReason {
  id: string;
  name: string;
  active: boolean;
}

// Opciones de los selectores (GET /tenant/sales/options/*)
export interface ISaleClientOption {
  id: string;
  code: string;
  name: string;
  tradeName: string | null;
  rfc: string | null;
  priceList: string | null;
  creditDays: number;
  creditLimit: number | null;
  paymentForm: string | null;
  paymentMethod: "PUE" | "PPD" | null;
  cfdiUse: string | null;
  salespersonId: string | null;
  salespersonName: string | null;
  shippingMethodId: string | null;
  // Retenciones del cliente (se agregan a los renglones nuevos: servicios o todos, según Configuración de Ventas)
  withholdingTaxIds: string[];
  deliveryAddresses: (ISaleDeliveryAddress & { isDefault: boolean })[];
}
export interface ISaleProductOption {
  id: string;
  sku: string | null;
  name: string;
  tracking: "none" | "lot" | "serial";
  type: "good" | "service";
  saleTaxIds: string[];
  pricelist: IProductPriceOption[];
  // Disponible en el almacén del pedido (null = sin almacén)
  available: number | null;
}
export interface ISaleWarehouseOption {
  id: string;
  code: string;
  name: string;
  branchId: string;
  salesDefault: boolean;
}
export type ISaleTaxOption = IPurchaseTaxOption;

/** Acciones de Usuarios › Permisos de Ventas (el back también las exige). */
export interface SaleOperations {
  /** El PDF lleva precios y descuentos: pide verlos. */
  pdf: boolean;
  email: boolean;
  createQuotation: boolean;
  send: boolean;
  confirm: boolean;
  revert: boolean;
  cancel: boolean;
  authorizePrice: boolean;
  authorizeDiscount: boolean;
  releaseCredit: boolean;
  completeServices: boolean;
}

/** Uso de CFDI cuando el cliente no tiene uno: G03 Gastos en general (igual que el back). */
export const DEFAULT_CFDI_USE = "G03";

export const saleMoney = (value: number) => purchaseMoney(value, "MXN");
export const saleLineAmounts = lineAmounts;

/** Precio de una lista para una cantidad: el de ese nombre con la mayor cantidad mínima cumplida (igual que el back). */
export function priceFor(pricelist: IProductPriceOption[], name: string | null | undefined, quantity: number): IProductPriceOption | null {
  if (!name) return null;
  const key = name.trim().toLowerCase();
  return pricelist.filter((price) => price.name.trim().toLowerCase() === key && price.minQty <= quantity).sort((a, b) => b.minQty - a.minQty)[0] ?? null;
}

/** Precios que aplican a una cantidad: uno por nombre. */
export function applicablePrices(pricelist: IProductPriceOption[], quantity: number): IProductPriceOption[] {
  const names = [...new Set(pricelist.map((price) => price.name.trim()))];
  return names.map((name) => priceFor(pricelist, name, quantity)).filter(Boolean) as IProductPriceOption[];
}

/** Días contra la fecha de entrega comprometida (pedidos por surtir). */
export function saleDeliveryCounter(
  order: Pick<ISaleOrder, "status" | "expectedDate" | "deliveryStatus">,
): { text: string; tone: "normal" | "warning" | "error" } | null {
  if (!order.expectedDate || order.status === "cancelled" || isSaleQuotation(order.status) || order.deliveryStatus === "delivered") return null;
  const day = (value: string) => Date.UTC(Number(value.slice(0, 4)), Number(value.slice(5, 7)) - 1, Number(value.slice(8, 10)));
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });
  const plural = (n: number) => `${n} ${n === 1 ? "día" : "días"}`;
  const diff = Math.round((day(order.expectedDate) - day(today)) / 86_400_000);
  if (diff === 0) return { text: "Hoy", tone: "warning" };
  return diff > 0 ? { text: `Faltan ${plural(diff)}`, tone: "normal" } : { text: `Atrasado ${plural(-diff)}`, tone: "error" };
}

// ---------------------------------------------------------------- Surtido y envíos

export type ShipmentStatus = "picked" | "checked" | "ready" | "shipped" | "delivered" | "rejected";

export const SHIPMENT_STATUS_LABELS: Record<ShipmentStatus, string> = {
  picked: "Surtido",
  checked: "Revisado",
  ready: "Por entregar",
  shipped: "Embarcado · por entregar",
  delivered: "Entregado",
  rejected: "Rechazado",
};

export const SHIPMENT_STATUS_BADGE: Record<ShipmentStatus, string> = {
  picked: "badge-info",
  checked: "badge-primary",
  ready: "badge-warning",
  shipped: "badge-warning",
  delivered: "badge-success",
  rejected: "badge-error",
};

/** Nombre corto de cada etapa para la barra (Embarcado en vez de "Embarcado · por entregar"). */
export const SHIPMENT_STEP_LABELS: Record<ShipmentStatus, string> = {
  picked: "Surtido",
  checked: "Revisión",
  ready: "Por entregar",
  shipped: "Embarque",
  delivered: "Entregado",
  rejected: "Rechazado",
};

export interface IShipment {
  // Otros trámites ligados: devolución, nota de crédito, viaje... (RelationBadges)
  relations?: IDocumentRelation[];
  id: string;
  folio: string;
  orderId: string;
  orderFolio: string;
  branchId: string;
  warehouseId: string;
  client: { id: string; code: string; name: string };
  shippingMethod: { id: string; name: string; kind: ShippingKind } | null;
  deliveryAddress: ISaleDeliveryAddress | null;
  status: ShipmentStatus;
  // Etapas según la forma de envío y en cuál sale del almacén
  steps: ShipmentStatus[];
  exitsAt: ShipmentStatus;
  lines: {
    id: string;
    saleLineId: string;
    // Partida del pedido que surte
    lineNumber: number | null;
    productId: string;
    sku: string | null;
    description: string;
    quantity: number;
    fromLocation: string | null;
    lotName: string | null;
    serials: string[];
    // Devuelto por el cliente
    returnedQuantity: number;
    returnedSerials: string[];
  }[];
  // Entregas fallidas (regresó a Embarque y volvió a Revisado) y devoluciones del cliente
  failedDeliveries: {
    at: string;
    keeper: string;
    reason: string;
    shippedAt: string | null;
    shippedBy: string | null;
    driver: string | null;
    carrier: string | null;
    trackingNumber: string | null;
    returnDocumentId: string;
  }[];
  returnIds: string[];
  pickedBy: string | null;
  checkedBy: string | null;
  readyBy: string | null;
  shippedBy: string | null;
  deliveredBy: string | null;
  rejectedBy: string | null;
  pickedById: string | null;
  pickedAt: string | null;
  checkedAt: string | null;
  readyAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  rejectedAt: string | null;
  driver: string | null;
  vehicle: string | null;
  carrier: string | null;
  trackingNumber: string | null;
  receivedByName: string | null;
  rejectReason: string | null;
  notes: string | null;
  pickDocumentId: string | null;
  exitDocumentId: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Surtido en curso: almacenista que tomó (o al que asignaron) el pedido y lo palomeado. */
export interface IPickingState {
  keeperId: string;
  keeperName: string;
  takenAt: string;
  assigned?: boolean;
  lines: { saleLineId: string; quantity: number; fromLocationId?: string | null; lotName?: string | null; serials?: string[] }[];
}

export interface IToPickOrder {
  orderId: string;
  folio: string;
  client: string;
  attendedByName: string | null;
  picking: IPickingState | null;
  warehouseId: string;
  shippingMethod: { id: string; name: string; kind: ShippingKind } | null;
  expectedDate: string | null;
  confirmedAt: string | null;
  lines: {
    saleLineId: string;
    lineNumber: number;
    productId: string;
    sku: string | null;
    name: string;
    tracking: "none" | "lot" | "serial";
    pending: number;
    reserved: number;
  }[];
}

export interface IPickSource {
  locationId: string | null;
  locationCode: string | null;
  lotName: string | null;
  serial: string | null;
  expiryDate: string | null;
  quantity: number;
  fixed: boolean;
}

export interface IPickSources {
  usesLocations: boolean;
  picking: { keeperId: string; keeperName: string; takenAt: string } | null;
  lines: {
    saleLineId: string;
    lineNumber: number;
    productId: string;
    sku: string | null;
    name: string;
    tracking: "none" | "lot" | "serial";
    pending: number;
    sources: IPickSource[];
    // Palomeado en el surtido en curso
    checked: { quantity: number; fromLocationId: string | null; lotName: string | null; serials: string[] } | null;
  }[];
}

export interface PickLineInput {
  saleLineId: string;
  quantity: number;
  fromLocationId?: string | null;
  lotName?: string | null;
  serials?: string[];
}

/** Sin pickerId ni lines: termina el surtido en curso con lo palomeado. */
export interface PickInput {
  pickerId?: string | null;
  notes?: string | null;
  lines?: PickLineInput[];
}

export interface IStockKeeperOption {
  id: string;
  name: string;
  source: "employee" | "user";
  position: string | null;
}

/** Acciones de Usuarios › Permisos de Surtido y envíos. */
/** Evento de la bitácora del pedido (auditoría). */
export type SaleAuditKind = "order" | "picking" | "shipment" | "failed" | "rejected" | "delivered" | "return";
export interface ISaleAuditEvent {
  at: string;
  kind: SaleAuditKind;
  title: string;
  detail: string | null;
  byName: string | null;
  shipmentId: string | null;
  shipmentFolio: string | null;
  documentId: string | null;
}

export interface ShipmentOperations {
  pick: boolean;
  // Asignar o reasignar el pedido a un almacenista
  assign: boolean;
  check: boolean;
  ready: boolean;
  ship: boolean;
  deliver: boolean;
  // No entregado (regresa a Embarque), devolución de cliente e inspección de lo devuelto
  fail: boolean;
  createReturn: boolean;
  inspect: boolean;
  // Pedir a Logística recoger con el cliente lo que va a devolver
  requestPickup: boolean;
}
