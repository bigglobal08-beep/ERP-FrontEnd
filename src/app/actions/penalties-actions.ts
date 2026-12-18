"use server";

import { revalidatePath } from "next/cache";
import type { ActSignInput } from "@/lib/adminEmployees/absenceActs";
import type { IPenalty, IPenaltyCandidates, PenaltyInput, PenaltyStatus, PenaltyType } from "@/lib/adminEmployees/penalties";
import { apiRequest, pathId, runAction } from "@/lib/api";

// Penalizaciones (admin-employees-penalties), vista de RH. Cada cambio responde la penalización completa y el detalle
// la reemplaza. Crear o cancelar cambia también Faltas. Ruta real en disco: el proxy reescribe /app hacia /tenant/app
const penaltiesPage = { path: "/tenant/app/admin-employees/penalties", type: "layout" } as const;
const absencesPage = { path: "/tenant/app/admin-employees/absences", type: "page" } as const;
const BASE = "/tenant/admin-employees/penalties";
const one = (id: string) => `${BASE}/${pathId(id)}`;

/** from/to filtran por el día de creación. */
export async function fetchPenalties(args: {
  page?: number;
  limit?: number;
  from?: string;
  to?: string;
  employeeId?: string;
  departmentId?: string;
  type?: PenaltyType;
  status?: PenaltyStatus;
}) {
  return runAction(() => apiRequest<IPenalty[]>("GET", BASE, { query: args }));
}

/** Pendientes de penalizar: faltas injustificadas (sin acta abierta) y retardos por periodo. from y to obligatorios. */
export async function fetchPenaltyCandidates(args: { from: string; to: string; employeeId?: string; departmentId?: string }) {
  return runAction(() => apiRequest<IPenaltyCandidates>("GET", `${BASE}/candidates`, { query: args }));
}

export async function findPenalty(id: string) {
  return runAction(() => apiRequest<IPenalty>("GET", one(id)));
}

export async function createPenalty(data: PenaltyInput) {
  const res = await runAction(() => apiRequest<IPenalty>("POST", BASE, { body: { ...data } }), penaltiesPage);
  if (res.success) revalidatePath(absencesPage.path, absencesPage.type);
  return res;
}

/** Motivo obligatorio. Las faltas dejan de estar penalizadas. */
export async function cancelPenalty(id: string, reason: string) {
  const res = await runAction(() => apiRequest<{ id: string }>("DELETE", one(id), { body: { reason } }), penaltiesPage);
  if (res.success) revalidatePath(absencesPage.path, absencesPage.type);
  return res;
}

/** Firmar en la sesión de RH con el NIP o contraseña de quien firma (y su firma dibujada si no tiene guardada). */
export async function signPenaltySlot(id: string, slotId: string, data: ActSignInput) {
  return runAction(() => apiRequest<IPenalty>("POST", `${one(id)}/signatures/${pathId(slotId)}/sign`, { body: { ...data } }), penaltiesPage);
}

export async function refusePenalty(id: string) {
  return runAction(() => apiRequest<IPenalty>("POST", `${one(id)}/refusal`), penaltiesPage);
}

export async function undoPenaltyRefusal(id: string) {
  return runAction(() => apiRequest<IPenalty>("DELETE", `${one(id)}/refusal`), penaltiesPage);
}
