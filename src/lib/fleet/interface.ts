// Flota: vehículos, remolques y choferes (lo esencial para la Carta Porte). La flota es compartida; branchId solo dice
// a qué sucursal pertenece cada uno.

import type { IWaybillSettings } from "./trips";

export type FleetKind = "vehicles" | "trailers" | "drivers";
export type FleetStatus = "active" | "maintenance" | "suspended" | "retired";
export type ExpiryState = "ok" | "soon" | "expired";

export const FLEET_STATUS_LABELS: Record<FleetStatus, string> = { active: "Activo", maintenance: "En taller", suspended: "Suspendido", retired: "Baja" };
export const FLEET_STATUS_BADGE: Record<FleetStatus, string> = {
  active: "badge-success",
  maintenance: "badge-warning",
  suspended: "badge-warning",
  retired: "badge-ghost",
};
export const EXPIRY_BADGE: Record<ExpiryState, string> = { ok: "badge-success", soon: "badge-warning", expired: "badge-error" };
export const EXPIRY_LABELS: Record<ExpiryState, string> = { ok: "Vigente", soon: "Vence pronto", expired: "Vencido" };

export interface IFleetBase {
  id: string;
  code: string;
  status: FleetStatus;
  branchId: string;
  branchName: string | null;
  notes: string | null;
  nextExpiry: string | null;
  expiries: { label: string; date: string; state: ExpiryState }[];
  expiryState: ExpiryState;
  // Lo que le falta para emitir la Carta Porte (datos o documentos vencidos)
  cartaPorteReady: boolean;
  cartaPorteMissing: string[];
  retireReason?: string | null;
  statusHistory: { status: FleetStatus; at: string; note: string | null }[];
  maintenanceAt?: string | null;
  suspendedAt?: string | null;
  retiredAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IVehicle extends IFleetBase {
  description: string;
  brand: string | null;
  model: string | null;
  year: number | null;
  color: string | null;
  vin: string | null;
  plate: string;
  vehicleConfig: string | null;
  grossWeight: number | null;
  permitType: string | null;
  permitNumber: string | null;
  insurer: string | null;
  policyNumber: string | null;
  policyExpires: string | null;
  cargoInsurer: string | null;
  cargoPolicyNumber: string | null;
  environmentalInsurer: string | null;
  environmentalPolicyNumber: string | null;
  verificationExpires: string | null;
  ownership: "own" | "leased";
  lessorRfc: string | null;
  lessorName: string | null;
  capacityKg: number | null;
  capacityM3: number | null;
  defaultDriverId: string | null;
  defaultDriverName: string | null;
  defaultTrailerIds: string[];
  defaultTrailers: { id: string; label: string }[];
}

export interface ITrailer extends IFleetBase {
  description: string;
  subtype: string | null;
  plate: string;
  brand: string | null;
  year: number | null;
}

export interface IDriver extends IFleetBase {
  name: string;
  rfc: string | null;
  licenseNumber: string | null;
  licenseType: string | null;
  licenseExpires: string | null;
  phone: string | null;
  email?: string | null;
  external: boolean;
  /** Usuario del ERP con el que entra a Mis entregas (Logística). */
  userId?: string | null;
  userName?: string | null;
}

/** Usuario que se puede ligar a un chofer; driver = el que ya lo tiene. */
export interface IDriverUser {
  id: string;
  name: string;
  email: string;
  driver: { id: string; name: string } | null;
}

export type IFleetRecord = IVehicle | ITrailer | IDriver;

export interface IFleetOption {
  id: string;
  code: string;
  label: string;
  status: FleetStatus;
}

export interface IFleetCatalogs {
  vehicleConfigs: { value: string; label: string; trailer: "no" | "yes" | "optional" }[];
  trailerSubtypes: { value: string; label: string }[];
  permitTypes: { value: string; label: string }[];
  licenseTypes: { value: string; label: string }[];
}

export interface IFleetSettings {
  expiryWarningDays: number;
  expiredPolicy: "block" | "warn";
  autoCode: boolean;
  prefixes: Record<FleetKind, string>;
  /** Carta Porte (submódulo premium); waybillContracted = la empresa tiene Viajes o Cartas Porte. */
  waybill: IWaybillSettings;
  waybillContracted?: boolean;
  updatedAt: string | null;
}

/** Nombre corto de un registro (para títulos y mensajes). */
export const fleetTitle = (kind: FleetKind, record: IFleetRecord) =>
  kind === "drivers" ? (record as IDriver).name : `${(record as IVehicle | ITrailer).description} · ${(record as IVehicle | ITrailer).plate}`;
