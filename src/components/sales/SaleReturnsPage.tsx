import { fetchStageCounts } from "@/app/actions/documents-actions";
import RelationBadges from "@/components/ui/documents/RelationBadges";
import Link from "next/link";
import { fetchSaleReturns, findSaleReturn } from "@/app/actions/sales-actions";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { FormSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { branchFilterGroup } from "@/lib/inventory/routes";
import { allValues, listHref, parseListParams, type RawSearchParams } from "@/lib/listParams";
import { SALE_RETURNS_PATH, SALE_SHIPMENTS_PERMISSION, SALES_REQUIRED_MODULES } from "@/lib/sales/routes";
import { canOperate, moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";
import SaleReturnsList from "./SaleReturnsList";
import SaleReturnView from "./SaleReturnView";

const isId = (value: string | undefined) => !!value && /^[a-f\d]{24}$/i.test(value);

/** Devoluciones de clientes: ?id= detalle (con la inspección de lo que está en Cuarentena), sin nada la lista. */
export default async function SaleReturnsPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules, branches, currentBranchId }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!SALES_REQUIRED_MODULES.every((key) => modules.some((module) => module.key === key))) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Ventas. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  const access = moduleAccess(user, SALE_SHIPMENTS_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver las devoluciones de clientes." />;
  const { id, page, limit, search } = parseListParams(params);

  if (id) {
    const res = await findSaleReturn(id);
    if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
    const doc = res.data;
    return (
      <PendingNavigationRoot>
        <div className="breadcrumbs mb-2 text-sm">
          <ul>
            <li>
              <Link href={listHref(SALE_RETURNS_PATH, params)}>Devoluciones</Link>
            </li>
            <li>{doc.folio}</li>
          </ul>
        </div>
        <PageTitle title={`Devolución de cliente ${doc.folio ?? ""}`}>
          <RelationBadges relations={doc.relations} />
        </PageTitle>
        <PendingSwap skeleton={<FormSkeleton />}>
          <SaleReturnView key={`${doc.id}-${doc.updatedAt}`} doc={doc} canInspect={canOperate(access, "inspect", "update")} />
        </PendingSwap>
      </PendingNavigationRoot>
    );
  }

  const branchParam = allValues(params, "branchId")[0];
  const branchId = branchParam === "all" ? undefined : branchParam || currentBranchId || undefined;
  const shipmentId = allValues(params, "shipmentId")[0];
  const countsRequest = fetchStageCounts("sale-returns", branchId);
  const res = await fetchSaleReturns({
    page,
    limit,
    search,
    inspection: allValues(params, "inspection")[0] === "pending" ? "pending" : undefined,
    branchId,
    shipmentId: isId(shipmentId) ? shipmentId : undefined,
  });
  if (!res.success) return <StateMessage variant="error" message={res.message} />;
  return (
    <PendingNavigationRoot>
      <SaleReturnsList
        documents={res.data ?? []}
        counts={await countsRequest}
        total={Number(res.dataExtra?.total ?? 0)}
        page={page}
        limit={limit}
        branchFilter={branchFilterGroup(branches, currentBranchId)}
      />
    </PendingNavigationRoot>
  );
}
