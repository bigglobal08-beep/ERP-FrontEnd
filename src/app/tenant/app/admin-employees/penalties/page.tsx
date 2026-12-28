import { Suspense } from "react";
import { fetchEmployeeFormOptions } from "@/app/actions/employees-actions";
import { fetchPenaltyCandidates, fetchPenalties } from "@/app/actions/penalties-actions";
import PenaltiesScreen from "@/components/adminEmployees/penalties/PenaltiesScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import { penaltyDays } from "@/lib/adminEmployees/actSettings";
import { todayIn } from "@/lib/adminEmployees/attendance";
import { companyTimeZone } from "@/lib/adminEmployees/companyTimeZone";
import { PENALTY_STATUSES, PENALTY_TYPES, type PenaltyStatus, type PenaltyType } from "@/lib/adminEmployees/penalties";
import { parsePermitFilters } from "@/lib/adminEmployees/permitParams";
import { ABSENCE_ACTS_PERMISSION, EMPLOYEES_MODULE, PENALTIES_PERMISSION } from "@/lib/adminEmployees/routes";
import { parseListParams, type RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
// Valores fuera del catálogo se ignoran
const oneOf = <T extends string>(values: readonly T[], value: string | undefined) =>
  value && (values as readonly string[]).includes(value) ? (value as T) : undefined;

/** Trimestre de la fecha "AAAA-MM-DD": del primer al último día. */
function quarterOf(today: string) {
  const [year, month] = today.split("-").map(Number);
  const startMonth = Math.floor((month - 1) / 3) * 3 + 1;
  // Día 0 del mes siguiente al trimestre = último día del trimestre
  const lastDay = new Date(Date.UTC(year, startMonth + 2, 0)).getUTCDate();
  const pad = (value: number) => String(value).padStart(2, "0");
  return { from: `${year}-${pad(startMonth)}-01`, to: `${year}-${pad(startMonth + 2)}-${pad(lastDay)}` };
}

async function PenaltiesView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  // Permisos de la sección (el dueño todo; el back también lo valida)
  const access = moduleAccess(user, PENALTIES_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver las penalizaciones." />;

  const tab = first(params.tab) === "penalties" ? "penalties" : "candidates";
  const { from, to, employeeId, departmentId } = parsePermitFilters(params);
  const [options, timeZone] = await Promise.all([
    // Catálogo del filtro de departamento: pide permiso de ver Empleados; sin él, ese filtro no se muestra
    fetchEmployeeFormOptions(),
    companyTimeZone(),
  ]);
  const departments = options.success ? (options.data?.departments ?? []) : [];

  if (tab === "penalties") {
    const { page, limit } = parseListParams(params);
    const type = oneOf<PenaltyType>(PENALTY_TYPES, first(params.type));
    const status = oneOf<PenaltyStatus>(PENALTY_STATUSES, first(params.status));
    const list = await fetchPenalties({ page, limit, from, to, employeeId, departmentId, type, status });
    return (
      <PenaltiesScreen
        tab="penalties"
        range={{ from: from ?? "", to: to ?? "" }}
        departments={departments}
        list={{
          penalties: list.data ?? [],
          total: list.total ?? 0,
          page: list.page ?? page,
          limit: list.limit ?? limit,
          error: list.success ? null : list.message,
          timeZone,
        }}
      />
    );
  }

  // Pendientes: el back pide las dos fechas; si falta alguna, el trimestre en curso
  const today = todayIn(timeZone);
  const range = from && to ? { from, to } : quarterOf(today);
  const [candidates, days] = await Promise.all([
    fetchPenaltyCandidates({ ...range, employeeId, departmentId }),
    access.create ? penaltyDays() : null,
  ]);
  return (
    <PenaltiesScreen
      tab="candidates"
      range={range}
      departments={departments}
      candidates={{
        candidates: candidates.success ? (candidates.data ?? null) : null,
        error: candidates.success ? null : candidates.message,
        canCreate: access.create,
        canOpenActs: moduleAccess(user, ABSENCE_ACTS_PERMISSION).read,
        days,
        today,
      }}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/admin-employees/penalties por el rewrite de proxy.ts
export default function PagePenalties({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando penalizaciones..." />}>
      <PenaltiesView searchParams={searchParams} />
    </Suspense>
  );
}
