import { Suspense } from "react";
import { findAbsenceAct } from "@/app/actions/absence-acts-actions";
import AbsenceActDetail from "@/components/adminEmployees/absenceActs/AbsenceActDetail";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import { actWitnesses } from "@/lib/adminEmployees/actSettings";
import { companyTimeZone } from "@/lib/adminEmployees/companyTimeZone";
import { ABSENCE_ACTS_PERMISSION, EMPLOYEES_MODULE } from "@/lib/adminEmployees/routes";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

async function AbsenceActView({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, { user, modules }] = await Promise.all([params, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  const access = moduleAccess(user, ABSENCE_ACTS_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver las actas de inasistencia." />;

  const [res, witnesses, timeZone] = await Promise.all([findAbsenceAct(id), access.update ? actWitnesses() : null, companyTimeZone()]);
  if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
  return <AbsenceActDetail key={res.data.id} initial={res.data} access={access} witnesses={witnesses} timeZone={timeZone} />;
}

// Se sirve en <slug>.<dominio>/app/admin-employees/absence-acts/<id> por el rewrite de proxy.ts
export default function PageAbsenceAct({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando acta..." />}>
      <AbsenceActView params={params} />
    </Suspense>
  );
}
