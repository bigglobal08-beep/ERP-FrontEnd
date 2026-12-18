import StatementPage from "@/components/invoices/StatementPage";
import StateMessage from "@/components/ui/StateMessage";
import { PAYMENTS_PERMISSION } from "@/lib/invoices/routes";
import type { RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

// Estado de cuenta del cliente (?clientId=): movimientos por periodo, facturas por pagar y saldo a favor.
export default async function PageStatements({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!moduleAccess(user, PAYMENTS_PERMISSION).read) return <StateMessage variant="forbidden" message="No tienes permiso para ver las cuentas por cobrar." />;
  const clientId = Array.isArray(params.clientId) ? params.clientId[0] : params.clientId;
  return <StatementPage initialClientId={/^[a-f\d]{24}$/i.test(clientId ?? "") ? clientId! : ""} />;
}
