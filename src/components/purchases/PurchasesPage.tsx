import { fetchStageCounts } from "@/app/actions/documents-actions";
import RelationBadges from "@/components/ui/documents/RelationBadges";
import Link from "next/link";
import {
  fetchPurchaseBuyerOptions,
  fetchPurchaseDocuments,
  fetchPurchaseNeighbors,
  fetchPurchaseSettings,
  fetchPurchaseOrders,
  fetchPurchaseTaxOptions,
  fetchPurchaseWarehouseOptions,
  findPurchaseOrder,
} from "@/app/actions/purchases-actions";
import DocumentStatusBar from "@/components/ui/DocumentStatusBar";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import RecordPager from "@/components/ui/navigation/RecordPager";
import DocumentGenerator from "@/components/ui/documents/DocumentGenerator";
import ResetOnLeave from "@/components/ui/form/ResetOnLeave";
import LogisticsTrail from "@/components/logistics/LogisticsTrail";
import PageTitle from "@/components/ui/PageTitle";
import { FormSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { branchFilterGroup } from "@/lib/inventory/routes";
import { listHref, parseListOrder, parseListParams, type RawSearchParams } from "@/lib/listParams";
import { PURCHASE_STATUS_LABELS, PURCHASE_STEPS, type PurchaseOperations } from "@/lib/purchases/interface";
import { parsePurchaseFilters, purchasePath, PURCHASES_PERMISSION, PURCHASES_REQUIRED_MODULES, type PurchaseView } from "@/lib/purchases/routes";
import { PAYABLES_REQUIRED_MODULES, SUPPLIER_INVOICES_PERMISSION } from "@/lib/payables/routes";
import { canOperate, moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";
import PurchaseOrderForm from "./PurchaseOrderForm";
import PurchasesList from "./PurchasesList";

const Breadcrumbs = ({ view, current, params = {} }: { view: PurchaseView; current: string; params?: RawSearchParams }) => (
  <div className="breadcrumbs mb-2 text-sm">
    <ul>
      <li>
        <Link href={listHref(purchasePath(view), params)}>{view === "orders" ? "Órdenes de compra" : "Cotizaciones"}</Link>
      </li>
      <li>{current}</li>
    </ul>
  </div>
);

/** Página de Cotizaciones u Órdenes de compra: ?id= ficha, ?view_type=form alta, sin nada la lista. */
export default async function PurchasesPage({ view, searchParams }: { view: PurchaseView; searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules, branches, currentBranchId }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!PURCHASES_REQUIRED_MODULES.every((key) => modules.some((module) => module.key === key))) {
    return (
      <StateMessage
        variant="forbidden"
        message="No tienes acceso al módulo de Compras. Pídelo a quien administra los usuarios de tu empresa."
      />
    );
  }
  const access = moduleAccess(user, PURCHASES_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver las compras." />;
  // Acciones de Usuarios › Permisos: sin ellas no se ven sus botones
  const can: PurchaseOperations = {
    email: canOperate(access, "email", "update"),
    createQuotation: canOperate(access, "createQuotation", "create"),
    send: canOperate(access, "send", "update"),
    confirm: canOperate(access, "confirm", "update"),
    revert: canOperate(access, "revert", "update"),
    cancel: canOperate(access, "cancel", "delete"),
    receive: canOperate(access, "receive", "update"),
    createReturn: canOperate(access, "createReturn", "update"),
    closeShortage: canOperate(access, "closeShortage", "update"),
    inspect: canOperate(access, "inspect", "update"),
    pickup: canOperate(access, "pickup", "update"),
    invoice:
      PAYABLES_REQUIRED_MODULES.every((key) => modules.some((module) => module.key === key)) && !!moduleAccess(user, SUPPLIER_INVOICES_PERMISSION).create,
  };
  const { id, page, limit } = parseListParams(params);
  const filters = parsePurchaseFilters(params, view, currentBranchId, user.id);

  if (id || params.view_type === "form") {
    const [warehouses, taxes, buyers, settings] = await Promise.all([
      fetchPurchaseWarehouseOptions(),
      fetchPurchaseTaxOptions(),
      fetchPurchaseBuyerOptions(),
      fetchPurchaseSettings(),
    ]);
    const options = { warehouses: warehouses.data ?? [], taxes: taxes.data ?? [], buyers: buyers.data ?? [], logistics: !!settings.data?.logistics };

    if (id) {
      const [res, neighbors, documents] = await Promise.all([
        findPurchaseOrder(id),
        fetchPurchaseNeighbors(id, filters, parseListOrder(params)),
        fetchPurchaseDocuments(id),
      ]);
      if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
      const order = res.data;
      const pager = neighbors.success ? neighbors.data : null;
      const recordHref = (otherId: string | null) => (otherId ? listHref(purchasePath(view), params, { id: otherId }) : null);
      return (
        <PendingNavigationRoot>
          <Breadcrumbs view={view} current={order.folio} params={params} />
          <PageTitle title={`${order.status === "draft" || order.status === "sent" ? "Cotización" : "Orden de compra"} ${order.folio}`}>
            <RelationBadges relations={order.relations} />
            <DocumentGenerator source="purchase-order" id={order.id} />
            <DocumentStatusBar steps={PURCHASE_STEPS} current={order.status} offLabel={PURCHASE_STATUS_LABELS[order.status]} />
            {pager && (
              <RecordPager position={pager.position} total={pager.total} previousHref={recordHref(pager.previousId)} nextHref={recordHref(pager.nextId)} />
            )}
          </PageTitle>
          <LogisticsTrail kind="purchase" id={order.id} />
          <PendingSwap skeleton={<FormSkeleton />}>
            <PurchaseOrderForm
              key={`${order.id}-${order.updatedAt}`}
              order={order}
              {...options}
              canEdit={access.update}
              can={can}
              documents={documents.data ?? []}
              allowCloseShortage={!!settings.data?.allowCloseShortage}
            />
          </PendingSwap>
        </PendingNavigationRoot>
      );
    }

    if (!can.createQuotation) return <StateMessage variant="forbidden" message="No tienes permiso para crear cotizaciones." />;
    const defaultWarehouseId = options.warehouses.find((item) => item.branchId === currentBranchId)?.id;
    return (
      <>
        <Breadcrumbs view="quotations" current="Nueva" />
        <PageTitle title="Nueva cotización" />
        <ResetOnLeave>
          <PurchaseOrderForm key="new" {...options} canEdit can={can} defaultWarehouseId={defaultWarehouseId} currentUserId={user.id} />
        </ResetOnLeave>
      </>
    );
  }

  const [res, buyers, counts] = await Promise.all([
    fetchPurchaseOrders({ page, limit }, filters, parseListOrder(params)),
    fetchPurchaseBuyerOptions(),
    fetchStageCounts(view === "orders" ? "purchase-orders" : "purchase-quotations", filters.branchId),
  ]);
  if (!res.success) return <StateMessage variant="error" message={res.message} />;
  return (
    <PendingNavigationRoot>
      <PurchasesList
        view={view}
        counts={counts}
        orders={res.data ?? []}
        total={res.total ?? 0}
        page={res.page ?? page}
        limit={res.limit ?? limit}
        branchFilter={branchFilterGroup(branches, currentBranchId)}
        buyers={buyers.data ?? []}
        canCreate={can.createQuotation}
        canInvoice={!!can.invoice}
      />
    </PendingNavigationRoot>
  );
}
