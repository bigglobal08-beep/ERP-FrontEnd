"use server";

import type { FixedBonusAssignmentInput, FixedBonusInput, IBenefits, IFixedBonus } from "@/lib/adminEmployees/benefits";
import type { IPrepayrollPeriod } from "@/lib/adminEmployees/prepayroll";
import { apiRequest, pathId, runAction } from "@/lib/api";

// Bonos y vales. El catálogo de bonos fijos es de Configuración (admin-employees-config); el reporte del periodo es
// de la pantalla Bonos y vales (admin-employees-benefits, solo lectura). Ruta real en disco: el proxy reescribe /app
const configPage = { path: "/tenant/app/admin-employees/configSystem", type: "page" } as const;
const BASE = "/tenant/admin-employees";

// ---- Bonos fijos (Configuración) ----

export async function fetchFixedBonuses(args: { active?: boolean } = {}) {
  return runAction(() => apiRequest<IFixedBonus[]>("GET", `${BASE}/fixed-bonuses`, { query: args }));
}

export async function createFixedBonus(data: FixedBonusInput) {
  return runAction(() => apiRequest<IFixedBonus>("POST", `${BASE}/fixed-bonuses`, { body: { ...data } }), configPage);
}

/** Archivar = { active: false }. */
export async function updateFixedBonus(id: string, data: Partial<FixedBonusInput>) {
  return runAction(
    () => apiRequest<IFixedBonus>("PATCH", `${BASE}/fixed-bonuses/${pathId(id)}`, { body: { ...data } }),
    configPage,
  );
}

/** Se manda la lista completa de asignados. */
export async function setFixedBonusAssignments(id: string, assignments: FixedBonusAssignmentInput[]) {
  return runAction(
    () => apiRequest<IFixedBonus>("PUT", `${BASE}/fixed-bonuses/${pathId(id)}/assignments`, { body: { assignments } }),
    configPage,
  );
}

// ---- Pantalla Bonos y vales ----

/** Periodos del año (sin year, el back usa el actual), igual que en Prenómina. */
export async function fetchBenefitPeriods(year?: number) {
  return runAction(() => apiRequest<IPrepayrollPeriod[]>("GET", `${BASE}/benefits`, { query: { year } }));
}

export async function fetchBenefits(periodId: string) {
  return runAction(() => apiRequest<IBenefits>("GET", `${BASE}/benefits/${pathId(periodId)}`));
}
