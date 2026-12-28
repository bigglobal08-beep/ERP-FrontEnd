import { Suspense } from "react";
import { fetchEmployeeFormOptions } from "@/app/actions/employees-actions";
import { fetchPrepayroll, fetchPrepayrollPeriods } from "@/app/actions/prepayroll-actions";
import PrepayrollScreen from "@/components/adminEmployees/prepayroll/PrepayrollScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import { companyTimeZone } from "@/lib/adminEmployees/companyTimeZone";
import { isPrepayrollSource, pickPeriod } from "@/lib/adminEmployees/prepayroll";
import { EMPLOYEES_MODULE, PREPAYROLL_PERMISSION } from "@/lib/adminEmployees/routes";
import type { RawSearchParams } from "@/lib/listParams";
import { canOperate, moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

// Año del selector; si no viene o no es válido, el back usa el actual (en la zona de la empresa)
const parseYear = (value: string | undefined) => {
  const year = Number(value);
  return Number.isInteger(year) && year >= 2000 && year <= 2100 ? year : undefined;
};

async function PrepayrollView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return (
      <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />
    );
  }
  // Permisos de la sección (el dueño todo; el back también lo valida)
  const access = moduleAccess(user, PREPAYROLL_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver la prenómina." />;

  const requestedYear = parseYear(first(params.year));
  const [periodsRes, options, timeZone] = await Promise.all([
    fetchPrepayrollPeriods(requestedYear),
    // Catálogo del filtro de departamento: pide permiso de ver Empleados; sin él, ese filtro no se muestra
    fetchEmployeeFormOptions(),
    companyTimeZone(),
  ]);
  if (!periodsRes.success) return <StateMessage variant="error" message={periodsRes.message} />;

  const periods = periodsRes.data ?? [];
  const year =
    requestedYear ?? (typeof periodsRes.dataExtra?.year === "number" ? periodsRes.dataExtra.year : new Date().getFullYear());
  const period = pickPeriod(periods, first(params.periodId));

  // Filtros de la URL: se mandan al back, aquí no se filtra nada
  const source = first(params.source);
  const query = {
    employeeId: first(params.employeeId) || undefined,
    departmentId: first(params.departmentId) || undefined,
    source: isPrepayrollSource(source) ? source : undefined,
    onlyIssues: first(params.onlyIssues) === "true",
    search: first(params.search)?.trim().slice(0, 100) || undefined,
  };
  const prepayroll = period ? await fetchPrepayroll(period.id, query) : null;

  return (
    <PrepayrollScreen
      periods={periods}
      year={year}
      period={period}
      prepayroll={prepayroll?.success ? (prepayroll.data ?? null) : null}
      error={prepayroll && !prepayroll.success ? prepayroll.message : null}
      departments={options.success ? (options.data?.departments ?? []) : []}
      timeZone={timeZone}
      canUpdate={access.update}
      canClose={canOperate(access, "close", "update")}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/admin-employees/prepayroll por el rewrite de proxy.ts
export default function PagePrepayroll({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando prenómina..." />}>
      <PrepayrollView searchParams={searchParams} />
    </Suspense>
  );
}
