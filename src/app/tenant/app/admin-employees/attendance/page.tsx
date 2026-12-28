import { Suspense } from "react";
import { fetchAttendance, fetchPendingChecks } from "@/app/actions/attendance-actions";
import { fetchEmployeeFormOptions } from "@/app/actions/employees-actions";
import AttendanceScreen from "@/components/adminEmployees/attendance/AttendanceScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import type { IAttendanceDay, PendingCheckStatus } from "@/lib/adminEmployees/attendance";
import { companyTimeZone } from "@/lib/adminEmployees/companyTimeZone";
import { ATTENDANCE_PERMISSION, EMPLOYEES_MODULE } from "@/lib/adminEmployees/routes";
import { BRANCHES_MODULE } from "@/lib/branches/routes";
import { parseListParams, type RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const date = (value: string | undefined) => (value && DATE.test(value) ? value : undefined);
const PENDING_STATUSES: PendingCheckStatus[] = ["pending", "approved", "rejected", "autoApproved"];
// Días: 50 por página (el back acepta hasta 200)
const DAYS_LIMIT = 50;

async function AttendanceView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  // Permisos de quien entra en Checadas (el dueño todo; el back también lo valida). Los campos restringidos
  // ocultan su botón: manualChecks, voidChecks y pendingChecks
  const access = moduleAccess(user, ATTENDANCE_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver las checadas." />;
  const { page } = parseListParams(params);
  const tab = first(params.tab) === "offline" ? "offline" : "checks";
  const timeZonePromise = companyTimeZone();

  if (tab === "offline") {
    const rawStatus = first(params.status) as PendingCheckStatus | undefined;
    const status = rawStatus && PENDING_STATUSES.includes(rawStatus) ? rawStatus : "pending";
    const { limit } = parseListParams(params);
    const [list, timeZone] = await Promise.all([fetchPendingChecks({ status, page, limit }), timeZonePromise]);
    const pendingCount = list.dataExtra?.pendingCount;
    return (
      <AttendanceScreen
        tab="offline"
        pendingCount={typeof pendingCount === "number" ? pendingCount : null}
        offline={{
          checks: list.data ?? [],
          total: list.total ?? 0,
          page: list.page ?? page,
          limit: list.limit ?? limit,
          status,
          error: list.success ? null : list.message,
          timeZone,
          canReview: access.update && !access.fields.pendingChecks,
        }}
      />
    );
  }

  const withBranches = modules.some((module) => module.key === BRANCHES_MODULE);
  const [list, pending, optionsRes, timeZone] = await Promise.all([
    fetchAttendance({
      from: date(first(params.from)),
      to: date(first(params.to)),
      employeeId: first(params.employeeId) || undefined,
      departmentId: first(params.departmentId) || undefined,
      branchId: first(params.branchId) || undefined,
      page,
      limit: DAYS_LIMIT,
    }),
    // Solo para el contador de la pestaña
    fetchPendingChecks({ limit: 1 }),
    // Departamentos y sucursales de los filtros (piden permiso de ver Empleados: sin él no se muestran)
    fetchEmployeeFormOptions(),
    timeZonePromise,
  ]);
  const options = optionsRes.success ? optionsRes.data : null;
  const pendingCount = pending.dataExtra?.pendingCount;
  const from = typeof list.dataExtra?.from === "string" ? list.dataExtra.from : (date(first(params.from)) ?? "");
  const to = typeof list.dataExtra?.to === "string" ? list.dataExtra.to : (date(first(params.to)) ?? "");

  return (
    <AttendanceScreen
      tab="checks"
      pendingCount={typeof pendingCount === "number" ? pendingCount : null}
      checks={{
        days: (list.data ?? []) as IAttendanceDay[],
        total: list.total ?? 0,
        page: list.page ?? page,
        limit: list.limit ?? DAYS_LIMIT,
        range: { from, to },
        error: list.success ? null : list.message,
        filters: { departments: options?.departments ?? [], branches: withBranches ? (options?.branches ?? []) : [] },
        timeZone,
        canAdd: access.create && !access.fields.manualChecks,
        canVoid: access.update && !access.fields.voidChecks,
      }}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/admin-employees/attendance por el rewrite de proxy.ts
export default function PageAttendance({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando checadas..." />}>
      <AttendanceView searchParams={searchParams} />
    </Suspense>
  );
}
