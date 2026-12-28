import { Suspense } from "react";
import { fetchAbsenceActs } from "@/app/actions/absence-acts-actions";
import { fetchEmployeeFormOptions } from "@/app/actions/employees-actions";
import AbsenceActsScreen from "@/components/adminEmployees/absenceActs/AbsenceActsScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import { actWitnesses } from "@/lib/adminEmployees/actSettings";
import {
  ABSENCE_ACT_RESULTS,
  ABSENCE_ACT_STATUSES,
  type AbsenceActResult,
  type AbsenceActStatus,
} from "@/lib/adminEmployees/absenceActs";
import { todayIn } from "@/lib/adminEmployees/attendance";
import { companyTimeZone } from "@/lib/adminEmployees/companyTimeZone";
import { parsePermitFilters } from "@/lib/adminEmployees/permitParams";
import { ABSENCE_ACTS_PERMISSION, EMPLOYEES_MODULE } from "@/lib/adminEmployees/routes";
import { parseListParams, type RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
// Valores fuera del catálogo se ignoran
const oneOf = <T extends string>(values: readonly T[], value: string | undefined) =>
  value && (values as readonly string[]).includes(value) ? (value as T) : undefined;

async function AbsenceActsView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  // Permisos de la sección (el dueño todo; el back también lo valida)
  const access = moduleAccess(user, ABSENCE_ACTS_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver las actas de inasistencia." />;

  const { page, limit } = parseListParams(params);
  // Mismos filtros de la URL que Permisos (fechas, empleado y departamento), más estado y resultado
  const { from, to, employeeId, departmentId } = parsePermitFilters(params);
  const status = oneOf<AbsenceActStatus>(ABSENCE_ACT_STATUSES, first(params.status));
  const result = oneOf<AbsenceActResult>(ABSENCE_ACT_RESULTS, first(params.result));
  const [list, options, witnesses, timeZone] = await Promise.all([
    fetchAbsenceActs({ page, limit, from, to, employeeId, departmentId, status, result }),
    // Catálogo del filtro de departamento: pide permiso de ver Empleados; sin él, ese filtro no se muestra
    fetchEmployeeFormOptions(),
    access.create ? actWitnesses() : null,
    companyTimeZone(),
  ]);

  return (
    <AbsenceActsScreen
      acts={list.data ?? []}
      total={list.total ?? 0}
      page={list.page ?? page}
      limit={list.limit ?? limit}
      error={list.success ? null : list.message}
      departments={options.success ? (options.data?.departments ?? []) : []}
      canCreate={access.create}
      witnesses={witnesses}
      today={todayIn(timeZone)}
      timeZone={timeZone}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/admin-employees/absence-acts por el rewrite de proxy.ts
export default function PageAbsenceActs({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando actas..." />}>
      <AbsenceActsView searchParams={searchParams} />
    </Suspense>
  );
}
