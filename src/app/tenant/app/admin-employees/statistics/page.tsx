import { Suspense } from "react";
import { fetchEmployeeFormOptions } from "@/app/actions/employees-actions";
import { fetchStatistics } from "@/app/actions/statistics-actions";
import StatisticsScreen from "@/components/adminEmployees/statistics/StatisticsScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import { todayIn } from "@/lib/adminEmployees/attendance";
import { companyTimeZone } from "@/lib/adminEmployees/companyTimeZone";
import { EMPLOYEES_MODULE, EMPLOYEES_PERMISSION, STATISTICS_PERMISSION } from "@/lib/adminEmployees/routes";
import { BRANCHES_MODULE } from "@/lib/branches/routes";
import type { RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
// Un valor inválido en la URL se ignora en vez de provocar un 400
const OBJECT_ID = /^[a-f\d]{24}$/i;
const objectId = (value: string | undefined) => (value && OBJECT_ID.test(value) ? value : undefined);
const YEAR = /^(20\d{2}|2100)$/;
// Años del selector: el actual y los 4 anteriores
const PAST_YEARS = 4;

async function StatisticsView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return (
      <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />
    );
  }
  if (!moduleAccess(user, STATISTICS_PERMISSION).read) {
    return <StateMessage variant="forbidden" message="No tienes permiso para ver las estadísticas." />;
  }
  const withBranches = modules.some((module) => module.key === BRANCHES_MODULE);
  const rawYear = first(params.year);
  const chosenYear = rawYear && YEAR.test(rawYear) ? Number(rawYear) : undefined;
  const [res, optionsRes, timeZone] = await Promise.all([
    fetchStatistics({
      year: chosenYear,
      departmentId: objectId(first(params.departmentId)),
      branchId: withBranches ? objectId(first(params.branchId)) : undefined,
    }),
    // Departamentos y sucursales: el back los da a quien lee Empleados; sin ese permiso no salen esos filtros
    moduleAccess(user, EMPLOYEES_PERMISSION).read ? fetchEmployeeFormOptions() : null,
    companyTimeZone(),
  ]);
  const options = optionsRes?.success ? optionsRes.data : null;
  const currentYear = Number(todayIn(timeZone).slice(0, 4));
  const year = (res.success && res.data?.year) || chosenYear || currentYear;
  const years = Array.from({ length: PAST_YEARS + 1 }, (_, index) => currentYear - index);
  // Un año escrito en la URL fuera de la lista también se muestra elegido
  if (!years.includes(year)) years.push(year);
  years.sort((a, b) => b - a);

  return (
    <StatisticsScreen
      data={res.success ? (res.data ?? null) : null}
      error={res.success ? null : res.message}
      year={year}
      years={years}
      departments={options?.departments ?? []}
      branches={withBranches ? (options?.branches ?? []) : []}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/admin-employees/statistics por el rewrite de proxy.ts
export default function PageStatistics({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando estadísticas..." />}>
      <StatisticsView searchParams={searchParams} />
    </Suspense>
  );
}
