import { inventoryDocumentHref } from "@/lib/inventory/routes";
import type { IVisit } from "./interface";

export const LOGISTICS_PATH = "/app/sales/logistics";
export const LOGISTICS_PERMISSION = "sales-logistics";
export const visitHref = (id: string) => `${LOGISTICS_PATH}?id=${encodeURIComponent(id)}`;
/** Documento del que salió la visita. */
export const visitSourceHref = (source: NonNullable<IVisit["source"]>) =>
  source.kind === "shipment" ? `/app/sales/shipments?id=${encodeURIComponent(source.id)}` : inventoryDocumentHref(source.id);
/** Hoy en México (YYYY-MM-DD). */
export const todayMx = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });
/** Suma días a una fecha YYYY-MM-DD. */
export const addDays = (day: string, count: number) => new Date(new Date(`${day}T00:00:00Z`).getTime() + count * 86_400_000).toISOString().slice(0, 10);
