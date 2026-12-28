import { Suspense } from "react";
import { findPenalty } from "@/app/actions/penalties-actions";
import PenaltyDetail from "@/components/adminEmployees/penalties/PenaltyDetail";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import { companyTimeZone } from "@/lib/adminEmployees/companyTimeZone";
import { ABSENCES_PERMISSION, EMPLOYEES_MODULE, PENALTIES_PERMISSION } from "@/lib/adminEmployees/routes";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

async function PenaltyView({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, { user, modules }] = await Promise.all([params, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  const access = moduleAccess(user, PENALTIES_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver las penalizaciones." />;

  const [res, timeZone] = await Promise.all([findPenalty(id), companyTimeZone()]);
  if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
  return (
    <PenaltyDetail
      key={res.data.id}
      initial={res.data}
      access={access}
      canOpenAbsences={moduleAccess(user, ABSENCES_PERMISSION).read}
      timeZone={timeZone}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/admin-employees/penalties/<id> por el rewrite de proxy.ts
export default function PagePenalty({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando penalización..." />}>
      <PenaltyView params={params} />
    </Suspense>
  );
}
