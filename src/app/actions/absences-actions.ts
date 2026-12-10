"use server";

import type { IAbsence, IAbsenceRun } from "@/lib/adminEmployees/absences";
import { apiRequest, pathId, runAction } from "@/lib/api";

// Faltas (admin-employees-absences). El back valida módulo, permisos y los campos justify y cancel.
// Cada acción responde la falta actualizada: la pantalla reemplaza el renglón.
// Ruta real en disco: el proxy reescribe /app hacia /tenant/app
const absencesPage = { path: "/tenant/app/admin-employees/absences", type: "page" } as const;
const BASE = "/tenant/admin-employees/absences";

/** Sin from ni to el back regresa ayer (zona de la empresa) y dice en dataExtra.from/to qué fechas usó. */
export async function fetchAbsences(args: {
  from?: string;
  to?: string;
  employeeId?: string;
  departmentId?: string;
  branchId?: string;
  status?: "active" | "cancelled";
  justified?: boolean;
  page?: number;
  limit?: number;
}) {
  return runAction(() => apiRequest<IAbsence[]>("GET", BASE, { query: args }));
}

export async function findAbsence(id: string) {
  return runAction(() => apiRequest<IAbsence>("GET", `${BASE}/${pathId(id)}`));
}

export async function justifyAbsence(id: string, data: { justified: boolean; reason: string }) {
  return runAction(() => apiRequest<IAbsence>("PATCH", `${BASE}/${pathId(id)}/justification`, { body: data }), absencesPage);
}

export async function cancelAbsence(id: string, reason: string) {
  return runAction(() => apiRequest<IAbsence>("POST", `${BASE}/${pathId(id)}/cancel`, { body: { reason } }), absencesPage);
}

export async function restoreAbsence(id: string, reason: string) {
  return runAction(() => apiRequest<IAbsence>("POST", `${BASE}/${pathId(id)}/restore`, { body: { reason } }), absencesPage);
}

// ---- Proceso diario ----

/** Días procesados, el más reciente primero. */
export async function fetchAbsenceRuns(limit = 30) {
  return runAction(() => apiRequest<IAbsenceRun[]>("GET", `${BASE}/runs`, { query: { limit } }));
}

/** Botón de emergencia: procesa un día (de ayer hasta hace 62 días). Responde la bitácora de ese día. */
export async function runAbsenceDay(date: string) {
  return runAction(() => apiRequest<IAbsenceRun>("POST", `${BASE}/run`, { body: { date } }), absencesPage);
}
