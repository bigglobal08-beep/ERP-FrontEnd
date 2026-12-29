"use server";

import type { IPrepayrollPeriod } from "@/lib/adminEmployees/prepayroll";
import type { IVouchersView } from "@/lib/adminEmployees/vouchers";
import { apiRequest, pathId, runAction } from "@/lib/api";

// Vales de despensa (sección admin-employees-vouchers, solo lectura). Las reglas van en Configuración → Vales
const BASE = "/tenant/admin-employees/vouchers";

/** Periodos del año (sin year, el back usa el actual), igual que en Prenómina. */
export async function fetchVoucherPeriods(year?: number) {
  return runAction(() => apiRequest<IPrepayrollPeriod[]>("GET", BASE, { query: { year } }));
}

export async function fetchVouchers(periodId: string) {
  return runAction(() => apiRequest<IVouchersView>("GET", `${BASE}/${pathId(periodId)}`));
}
