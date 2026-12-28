import type { IFilledEmailTemplate } from "@/lib/emailTemplates/interface";
// Viajes de Flota (submódulo premium de Carta Porte): juntan envíos de entrega propia y traspasos entre sucursales,
// con sus paradas, vehículo, chofer y remolques. Su carga se reparte en grupos: uno por Carta Porte.

export type TripStatus = "draft" | "confirmed" | "in_route" | "finished" | "cancelled";
export type WaybillGrouping = "single" | "zone" | "destination";
export type TripCargoSource = "shipment" | "transfer";
export type TripAction = "confirm" | "reopen" | "start" | "finish" | "cancel";

export const FLEET_TRIPS_PATH = "/app/fleet/trips";
export const FLEET_WAYBILLS_PATH = "/app/fleet/waybills";
export const FLEET_TRIPS_PERMISSION = "fleet-trips";
export const FLEET_WAYBILLS_PERMISSION = "fleet-waybills";

export const TRIP_STATUS_LABELS: Record<TripStatus, string> = {
  draft: "Borrador",
  confirmed: "Confirmado",
  in_route: "En ruta",
  finished: "Finalizado",
  cancelled: "Cancelado",
};
export const TRIP_STATUS_BADGE: Record<TripStatus, string> = {
  draft: "badge-ghost",
  confirmed: "badge-info",
  in_route: "badge-warning",
  finished: "badge-success",
  cancelled: "badge-neutral",
};
export const TRIP_STEPS = (["draft", "confirmed", "in_route", "finished"] as const).map((value) => ({ value, label: TRIP_STATUS_LABELS[value] }));

export const GROUPING_LABELS: Record<WaybillGrouping, string> = {
  single: "Una Carta Porte para todo el viaje",
  zone: "Una por zona",
  destination: "Una por destino (cliente o sucursal)",
};
export const SOURCE_LABELS: Record<TripCargoSource, string> = { shipment: "Envío", transfer: "Traspaso" };

export interface IAddress {
  street: string;
  exteriorNumber: string;
  interiorNumber: string | null;
  neighborhood: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
}

export interface ITripCargoLine {
  productId: string;
  description: string;
  quantity: number;
  unitWeightKg: number | null;
  satProductKey: string | null;
}

/** Envío o traspaso que se puede subir a un viaje. */
export interface IAvailableCargo {
  source: TripCargoSource;
  sourceId: string;
  folio: string;
  status: string;
  recipient: string;
  pickup: { id: string; name: string; warehouseId: string };
  delivery: { id: string; name: string; address: IAddress | null; zoneId: string | null };
  lines: ITripCargoLine[];
  totalWeightKg: number | null;
}

export interface ITripStop {
  id: string;
  kind: "pickup" | "delivery";
  sequence: number;
  warehouseId: string | null;
  branchId: string | null;
  clientId: string | null;
  name: string;
  rfc: string | null;
  address: IAddress | null;
  zoneId: string | null;
  zoneName: string | null;
  plannedAt: string | null;
  arrivedAt: string | null;
  departedAt: string | null;
  distanceKm: number | null;
  /** Peso a bordo al salir de la parada (null = falta peso en algún producto). */
  onBoardKg: number | null;
}

export interface ITripCargo {
  id: string;
  source: TripCargoSource;
  sourceId: string;
  folio: string;
  recipient: string;
  pickupStopId: string;
  deliveryStopId: string;
  group: string;
  groupLabel: string;
  totalWeightKg: number | null;
  lines: ITripCargoLine[];
}

export interface ITripIssue {
  level: "error" | "warning";
  field: string;
  message: string;
}

export interface ITrip {
  id: string;
  folio: string;
  status: TripStatus;
  branchId: string;
  branchName: string | null;
  plannedDate: string;
  grouping: WaybillGrouping;
  vehicleId: string | null;
  vehicleLabel: string | null;
  driverId: string | null;
  driverName: string | null;
  trailerIds: string[];
  stopCount: number;
  cargoCount: number;
  recipients: string[];
  groupCount: number;
  totalWeightKg: number | null;
  notes: string | null;
  cancelReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ITripDetail extends ITrip {
  stops: ITripStop[];
  cargo: ITripCargo[];
  groups: { id: string; label: string; cargoIds: string[]; waybill: IWaybill | null }[];
  resources: {
    vehicle: { id: string; code: string; plate: string; description: string; vehicleConfig: string | null; year: number | null; capacityKg: number | null };
    driver: { id: string; code: string; name: string; rfc: string | null; licenseNumber: string | null };
    trailers: { id: string; code: string; plate: string; subtype: string | null }[];
  } | null;
  issues: ITripIssue[];
  allowGroupingChange: boolean;
  statusHistory: { status: TripStatus; at: string; note: string | null }[];
  confirmedAt: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  cancelledAt: string | null;
}

export interface ITripInput {
  branchId: string;
  plannedDate: string;
  grouping: WaybillGrouping;
  vehicleId: string | null;
  driverId: string | null;
  trailerIds: string[];
  notes: string | null;
  cargo: { source: TripCargoSource; sourceId: string; group?: string | null }[];
  stops: { id: string; plannedAt?: string | null; distanceKm?: number | null }[];
}

export interface IFleetZone {
  id: string;
  name: string;
  states: string[];
  zipPrefixes: string[];
}

export interface IWaybillSettings {
  grouping: WaybillGrouping;
  allowGroupingChange: boolean;
  requireForDeliveries: boolean;
  requireForTransfers: boolean;
  missingPolicy: "block" | "warn";
  groupedCopyToClient: "deny" | "warn";
  requireActualTimes: boolean;
  capacityPolicy: "block" | "warn";
  series: string;
  tripPrefix: string;
  pdfToDriver: boolean;
  xmlToClient: boolean;
  zones: IFleetZone[];
}

export const tripHref = (id: string) => `${FLEET_TRIPS_PATH}?id=${encodeURIComponent(id)}`;
export const newTripHref = () => `${FLEET_TRIPS_PATH}?view_type=form`;
export const editTripHref = (id: string) => `${FLEET_TRIPS_PATH}?id=${encodeURIComponent(id)}&view_type=form`;

const kg = new Intl.NumberFormat("es-MX", { maximumFractionDigits: 1 });
export const formatKg = (value: number | null) => (value === null ? "Sin peso" : `${kg.format(value)} kg`);
export const formatDay = (value: string | null) =>
  value ? new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`)) : "-";
export const formatDateTime = (value: string | null) =>
  value ? new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" }).format(new Date(value)) : "-";
export const formatAddress = (address: IAddress | null) =>
  address
    ? [`${address.street} ${address.exteriorNumber}${address.interiorNumber ? ` int. ${address.interiorNumber}` : ""}`, address.neighborhood, `${address.city}, ${address.state}`, address.zipCode]
        .filter((part) => part && part.trim())
        .join(", ")
    : "Sin domicilio";

// ---- Cartas Porte (CFDI de traslado con complemento Carta Porte 3.1, una por grupo del viaje) ----

export type WaybillStatus = "stamping" | "stamped" | "failed" | "cancelled";
export const WAYBILL_STATUS_LABELS: Record<WaybillStatus, string> = { stamping: "Timbrando", stamped: "Timbrada", failed: "Falló", cancelled: "Cancelada" };
export const WAYBILL_STATUS_BADGE: Record<WaybillStatus, string> = {
  stamping: "badge-warning",
  stamped: "badge-success",
  failed: "badge-error",
  cancelled: "badge-neutral",
};
export const CANCEL_MOTIVES: Record<"01" | "02" | "03", string> = {
  "01": "01 · Con errores, con relación (se sustituye por otra)",
  "02": "02 · Con errores, sin relación",
  "03": "03 · No se llevó a cabo el traslado",
};

export interface IWaybill {
  id: string;
  tripId: string;
  tripFolio: string;
  branchId: string;
  group: string;
  groupLabel: string;
  cargo: { source: TripCargoSource; sourceId: string; folio: string }[];
  folio: string;
  idCcp: string;
  status: WaybillStatus;
  uuid: string | null;
  provider: "sw-sapien" | "simulated" | null;
  environment: string | null;
  stampedAt: string | null;
  lastError: string | null;
  /** El último intento quedó sin respuesta de SW: revisar en SW antes de reintentar. */
  uncertain: boolean;
  cancellation: { motive: string; substitution: string | null; satCode: string | null; at: string; by: string | null } | null;
  createdAt: string;
  updatedAt: string;
}

export interface IWaybillCheck {
  ready: boolean;
  problems: string[];
  warnings: string[];
}

export const waybillXmlHref = (id: string) => `${FLEET_WAYBILLS_PATH}/xml?id=${encodeURIComponent(id)}`;

export const waybillPdfHref = (id: string) => `${FLEET_WAYBILLS_PATH}/pdf?id=${encodeURIComponent(id)}`;
/** Alta de un viaje con una carga ya elegida (desde Envíos o Traspasos). */
export const newTripWithCargoHref = (source: TripCargoSource, id: string) => `${FLEET_TRIPS_PATH}?view_type=form&cargo=${source}:${encodeURIComponent(id)}`;

export interface IExitCoverage {
  required: boolean;
  covered: boolean;
  policy: "block" | "warn";
  waybill: { id: string; folio: string; uuid: string; simulated: boolean } | null;
  trip: { id: string; folio: string; status: TripStatus; driverName: string | null; vehicleLabel: string | null } | null;
}

export interface IWaybillEmailInfo {
  configured: boolean;
  templates: IFilledEmailTemplate[];
  driver: { name: string; email: string } | null;
  clients: string[];
  grouped: boolean;
  groupedCopyToClient: "deny" | "warn";
  includeXml: boolean;
}
