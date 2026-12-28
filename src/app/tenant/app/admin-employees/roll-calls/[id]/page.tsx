import { Suspense } from "react";
import { findRollCall } from "@/app/actions/visitors-actions";
import RollCallDetail from "@/components/adminEmployees/rollCalls/RollCallDetail";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import { companyTimeZone } from "@/lib/adminEmployees/companyTimeZone";
import { EMPLOYEES_MODULE, ROLL_CALLS_PERMISSION } from "@/lib/adminEmployees/routes";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

async function RollCallView({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, { user, modules }] = await Promise.all([params, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return (
      <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />
    );
  }
  const access = moduleAccess(user, ROLL_CALLS_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver los pases de lista." />;

  const [res, timeZone] = await Promise.all([findRollCall(id), companyTimeZone()]);
  if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
  return <RollCallDetail key={res.data.id} initial={res.data} canUpdate={access.update} timeZone={timeZone} />;
}

// Se sirve en <slug>.<dominio>/app/admin-employees/roll-calls/<id> por el rewrite de proxy.ts
export default function PageRollCall({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando pase de lista..." />}>
      <RollCallView params={params} />
    </Suspense>
  );
}
