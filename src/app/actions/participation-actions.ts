"use server";

import type {
  IParticipationResult,
  IParticipationRow,
  ParticipationStatus,
  SetParticipationInput,
} from "@/lib/adminEmployees/participation";
import { apiRequest, runAction } from "@/lib/api";

// Participación en reportes (admin-employees-participation). El back valida módulo, permiso y que el campo
// reportsParticipation de Empleados no esté oculto (ni de solo lectura, para cambiar). El proxy reescribe /app hacia /tenant/app
const participationPage = { path: "/tenant/app/admin-employees/participation-in-reports", type: "page" } as const;
const PARTICIPATION = "/tenant/admin-employees/participation";

/** Empleados activos con su participación, por número. dataExtra: summary, today y lastClosedEnd. */
export async function fetchParticipation(args: {
  page?: number;
  limit?: number;
  search?: string;
  departmentId?: string;
  positionId?: string;
  branchId?: string;
  status?: ParticipationStatus;
}) {
  return runAction(() => apiRequest<IParticipationRow[]>("GET", PARTICIPATION, { query: args }));
}

/** Incluir (active true, since opcional) o excluir (active false, sin since). Los que ya estaban así no se tocan. */
export async function setParticipation(data: SetParticipationInput) {
  return runAction(
    () => apiRequest<IParticipationResult>("POST", `${PARTICIPATION}/apply`, { body: { ...data } }),
    participationPage,
  );
}
