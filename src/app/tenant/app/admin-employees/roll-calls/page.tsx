import { Suspense } from "react";
import { fetchRollCalls } from "@/app/actions/visitors-actions";
import RollCallsScreen from "@/components/adminEmployees/rollCalls/RollCallsScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import { companyTimeZone } from "@/lib/adminEmployees/companyTimeZone";
import { EMPLOYEES_MODULE, ROLL_CALLS_PERMISSION } from "@/lib/adminEmployees/routes";
import { parseListParams, type RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

async function RollCallsView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return (
      <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />
    );
  }
  const access = moduleAccess(user, ROLL_CALLS_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver los pases de lista." />;

  const { page, limit } = parseListParams(params);
  const [list, timeZone] = await Promise.all([fetchRollCalls({ page, limit }), companyTimeZone()]);
  const openId = list.dataExtra?.openId;

  return (
    <RollCallsScreen
      rollCalls={list.data ?? []}
      total={list.total ?? 0}
      page={list.page ?? page}
      limit={list.limit ?? limit}
      openId={typeof openId === "string" && openId ? openId : null}
      error={list.success ? null : list.message}
      timeZone={timeZone}
      canCreate={access.create}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/admin-employees/roll-calls por el rewrite de proxy.ts
export default function PageRollCalls({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando pases de lista..." />}>
      <RollCallsView searchParams={searchParams} />
    </Suspense>
  );
}
