import { Suspense } from "react";
import { fetchEmployeeFormOptions } from "@/app/actions/employees-actions";
import { fetchWageHistory, fetchWages } from "@/app/actions/wages-actions";
import WagesScreen from "@/components/adminEmployees/wages/WagesScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import { companyTimeZone } from "@/lib/adminEmployees/companyTimeZone";
import type { IEmployeeFormOptions } from "@/lib/adminEmployees/interface";
import { EMPLOYEES_MODULE, EMPLOYEES_PERMISSION, WAGES_PERMISSION } from "@/lib/adminEmployees/routes";
import { WAGE_SOURCES, wageFieldEditable, wageFieldVisible, type WageSource } from "@/lib/adminEmployees/wages";
import { BRANCHES_MODULE } from "@/lib/branches/routes";
import { parseListParams, type RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const EMPTY_OPTIONS: IEmployeeFormOptions = { departments: [], positions: [], shifts: [], branches: [] };
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
// Ids de Mongo: uno inválido en la URL se ignora en vez de provocar un 400
const OBJECT_ID = /^[a-f\d]{24}$/i;
const objectId = (value: string | undefined) => (value && OBJECT_ID.test(value) ? value : undefined);

async function WagesView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return (
      <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />
    );
  }
  const access = moduleAccess(user, WAGES_PERMISSION);
  // El salario diario es un campo de Empleados: oculto ahí = no ve Salarios; solo lectura = no lo cambia (como el back)
  const wageField = moduleAccess(user, EMPLOYEES_PERMISSION).fields.dailyWage;
  if (!access.read || !wageFieldVisible(wageField)) {
    return <StateMessage variant="forbidden" message="No tienes permiso para ver los salarios." />;
  }
  const canUpdate = access.update && wageFieldEditable(wageField);

  const timeZone = await companyTimeZone();
  const { page, limit, search } = parseListParams(params);

  if (first(params.tab) === "history") {
    const rawSource = first(params.source);
    const source = WAGE_SOURCES.includes(rawSource as WageSource) ? (rawSource as WageSource) : undefined;
    const batchId = objectId(first(params.batchId));
    const list = await fetchWageHistory({ page, limit, source, batchId });
    return (
      <WagesScreen
        tab="history"
        timeZone={timeZone}
        changes={list.data ?? []}
        total={list.total ?? 0}
        page={list.page ?? page}
        limit={list.limit ?? limit}
        error={list.success ? null : list.message}
        source={source ?? null}
        batchId={batchId ?? null}
      />
    );
  }

  const withBranches = modules.some((module) => module.key === BRANCHES_MODULE);
  const [list, optionsRes] = await Promise.all([
    fetchWages({
      page,
      limit,
      search: search || undefined,
      departmentId: objectId(first(params.departmentId)),
      positionId: objectId(first(params.positionId)),
      branchId: withBranches ? objectId(first(params.branchId)) : undefined,
    }),
    fetchEmployeeFormOptions(),
  ]);

  return (
    <WagesScreen
      tab="wages"
      timeZone={timeZone}
      rows={list.data ?? []}
      total={list.total ?? 0}
      page={list.page ?? page}
      limit={list.limit ?? limit}
      error={list.success ? null : list.message}
      options={optionsRes.success ? (optionsRes.data ?? EMPTY_OPTIONS) : EMPTY_OPTIONS}
      withBranches={withBranches}
      canUpdate={canUpdate}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/admin-employees/wages por el rewrite de proxy.ts
export default function PageWages({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando salarios..." />}>
      <WagesView searchParams={searchParams} />
    </Suspense>
  );
}
