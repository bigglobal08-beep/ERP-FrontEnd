import { fetchMyVisits } from "@/app/actions/my-visits-actions";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import type { IMileage } from "@/lib/logistics/interface";
import { DRIVER_PERMISSION } from "@/lib/logistics/routes";
import { SALES_REQUIRED_MODULES } from "@/lib/sales/routes";
import { canOperate, moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";
import MyDeliveries from "./MyDeliveries";

/** Mis entregas: solo las visitas que el usuario tiene asignadas como chofer. */
export default async function MyDeliveriesPage() {
  const { user, modules } = await getCurrentTenantUser();
  if (!SALES_REQUIRED_MODULES.every((key) => modules.some((module) => module.key === key))) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Ventas. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  const access = moduleAccess(user, DRIVER_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver Mis entregas." />;
  const res = await fetchMyVisits();
  if (!res.success) return <StateMessage variant="error" message={res.message} />;
  return (
    <>
      <PageTitle title="Mis entregas" />
      <MyDeliveries
        visits={res.data ?? []}
        mileage={(res.dataExtra?.mileage as (IMileage & { lastKm: number | null })[] | undefined) ?? []}
        rules={{ photoRequired: !!res.dataExtra?.photoRequired, signatureRequired: !!res.dataExtra?.signatureRequired }}
        can={{
          start: canOperate(access, "start", "update"),
          finish: canOperate(access, "finish", "update"),
          fail: canOperate(access, "fail", "update"),
        }}
      />
    </>
  );
}
