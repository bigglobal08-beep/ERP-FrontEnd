"use server";

import { revalidatePath } from "next/cache";
import type {
  AbsenceActInput,
  AbsenceActResult,
  AbsenceActStatus,
  AbsenceActUpdate,
  ActDeterminationInput,
  ActSignInput,
  IAbsenceAct,
  IActProof,
} from "@/lib/adminEmployees/absenceActs";
import { EMPLOYEE_DOC_TYPES, MAX_EMPLOYEE_DOC_BYTES } from "@/lib/adminEmployees/records";
import { apiRequest, pathId, runAction } from "@/lib/api";
import type { ActionResponse } from "@/lib/definitions";

// Actas de inasistencia (admin-employees-absence-acts), vista de RH. Cada cambio responde el acta completa y el detalle
// la reemplaza. Levantar o cancelar cambia también Faltas. Ruta real en disco: el proxy reescribe /app hacia /tenant/app
const actsPage = { path: "/tenant/app/admin-employees/absence-acts", type: "layout" } as const;
const absencesPage = { path: "/tenant/app/admin-employees/absences", type: "page" } as const;
const BASE = "/tenant/admin-employees/absence-acts";
const one = (id: string) => `${BASE}/${pathId(id)}`;

/** from/to filtran por el día de la falta. */
export async function fetchAbsenceActs(args: {
  page?: number;
  limit?: number;
  from?: string;
  to?: string;
  employeeId?: string;
  departmentId?: string;
  status?: AbsenceActStatus;
  result?: AbsenceActResult;
}) {
  return runAction(() => apiRequest<IAbsenceAct[]>("GET", BASE, { query: args }));
}

export async function findAbsenceAct(id: string) {
  return runAction(() => apiRequest<IAbsenceAct>("GET", one(id)));
}

/** Catálogo de comprobantes ya capturados, el más usado primero. */
export async function fetchActProofs() {
  return runAction(() => apiRequest<IActProof[]>("GET", `${BASE}/proofs`));
}

export async function createAbsenceAct(data: AbsenceActInput) {
  const res = await runAction(() => apiRequest<IAbsenceAct>("POST", BASE, { body: { ...data } }), actsPage);
  if (res.success) revalidatePath(absencesPage.path, absencesPage.type);
  return res;
}

export async function updateAbsenceAct(id: string, data: AbsenceActUpdate) {
  return runAction(() => apiRequest<IAbsenceAct>("PATCH", one(id), { body: { ...data } }), actsPage);
}

/** Motivo obligatorio. La falta no cambia. */
export async function cancelAbsenceAct(id: string, reason: string) {
  return runAction(() => apiRequest<{ id: string }>("DELETE", one(id), { body: { reason } }), actsPage);
}

/** Firmar en la sesión de RH con el NIP o contraseña de quien firma (y su firma dibujada si no tiene guardada). */
export async function signAbsenceActSlot(id: string, slotId: string, data: ActSignInput) {
  return runAction(() => apiRequest<IAbsenceAct>("POST", `${one(id)}/signatures/${pathId(slotId)}/sign`, { body: { ...data } }), actsPage);
}

export async function refuseAbsenceAct(id: string) {
  return runAction(() => apiRequest<IAbsenceAct>("POST", `${one(id)}/refusal`), actsPage);
}

export async function undoAbsenceActRefusal(id: string) {
  return runAction(() => apiRequest<IAbsenceAct>("DELETE", `${one(id)}/refusal`), actsPage);
}

/** Mismas reglas que el Expediente: bytes con su Content-Type y el nombre en X-File-Name. */
export async function uploadActProofFile(id: string, formData: FormData): Promise<ActionResponse<IAbsenceAct>> {
  const file = formData.get("file");
  if (!(file instanceof File) || !file.size) return { success: false, status: 400, message: "No llegó el archivo" };
  if (!EMPLOYEE_DOC_TYPES.includes(file.type)) return { success: false, status: 415, message: "El archivo debe ser PDF, JPG, PNG o WebP" };
  if (file.size > MAX_EMPLOYEE_DOC_BYTES) return { success: false, status: 413, message: "El archivo pesa más de 10 MB" };

  const data = await file.arrayBuffer();
  return runAction(() => apiRequest<IAbsenceAct>("PUT", `${one(id)}/proof-file`, { file: { data, contentType: file.type, name: file.name } }), actsPage);
}

export async function removeActProofFile(id: string) {
  return runAction(() => apiRequest<IAbsenceAct>("DELETE", `${one(id)}/proof-file`), actsPage);
}

/** Justificada marca la falta como justificada (cambia Faltas). */
export async function determineAbsenceAct(id: string, data: ActDeterminationInput) {
  const res = await runAction(() => apiRequest<IAbsenceAct>("POST", `${one(id)}/determination`, { body: { ...data } }), actsPage);
  if (res.success) revalidatePath(absencesPage.path, absencesPage.type);
  return res;
}
