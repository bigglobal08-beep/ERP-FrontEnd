"use server";

import type {
  IRollCall,
  IVisitor,
  IVisitorSuggestion,
  RollCallPersonInput,
  RollCallStatus,
  RollCallType,
  VisitorInput,
  VisitorStatus,
} from "@/lib/adminEmployees/visitors";
import { apiRequest, pathId, runAction } from "@/lib/api";

// Visitantes (admin-employees-visitors) y pase de lista de emergencia (admin-employees-roll-calls). El back valida
// módulo y permisos. Rutas reales en disco: el proxy reescribe /app hacia /tenant/app
const visitorsPage = { path: "/tenant/app/admin-employees/visitors", type: "page" } as const;
const rollCallsLayout = { path: "/tenant/app/admin-employees/roll-calls", type: "layout" } as const;
const VISITORS = "/tenant/admin-employees/visitors";
const ROLL_CALLS = "/tenant/admin-employees/roll-calls";

/** dataExtra.inside = cuántos siguen dentro. from/to por la fecha de entrada (AAAA-MM-DD). */
export async function fetchVisitors(args: {
  page?: number;
  limit?: number;
  status?: VisitorStatus;
  from?: string;
  to?: string;
  search?: string;
}) {
  return runAction(() => apiRequest<IVisitor[]>("GET", VISITORS, { query: args }));
}

/** Nombres (con su última empresa) o empresas de visitas anteriores. */
export async function fetchVisitorSuggestions(field: "name" | "company", search: string) {
  return runAction(() =>
    apiRequest<IVisitorSuggestion[]>("GET", `${VISITORS}/suggestions`, { query: { field, search, limit: 8 } }),
  );
}

/** Detalle con las URLs de las firmas. */
export async function findVisitor(id: string) {
  return runAction(() => apiRequest<IVisitor>("GET", `${VISITORS}/${pathId(id)}`));
}

export async function registerVisitorEntry(data: VisitorInput) {
  return runAction(() => apiRequest<IVisitor>("POST", VISITORS, { body: { ...data } }), visitorsPage);
}

/** 409 = ya había salido. */
export async function registerVisitorExit(id: string, signature: string) {
  return runAction(() => apiRequest<IVisitor>("POST", `${VISITORS}/${pathId(id)}/exit`, { body: { signature } }), visitorsPage);
}

// ---- Pase de lista de emergencia ----

/** Historial sin personas (con summary). dataExtra.openId = el que está abierto. */
export async function fetchRollCalls(args: { page?: number; limit?: number; status?: RollCallStatus; type?: RollCallType }) {
  return runAction(() => apiRequest<IRollCall[]>("GET", ROLL_CALLS, { query: args }));
}

export async function findRollCall(id: string) {
  return runAction(() => apiRequest<IRollCall>("GET", `${ROLL_CALLS}/${pathId(id)}`));
}

/** Toma la foto de quién está dentro. 409 si ya hay uno abierto. */
export async function startRollCall(data: { type: RollCallType; notes: string }) {
  return runAction(() => apiRequest<IRollCall>("POST", ROLL_CALLS, { body: { ...data } }), rollCallsLayout);
}

export async function updateRollCall(id: string, data: { type?: RollCallType; notes?: string }) {
  return runAction(() => apiRequest<IRollCall>("PATCH", `${ROLL_CALLS}/${pathId(id)}`, { body: { ...data } }));
}

/** Marcas en lote. No revalida: la pantalla ya muestra el cambio y se llama muy seguido. */
export async function markRollCall(id: string, marks: { personId: string; checked: boolean }[]) {
  return runAction(() => apiRequest<IRollCall>("PATCH", `${ROLL_CALLS}/${pathId(id)}/marks`, { body: { marks } }));
}

export async function addRollCallPerson(id: string, data: RollCallPersonInput) {
  return runAction(() => apiRequest<IRollCall>("POST", `${ROLL_CALLS}/${pathId(id)}/people`, { body: { ...data } }));
}

export async function closeRollCall(id: string, notes: string) {
  return runAction(
    () => apiRequest<IRollCall>("POST", `${ROLL_CALLS}/${pathId(id)}/close`, { body: { notes } }),
    rollCallsLayout,
  );
}
