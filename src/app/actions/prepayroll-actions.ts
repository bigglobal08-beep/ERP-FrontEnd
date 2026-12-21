"use server";

import type { IPrepayroll, IPrepayrollPeriod, PrepayrollQuery } from "@/lib/adminEmployees/prepayroll";
import { apiRequest, pathId, runAction } from "@/lib/api";

// Prenómina (admin-employees-prepayroll). Ruta real en disco: el proxy reescribe /app hacia /tenant/app.
// Las mutaciones responden la prenómina completa sin filtros; la pantalla se vuelve a pedir con revalidatePath
// para conservar los filtros de la URL.
const prepayrollPage = {
  path: "/tenant/app/admin-employees/prepayroll",
  type: "page",
} as const;
const BASE = "/tenant/admin-employees/prepayroll";

/** Periodos del año (sin year, el back usa el actual) con el estado de su prenómina. */
export async function fetchPrepayrollPeriods(year?: number) {
  return runAction(() => apiRequest<IPrepayrollPeriod[]>("GET", BASE, { query: { year } }));
}

export async function fetchPrepayroll(periodId: string, query: PrepayrollQuery = {}) {
  return runAction(() =>
    apiRequest<IPrepayroll>("GET", `${BASE}/${pathId(periodId)}`, {
      query: { ...query, onlyIssues: query.onlyIssues ? true : undefined },
    }),
  );
}

/** payrollDate null = regresa a la fecha de la incidencia. */
export async function setPrepayrollDate(periodId: string, key: string, payrollDate: string | null) {
  return runAction(
    () => apiRequest<IPrepayroll>("PATCH", `${BASE}/${pathId(periodId)}/payroll-date`, { body: { key, payrollDate } }),
    prepayrollPage,
  );
}

export async function closePrepayroll(periodId: string) {
  return runAction(() => apiRequest<IPrepayroll>("POST", `${BASE}/${pathId(periodId)}/close`), prepayrollPage);
}

/** Pasa un renglón de una prenómina cerrada a una abierta, con una fecha de nómina de ella. */
export async function transferPrepayrollRow(periodId: string, key: string, payrollDate: string) {
  return runAction(
    () =>
      apiRequest<IPrepayroll>("POST", `${BASE}/${pathId(periodId)}/transfer`, {
        body: { key, payrollDate },
      }),
    prepayrollPage,
  );
}
