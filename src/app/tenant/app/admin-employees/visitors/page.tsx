import { Suspense } from "react";
import { fetchVisitors } from "@/app/actions/visitors-actions";
import VisitorsScreen from "@/components/adminEmployees/visitors/VisitorsScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import { todayIn } from "@/lib/adminEmployees/attendance";
import { companyTimeZone } from "@/lib/adminEmployees/companyTimeZone";
import { EMPLOYEES_MODULE, VISITORS_PERMISSION } from "@/lib/adminEmployees/routes";
import { VISITOR_STATUSES, type VisitorStatus } from "@/lib/adminEmployees/visitors";
import { parseListParams, type RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const date = (value: string | undefined) => (value && DATE.test(value) ? value : undefined);

async function VisitorsView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return (
      <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />
    );
  }
  const access = moduleAccess(user, VISITORS_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver los visitantes." />;

  const timeZone = await companyTimeZone();
  const { page, limit } = parseListParams(params);
  const rawStatus = first(params.status);
  const status = VISITOR_STATUSES.includes(rawStatus as VisitorStatus) ? (rawStatus as VisitorStatus) : undefined;
  // Por defecto, las entradas de hoy; dates=all quita el rango (ej. "Dentro ahora" muestra también las de días anteriores)
  const allDates = first(params.dates) === "all";
  const today = todayIn(timeZone);
  const from = allDates ? undefined : (date(first(params.from)) ?? today);
  const to = allDates ? undefined : (date(first(params.to)) ?? today);
  const search = first(params.search)?.trim() || undefined;

  const list = await fetchVisitors({ page, limit, status, from, to, search });

  return (
    <VisitorsScreen
      visitors={list.data ?? []}
      total={list.total ?? 0}
      page={list.page ?? page}
      limit={list.limit ?? limit}
      inside={typeof list.dataExtra?.inside === "number" ? list.dataExtra.inside : null}
      error={list.success ? null : list.message}
      status={status ?? null}
      from={from ?? ""}
      to={to ?? ""}
      timeZone={timeZone}
      canCreate={access.create}
      canExit={access.update}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/admin-employees/visitors por el rewrite de proxy.ts
export default function PageVisitors({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando visitantes..." />}>
      <VisitorsView searchParams={searchParams} />
    </Suspense>
  );
}
