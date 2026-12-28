import { fetchStageCounts } from "@/app/actions/documents-actions";
import { fetchWaybills } from "@/app/actions/fleet-actions";
import WaybillList from "@/components/fleet/trips/WaybillList";
import { PendingNavigationRoot } from "@/components/ui/navigation/PendingNavigation";
import StateMessage from "@/components/ui/StateMessage";
import { FLEET_REQUIRED_MODULES } from "@/lib/fleet/routes";
import { FLEET_WAYBILLS_PERMISSION, type WaybillStatus } from "@/lib/fleet/trips";
import { allValues, parseListParams, type RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const STATUSES: WaybillStatus[] = ["stamping", "stamped", "failed", "cancelled"];
const isId = (value: string | undefined) => !!value && /^[a-f\d]{24}$/i.test(value);

// Flota · Cartas Porte: los CFDI de traslado con complemento Carta Porte que se timbraron desde los viajes.
export default async function PageFleetWaybills({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules, branches }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!FLEET_REQUIRED_MODULES.every((key) => modules.some((module) => module.key === key))) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Flota. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  if (!moduleAccess(user, FLEET_WAYBILLS_PERMISSION).read) return <StateMessage variant="forbidden" message="No tienes permiso para ver las Cartas Porte." />;
  const { page, limit, search } = parseListParams(params);
  const one = (key: string) => allValues(params, key)[0];
  const status = one("status") as WaybillStatus | undefined;
  const countsRequest = fetchStageCounts("fleet-waybills", isId(one("branchId")) ? one("branchId") : undefined);
  const res = await fetchWaybills({
    page,
    limit,
    search,
    branchId: isId(one("branchId")) ? one("branchId") : undefined,
    status: status && STATUSES.includes(status) ? status : undefined,
  });
  if (!res.success) return <StateMessage variant="error" message={res.message} />;
  return (
    <PendingNavigationRoot>
      <WaybillList
        counts={await countsRequest}
        waybills={res.data ?? []}
        total={res.total ?? 0}
        page={res.page ?? page}
        limit={res.limit ?? limit}
        branches={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
      />
    </PendingNavigationRoot>
  );
}
