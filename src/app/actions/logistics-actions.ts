"use server";

import { apiRequest, pathId, runAction } from "@/lib/api";
import type { IDriverDay, ILogisticsIndicators, ILogisticsOptions, IVisit, IVisitBoard, IVisitDetail, VisitAction, VisitChannel, VisitInput, MileageInput, TrailKind } from "@/lib/logistics/interface";

// Logística (sección sales-logistics de Ventas). Mover un envío aquí también cambia Surtido y envíos: se revalida Ventas
const API = "/tenant/sales/logistics";
const revalidate = { path: "/tenant/app/sales", type: "layout" } as const;

export async function fetchVisitBoard(query: { date?: string; channel?: VisitChannel; branchId?: string; driverId?: string; search?: string }) {
  return runAction(() => apiRequest<IVisitBoard>("GET", `${API}/board`, { query }));
}
export async function fetchVisitCounts(branchId?: string) {
  return runAction(() => apiRequest<Record<VisitChannel, number>>("GET", `${API}/counts`, { query: { branchId } }));
}
export async function fetchLogisticsIndicators(query: { dateFrom: string; dateTo: string; branchId?: string; channel?: VisitChannel }) {
  return runAction(() => apiRequest<ILogisticsIndicators>("GET", `${API}/indicators`, { query }));
}
export async function fetchDriverLog(query: { dateFrom: string; dateTo: string; branchId?: string }) {
  return runAction(() => apiRequest<IDriverDay[]>("GET", `${API}/driver-log`, { query }));
}
export async function saveMileage(body: MileageInput & { date: string; driver: string }) {
  return runAction(() => apiRequest<null>("PUT", `${API}/mileage`, { body }), revalidate);
}
const TRAIL_PATHS: Record<TrailKind, string> = { order: "/tenant/sales/orders", shipment: "/tenant/sales/shipments", purchase: "/tenant/purchases/orders" };
/** Recorrido de Logística de un documento: basta poder ver el documento. */
export async function fetchLogisticsTrail(kind: TrailKind, id: string) {
  return runAction(() => apiRequest<IVisitDetail[]>("GET", `${TRAIL_PATHS[kind]}/${pathId(id)}/logistics`));
}
export async function fetchLogisticsOptions(branchId?: string) {
  return runAction(() => apiRequest<ILogisticsOptions>("GET", `${API}/options`, { query: { branchId } }));
}
export async function fetchVisits(query: Record<string, string | number | boolean | undefined>) {
  return runAction(() => apiRequest<IVisit[]>("GET", `${API}/visits`, { query }));
}
export async function findVisit(id: string) {
  return runAction(() => apiRequest<IVisitDetail>("GET", `${API}/visits/${pathId(id)}`));
}
export async function createVisit(body: VisitInput) {
  return runAction(() => apiRequest<IVisitDetail>("POST", `${API}/visits`, { body: { ...body } }), revalidate);
}
export async function updateVisit(id: string, body: VisitInput) {
  return runAction(() => apiRequest<IVisitDetail>("PATCH", `${API}/visits/${pathId(id)}`, { body: { ...body } }), revalidate);
}
export async function moveVisit(id: string, action: VisitAction, body: Record<string, string | null> = {}) {
  return runAction(() => apiRequest<IVisitDetail>("POST", `${API}/visits/${pathId(id)}/${action}`, { body }), revalidate);
}
