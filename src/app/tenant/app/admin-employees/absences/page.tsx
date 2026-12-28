import { Suspense } from "react";
import { fetchAbsenceRuns, fetchAbsences } from "@/app/actions/absences-actions";
import { fetchEmployeeSettings } from "@/app/actions/employee-settings-actions";
import { fetchEmployeeFormOptions } from "@/app/actions/employees-actions";
import AbsencesScreen from "@/components/adminEmployees/absences/AbsencesScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import { actWitnesses } from "@/lib/adminEmployees/actSettings";
import { addBusinessDays, type AbsenceJustifiedFilter, type AbsenceStatusFilter } from "@/lib/adminEmployees/absences";
import { DEFAULT_TIMEZONE, formatTimeIn, todayIn } from "@/lib/adminEmployees/attendance";
import { companyTimeZone } from "@/lib/adminEmployees/companyTimeZone";
import { ABSENCE_ACTS_PERMISSION, ABSENCES_PERMISSION, EMPLOYEES_MODULE, PENALTIES_PERMISSION } from "@/lib/adminEmployees/routes";
import { BRANCHES_MODULE } from "@/lib/branches/routes";
import { parseListParams, type RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const date = (value: string | undefined) => (value && DATE.test(value) ? value : undefined);
// Hora del proceso diario si no se puede leer la Configuración (la de fábrica del back)
const DEFAULT_RUN_AT = "03:00";

async function AbsencesView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  // Permisos de Faltas (el dueño todo; el back también lo valida). Un campo restringido oculta sus botones
  const access = moduleAccess(user, ABSENCES_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver las faltas." />;
  const tab = first(params.tab) === "runs" ? "runs" : "absences";

  if (tab === "runs") {
    // Zona y hora del proceso salen de la Configuración; sin permiso de verla se usan las de fábrica
    const [runs, settings] = await Promise.all([fetchAbsenceRuns(30), fetchEmployeeSettings()]);
    const timeZone = (settings.success && settings.data?.general?.timezone) || DEFAULT_TIMEZONE;
    const runAt = (settings.success && settings.data?.absences?.runAt) || DEFAULT_RUN_AT;
    // Aviso: ya pasó la hora del proceso y el día de ayer no está "Listo"
    const now = new Date();
    const yesterday = addBusinessDays(todayIn(timeZone, now), -1);
    const yesterdayDone = (runs.data ?? []).some((run) => run.date === yesterday && run.status === "done");
    const missedYesterday = runs.success && formatTimeIn(now, timeZone) >= runAt && !yesterdayDone;

    return (
      <AbsencesScreen
        tab="runs"
        runs={{
          runs: runs.data ?? [],
          error: runs.success ? null : runs.message,
          timeZone,
          yesterday,
          missedYesterday,
          canRun: access.create,
        }}
      />
    );
  }

  const { page, limit } = parseListParams(params);
  const rawStatus = first(params.status);
  const status: AbsenceStatusFilter = rawStatus === "cancelled" || rawStatus === "all" ? rawStatus : "active";
  const rawJustified = first(params.justified);
  const justified: AbsenceJustifiedFilter = rawJustified === "true" || rawJustified === "false" ? rawJustified : "";
  const withBranches = modules.some((module) => module.key === BRANCHES_MODULE);
  // Actas de inasistencia: el chip lleva al acta con read; "Levantar acta" con create
  const actsAccess = moduleAccess(user, ABSENCE_ACTS_PERMISSION);

  const [list, optionsRes, timeZone, witnesses] = await Promise.all([
    fetchAbsences({
      from: date(first(params.from)),
      to: date(first(params.to)),
      employeeId: first(params.employeeId) || undefined,
      departmentId: first(params.departmentId) || undefined,
      branchId: first(params.branchId) || undefined,
      status: status === "all" ? undefined : status,
      justified: justified ? justified === "true" : undefined,
      page,
      limit,
    }),
    // Departamentos y sucursales de los filtros (piden permiso de ver Empleados: sin él no se muestran)
    fetchEmployeeFormOptions(),
    companyTimeZone(),
    actsAccess.create ? actWitnesses() : null,
  ]);
  const options = optionsRes.success ? optionsRes.data : null;
  // Sin fechas el back usa ayer: se ponen en el filtro las que usó
  const from = typeof list.dataExtra?.from === "string" ? list.dataExtra.from : (date(first(params.from)) ?? "");
  const to = typeof list.dataExtra?.to === "string" ? list.dataExtra.to : (date(first(params.to)) ?? "");
  const canUpdate = access.update;

  return (
    <AbsencesScreen
      tab="absences"
      absences={{
        absences: list.data ?? [],
        total: list.total ?? 0,
        page: list.page ?? page,
        limit: list.limit ?? limit,
        range: { from, to },
        status,
        justified,
        error: list.success ? null : list.message,
        filters: { departments: options?.departments ?? [], branches: withBranches ? (options?.branches ?? []) : [] },
        timeZone,
        canJustify: canUpdate && !access.fields.justify,
        canCancel: canUpdate && !access.fields.cancel,
        acts: { canRead: actsAccess.read, canCreate: actsAccess.create, witnesses, today: todayIn(timeZone) },
        canReadPenalties: moduleAccess(user, PENALTIES_PERMISSION).read,
      }}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/admin-employees/absences por el rewrite de proxy.ts
export default function PageAbsences({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando faltas..." />}>
      <AbsencesView searchParams={searchParams} />
    </Suspense>
  );
}
