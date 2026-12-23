"use server";

import type { IStatistics, IStatisticsFilters } from "@/lib/adminEmployees/statistics";
import { apiRequest, runAction } from "@/lib/api";

/** Panel de indicadores de la empresa (permiso read de admin-employees-statistics). Sin year: el año en curso de la empresa. */
export async function fetchStatistics(filters: IStatisticsFilters) {
  return runAction(() => apiRequest<IStatistics>("GET", "/tenant/admin-employees/statistics", { query: { ...filters } }));
}
