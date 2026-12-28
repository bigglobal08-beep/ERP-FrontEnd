import { Suspense } from "react";
import { fetchEmployeeFormOptions } from "@/app/actions/employees-actions";
import { fetchParticipation } from "@/app/actions/participation-actions";
import ParticipationScreen from "@/components/adminEmployees/participation/ParticipationScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import type { IEmployeeFormOptions } from "@/lib/adminEmployees/interface";
import { PARTICIPATION_STATUSES, participationExtra, type ParticipationStatus } from "@/lib/adminEmployees/participation";
import { EMPLOYEES_MODULE, EMPLOYEES_PERMISSION, PARTICIPATION_PERMISSION } from "@/lib/adminEmployees/routes";
import { BRANCHES_MODULE } from "@/lib/branches/routes";
import { parseListParams, type RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const EMPTY_OPTIONS: IEmployeeFormOptions = { departments: [], positions: [], shifts: [], branches: [] };
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
// Ids de Mongo: uno inválido en la URL se ignora en vez de provocar un 400
const OBJECT_ID = /^[a-f\d]{24}$/i;
const objectId = (value: string | undefined) => (value && OBJECT_ID.test(value) ? value : undefined);

async function ParticipationView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return (
      <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />
    );
  }
  const access = moduleAccess(user, PARTICIPATION_PERMISSION);
  // "Participación en cálculos" es un campo de Empleados: oculto ahí = no ve la pantalla; solo lectura = no cambia (como el back)
  const field = moduleAccess(user, EMPLOYEES_PERMISSION).fields.reportsParticipation;
  if (!access.read || field === "hidden") {
    return <StateMessage variant="forbidden" message="No tienes permiso para ver la participación en reportes." />;
  }
  const canUpdate = access.update && !field;

  const { page, limit, search } = parseListParams(params);
  const rawStatus = first(params.status);
  const status = PARTICIPATION_STATUSES.includes(rawStatus as ParticipationStatus)
    ? (rawStatus as ParticipationStatus)
    : undefined;
  const withBranches = modules.some((module) => module.key === BRANCHES_MODULE);
  const [list, optionsRes] = await Promise.all([
    fetchParticipation({
      page,
      limit,
      search: search || undefined,
      departmentId: objectId(first(params.departmentId)),
      positionId: objectId(first(params.positionId)),
      branchId: withBranches ? objectId(first(params.branchId)) : undefined,
      status,
    }),
    fetchEmployeeFormOptions(),
  ]);

  return (
    <ParticipationScreen
      rows={list.data ?? []}
      total={list.total ?? 0}
      page={list.page ?? page}
      limit={list.limit ?? limit}
      error={list.success ? null : list.message}
      extra={participationExtra(list.dataExtra)}
      options={optionsRes.success ? (optionsRes.data ?? EMPTY_OPTIONS) : EMPTY_OPTIONS}
      withBranches={withBranches}
      canUpdate={canUpdate}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/admin-employees/participation-in-reports por el rewrite de proxy.ts
export default function PageParticipation({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando participación..." />}>
      <ParticipationView searchParams={searchParams} />
    </Suspense>
  );
}
