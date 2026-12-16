import type { IInventoryLocation } from "./interface";

/** Ubicación con existencia de un producto en el almacén destino (GET .../stock-locations). */
export interface IStockLocation {
  productId: string;
  locationId: string;
  lotName: string | null;
  quantity: number;
}

/**
 * Ubicación destino sugerida para un renglón de traspaso:
 *   1) la ubicación fija del producto en ese almacén;
 *   2) donde ya tiene existencia (con lote: primero las del mismo lote), la de más existencia;
 *   3) Recepción (REC), que existe en todo almacén con ubicaciones.
 * except: la ubicación de origen en un reacomodo (no se sugiere la misma).
 */
export function suggestDestLocation(args: {
  productId: string;
  lotName?: string | null;
  fixedLocationId?: string | null;
  stock: IStockLocation[];
  locations: IInventoryLocation[];
  except?: string | null;
}): string | null {
  const valid = (id: string | null | undefined) => !!id && id !== args.except && args.locations.some((location) => location.id === id);
  if (valid(args.fixedLocationId)) return args.fixedLocationId!;
  const rows = args.stock.filter((row) => row.productId === args.productId && valid(row.locationId));
  const sameLot = args.lotName ? rows.filter((row) => row.lotName === args.lotName) : [];
  const best = [...(sameLot.length ? sameLot : rows)].sort((a, b) => b.quantity - a.quantity)[0];
  if (best) return best.locationId;
  const reception = args.locations.find((location) => location.system && location.fullCode === "REC") ?? args.locations.find((location) => location.system);
  return reception && reception.id !== args.except ? reception.id : null;
}

/** Opciones de la ubicación destino: sugeridas primero (fija y con existencia, con la cantidad), luego las demás. */
export function destLocationOptions(locations: IInventoryLocation[], productId: string | null, stock: IStockLocation[], fixedLocationId?: string | null) {
  const quantities = new Map<string, number>();
  for (const row of stock) if (row.productId === productId) quantities.set(row.locationId, (quantities.get(row.locationId) ?? 0) + row.quantity);
  const rank = (location: IInventoryLocation) => (location.id === fixedLocationId ? 0 : quantities.has(location.id) ? 1 : 2);
  return [...locations]
    .sort((a, b) => rank(a) - rank(b) || (quantities.get(b.id) ?? 0) - (quantities.get(a.id) ?? 0))
    .map((location) => {
      const notes = [
        location.id === fixedLocationId ? "Fija" : "",
        quantities.has(location.id) ? `${quantities.get(location.id)} en existencia` : "",
        location.name,
      ].filter(Boolean);
      return { value: location.id, label: location.fullCode, hint: notes.join(" · ") };
    });
}
