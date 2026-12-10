"use server";

import type {
  CheckerInput,
  IAttendanceDay,
  IChecker,
  IPendingCheck,
  PendingCheckStatus,
} from "@/lib/adminEmployees/attendance";
import { apiRequest, pathId, runAction } from "@/lib/api";

// Checadores (admin-employees-checkers), checadas por día y checadas sin conexión (admin-employees-attendance).
// El back valida módulo, permisos y campos restringidos. El código de activación llega UNA vez en
// dataExtra.activationCode (alta y "Generar código").
// Ruta real en disco: el proxy reescribe /app hacia /tenant/app
const checkersPage = { path: "/tenant/app/admin-employees/checkers", type: "page" } as const;
const attendancePage = { path: "/tenant/app/admin-employees/attendance", type: "page" } as const;
const BASE = "/tenant/admin-employees";

// ---- Checadores ----

export async function fetchCheckers(args: { active?: boolean; branchId?: string } = {}) {
  return runAction(() => apiRequest<IChecker[]>("GET", `${BASE}/checkers`, { query: args }));
}

export async function createChecker(data: CheckerInput) {
  return runAction(() => apiRequest<IChecker>("POST", `${BASE}/checkers`, { body: data }), checkersPage);
}

/** Solo lo que viene. active false = archivar (la tablet deja de funcionar). */
export async function updateChecker(id: string, data: Partial<CheckerInput> & { active?: boolean }) {
  return runAction(() => apiRequest<IChecker>("PATCH", `${BASE}/checkers/${pathId(id)}`, { body: data }), checkersPage);
}

/** Código nuevo en dataExtra.activationCode; la tablet que tenía deja de funcionar. */
export async function generateActivationCode(id: string) {
  return runAction(() => apiRequest<IChecker>("POST", `${BASE}/checkers/${pathId(id)}/activation-code`), checkersPage);
}

// ---- Checadas por día ----

export async function fetchAttendance(args: {
  from?: string;
  to?: string;
  employeeId?: string;
  departmentId?: string;
  branchId?: string;
  page?: number;
  limit?: number;
}) {
  return runAction(() => apiRequest<IAttendanceDay[]>("GET", `${BASE}/attendance`, { query: args }));
}

/** Checada manual de RH: responde el día ya reclasificado. */
export async function addManualCheck(data: { employeeId: string; timestamp: string; reason: string }) {
  return runAction(() => apiRequest<IAttendanceDay>("POST", `${BASE}/attendance/checks`, { body: data }), attendancePage);
}

/** Anula una checada: responde el día ya reclasificado. */
export async function voidCheck(dayId: string, checkId: string, reason: string) {
  return runAction(
    () => apiRequest<IAttendanceDay>("POST", `${BASE}/attendance/${pathId(dayId)}/checks/${pathId(checkId)}/void`, { body: { reason } }),
    attendancePage,
  );
}

// ---- Checadas sin conexión ----

export async function fetchPendingChecks(args: { status?: PendingCheckStatus; employeeId?: string; page?: number; limit?: number }) {
  return runAction(() => apiRequest<IPendingCheck[]>("GET", `${BASE}/pending-checks`, { query: args }));
}

export async function approvePendingCheck(id: string, notes: string | null) {
  return runAction(() => apiRequest<IPendingCheck>("POST", `${BASE}/pending-checks/${pathId(id)}/approve`, { body: { notes } }), attendancePage);
}

export async function rejectPendingCheck(id: string, notes: string) {
  return runAction(() => apiRequest<IPendingCheck>("POST", `${BASE}/pending-checks/${pathId(id)}/reject`, { body: { notes } }), attendancePage);
}
