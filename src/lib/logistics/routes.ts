import { inventoryDocumentHref } from "@/lib/inventory/routes";
import { purchaseHref } from "@/lib/purchases/routes";
import { shipmentHref } from "@/lib/sales/routes";
import type { IVisit } from "./interface";

export const LOGISTICS_PATH = "/app/sales/logistics";
export const LOGISTICS_PERMISSION = "sales-logistics";
/** Mis entregas: lo que ve y cierra el chofer. */
export const MY_DELIVERIES_PATH = "/app/sales/my-deliveries";
export const DRIVER_PERMISSION = "sales-driver";
export const visitHref = (id: string) => `${LOGISTICS_PATH}?id=${encodeURIComponent(id)}`;
/** Documento del que salió la visita. */
export function visitSourceHref({ kind, id }: NonNullable<IVisit["source"]>): string {
  if (kind === "transfer") return inventoryDocumentHref(id);
  if (kind === "purchase") return purchaseHref(id, "confirmed");
  return shipmentHref(id);
}
/** Hoy en México (YYYY-MM-DD). */
export const todayMx = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });
/** Suma días a una fecha YYYY-MM-DD. */
export const addDays = (day: string, count: number) => new Date(new Date(`${day}T00:00:00Z`).getTime() + count * 86_400_000).toISOString().slice(0, 10);
