import type { FleetKind } from "./interface";

export const FLEET_MODULE = "fleet";
export const FLEET_REQUIRED_MODULES = ["branches-tenants", FLEET_MODULE];
export const FLEET_SETTINGS_PERMISSION = "fleet-settings";
export const FLEET_SETTINGS_PATH = "/app/fleet/settings";
export const FLEET_DOWNLOAD_PATH = "/app/fleet/download";

export const FLEET_PATHS: Record<FleetKind, string> = {
  vehicles: "/app/fleet/vehicles",
  trailers: "/app/fleet/trailers",
  drivers: "/app/fleet/drivers",
};
// Vehículos y remolques comparten permiso
export const FLEET_PERMISSIONS: Record<FleetKind, string> = { vehicles: "fleet-vehicles", trailers: "fleet-vehicles", drivers: "fleet-drivers" };
export const FLEET_TEXTS: Record<FleetKind, { title: string; one: string; many: string; empty: string }> = {
  vehicles: { title: "Vehículos", one: "Vehículo", many: "vehículos", empty: "Sin vehículos." },
  trailers: { title: "Remolques", one: "Remolque", many: "remolques", empty: "Sin remolques." },
  drivers: { title: "Choferes", one: "Chofer", many: "choferes", empty: "Sin choferes." },
};

export const fleetHref = (kind: FleetKind, id: string) => `${FLEET_PATHS[kind]}?id=${encodeURIComponent(id)}`;
export const newFleetHref = (kind: FleetKind) => `${FLEET_PATHS[kind]}?view_type=form`;
export const fleetTemplateHref = (kind: FleetKind) => `${FLEET_DOWNLOAD_PATH}?entity=${kind}&kind=template`;

/** Filtros de la lista que se reenvían al exportar. */
export const FLEET_EXPORT_FILTERS = ["search", "status", "branchId", "expiring", "vehicleConfig", "ownership", "external", "order"];
