import { fetchStageCounts } from "@/app/actions/documents-actions";
import StageTabs from "@/components/ui/documents/StageTabs";
import RelationBadges from "@/components/ui/documents/RelationBadges";
import Link from "next/link";
import { Suspense } from "react";
import {
  fetchCounts,
  fetchInventoryDocuments,
  fetchInventoryWarehouses,
  fetchPendingPutaway,
  fetchStock,
  fetchStockByProduct,
  findCount,
  findInventoryDocument,
} from "@/app/actions/inventory-actions";
import PutawayList from "@/components/inventory/PutawayList";
import BackorderBadge from "@/components/inventory/BackorderBadge";
import CountForm from "@/components/inventory/CountForm";
import CountsList from "@/components/inventory/CountsList";
import CountStartForm from "@/components/inventory/CountStartForm";
import DocumentsList from "@/components/inventory/DocumentsList";
import InventoryDocumentForm from "@/components/inventory/InventoryDocumentForm";
import InventoryTabs from "@/components/inventory/InventoryTabs";
import StockByProductList from "@/components/inventory/StockByProductList";
import StockList from "@/components/inventory/StockList";
import LoadingPage from "@/components/ui/LoadingPage";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import ResetOnLeave from "@/components/ui/form/ResetOnLeave";
import PageTitle from "@/components/ui/PageTitle";
import { FormSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import DocumentStatusBar from "@/components/ui/DocumentStatusBar";
import {
  COUNT_STATUS_BADGE,
  COUNT_STATUS_LABELS,
  DOCUMENT_STATUS_LABELS,
  DOCUMENT_TYPE_LABELS,
  documentStatusSteps,
  type InventoryOperations,
} from "@/lib/inventory/interface";
import { branchFilterGroup, INVENTORY_PERMISSION, INVENTORY_REQUIRED_MODULES, inventoryTabHref } from "@/lib/inventory/routes";
import { parseListParams, type RawSearchParams } from "@/lib/listParams";
import { canOperate, moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";
import WaybillCoverageBox from "@/components/fleet/trips/WaybillCoverageBox";
import { FLEET_TRIPS_PERMISSION } from "@/lib/fleet/trips";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const objectId = (value: string | undefined) => (value && /^[a-f0-9]{24}$/i.test(value) ? value : undefined);

const Breadcrumbs = ({ current, tab = "documents" }: { current: string; tab?: "documents" | "counts" }) => (
  <div className="breadcrumbs mb-2 text-sm">
    <ul>
      <li>
        <Link href={inventoryTabHref(tab)}>{tab === "counts" ? "Conteos" : "Documentos de inventario"}</Link>
      </li>
      <li>{current}</li>
    </ul>
  </div>
);

async function InventoryView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules, branches, currentBranchId }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!INVENTORY_REQUIRED_MODULES.every((key) => modules.some((module) => module.key === key))) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Inventario. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  const access = moduleAccess(user, INVENTORY_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver el inventario." />;
  // Costos (Usuarios › Permisos): ocultos no se ven; ocultos o de solo lectura no se capturan (sin cargas iniciales)
  const showCosts = access.fields.costs !== "hidden";
  const captureCosts = !access.fields.costs;
  // Acciones de flujo (Usuarios › Permisos): sin ellas no se ven sus botones
  const can: InventoryOperations = {
    createInitial: captureCosts && canOperate(access, "createInitial", "create"),
    createTransfer: canOperate(access, "createTransfer", "create"),
    createAdjustment: canOperate(access, "createAdjustment", "create"),
    createConsumption: canOperate(access, "createConsumption", "create"),
    startCount: canOperate(access, "startCount", "create"),
    confirm: canOperate(access, "confirm", "update"),
    apply: canOperate(access, "apply", "update"),
    receive: canOperate(access, "receive", "update"),
    revert: canOperate(access, "revert", "update"),
    cancel: canOperate(access, "cancel", "delete"),
    closeShortage: canOperate(access, "closeShortage", "update"),
    closeReceiptShortage: canOperate(access, "closeReceiptShortage", "update"),
    putaway: canOperate(access, "putaway", "update"),
    finishCount: canOperate(access, "finishCount", "update"),
  };

  const rawTab = first(params.tab);
  const tab = rawTab === "documents" || rawTab === "counts" || rawTab === "putaway" ? rawTab : "stock";
  const { id, page, limit, search } = parseListParams(params);
  const warehouseId = objectId(first(params.warehouseId));
  const warehousesRes = await fetchInventoryWarehouses();
  const warehouses = warehousesRes.data ?? [];
  // Almacenes que el usuario opera: los de sus sucursales y, si le eligieron, solo los permitidos (el dueño, todos)
  const allowedWarehouses = warehouses.filter((item) => item.allowed !== false);
  const myWarehouses = user.role === "owner" ? warehouses : allowedWarehouses.filter((item) => user.branchIds.includes(item.branchId));

  // Ficha o alta de un documento
  if (tab === "documents" && (id || params.view_type === "form")) {
    if (id) {
      const res = await findInventoryDocument(id);
      if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
      const doc = res.data;
      // Traspaso entre sucursales: lleva el paso En tránsito
      const interBranch =
        doc.type === "transfer" && !!doc.destWarehouseId && warehouses.find((item) => item.id === doc.destWarehouseId)?.branchId !== doc.branchId;
      return (
        <PendingNavigationRoot>
          <Breadcrumbs current={doc.folio ?? "Borrador"} />
          <PageTitle title={`${doc.typeLabel} ${doc.folio ?? "(borrador)"}`}>
            {doc.backorderOf && <BackorderBadge stage={doc.backorderStage} folio={doc.backorderOf.folio} />}
            <RelationBadges relations={doc.relations} />
            <DocumentStatusBar steps={documentStatusSteps(doc.type, interBranch)} current={doc.status} offLabel={DOCUMENT_STATUS_LABELS[doc.status]} />
          </PageTitle>
          {/* Carta Porte (Flota): traspaso entre sucursales confirmado que aún no se envía */}
          {interBranch && doc.status === "confirmed" && (
            <WaybillCoverageBox source="transfer" id={doc.id} canCreateTrip={!!moduleAccess(user, FLEET_TRIPS_PERMISSION).create} />
          )}
          <PendingSwap skeleton={<FormSkeleton />}>
            <InventoryDocumentForm
              key={`${doc.id}-${doc.updatedAt}`}
              document={doc}
              canCloseReceiptShortage={!!res.dataExtra?.canCloseReceiptShortage}
              warehouses={warehouses}
              canCreate={access.create}
              canUpdate={access.update}
              canCancel={access.delete}
              can={can}
              captureCosts={captureCosts}
              myBranchIds={user.role === "owner" ? null : user.branchIds}
            />
          </PendingSwap>
        </PendingNavigationRoot>
      );
    }
    const rawType = first(params.type);
    const type = rawType === "consumption" || rawType === "adjustment" || rawType === "transfer" ? rawType : "initial";
    const allowed = { initial: can.createInitial, transfer: can.createTransfer, adjustment: can.createAdjustment, consumption: can.createConsumption }[type];
    if (!allowed) return <StateMessage variant="forbidden" message={`No tienes permiso para crear ${DOCUMENT_TYPE_LABELS[type].toLowerCase()}.`} />;
    const title = `${type === "initial" ? "Nueva" : "Nuevo"} ${DOCUMENT_TYPE_LABELS[type].toLowerCase()}`;
    return (
      <>
        <Breadcrumbs current={title} />
        <PageTitle title={title} />
        <ResetOnLeave>
          <InventoryDocumentForm
            key={`new-${type}`}
            type={type}
            warehouses={warehouses}
            canCreate
            canUpdate={access.update}
            canCancel={access.delete}
            can={can}
            captureCosts={captureCosts}
            myBranchIds={user.role === "owner" ? null : user.branchIds}
          />
        </ResetOnLeave>
      </>
    );
  }

  // Ficha o inicio de un conteo
  if (tab === "counts" && (id || params.view_type === "form")) {
    if (id) {
      const res = await findCount(id);
      if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
      const count = res.data;
      return (
        <PendingNavigationRoot>
          <Breadcrumbs current={count.folio} tab="counts" />
          <PageTitle title={`Conteo ${count.folio}`}>
            {count.purpose === "initial" && <span className="badge badge-ghost badge-sm">Carga inicial</span>}
            <span className={`badge badge-soft badge-sm ${COUNT_STATUS_BADGE[count.status]}`}>{COUNT_STATUS_LABELS[count.status]}</span>
          </PageTitle>
          <PendingSwap skeleton={<FormSkeleton />}>
            <CountForm
              key={count.updatedAt}
              count={count}
              canUpdate={access.update}
              canCancel={access.delete}
              canFinish={can.finishCount}
              captureCosts={captureCosts}
            />
          </PendingSwap>
        </PendingNavigationRoot>
      );
    }
    if (!can.startCount) return <StateMessage variant="forbidden" message="No tienes permiso para iniciar conteos." />;
    return (
      <>
        <Breadcrumbs current="Nuevo conteo" tab="counts" />
        <PageTitle title="Nuevo conteo" />
        <ResetOnLeave>
          <CountStartForm warehouses={myWarehouses} canInitial={can.createInitial} />
        </ResetOnLeave>
      </>
    );
  }

  // Sucursal: por defecto la actual del selector; "all" = todas las del usuario (el back también lo limita)
  const branchParam = first(params.branchId);
  const branchId = branchParam === "all" ? undefined : branchParam || currentBranchId || undefined;
  const branchFilter = branchFilterGroup(branches, currentBranchId);
  const scopedWarehouses = allowedWarehouses.filter((item) =>
    branchId ? item.branchId === branchId : !branches.length || branches.some((branch) => branch.id === item.branchId),
  );

  // Pendientes de cada pestaña y, en Documentos, de cada etapa
  const [tabCounts, stageCounts] = await Promise.all([
    fetchStageCounts("inventory-tabs", branchId),
    tab === "documents" ? fetchStageCounts("inventory-documents", branchId) : undefined,
  ]);
  const tabs = (
    <>
      <PageTitle title="Inventario" />
      <InventoryTabs current={tab} counts={tabCounts} />
      {tab === "documents" && <StageTabs list="inventory-documents" counts={stageCounts} />}
    </>
  );

  // Pendientes de acomodar: lo que está en Recepción (ya es existencia, todavía no disponible)
  if (tab === "putaway") {
    const res = await fetchPendingPutaway({ branchId, warehouseId });
    if (!res.success) return <StateMessage variant="error" message={res.message} />;
    const text = search.toLowerCase();
    const rows = (res.data ?? []).filter(
      (row) =>
        !text ||
        [row.product?.name, row.product?.sku, row.lotName, ...row.sources.flatMap((source) => [source.folio, source.purchaseFolio])].some((value) =>
          value?.toLowerCase().includes(text),
        ),
    );
    return (
      <PutawayList
        key={rows.map((row) => `${row.quantId}:${row.quantity}`).join("|")}
        rows={rows}
        branchFilter={branchFilter}
        canPutaway={can.putaway}
        canSetFixed={!!res.dataExtra?.canSetFixed}
        tabs={tabs}
      />
    );
  }

  if (tab === "counts") {
    const status = first(params.status);
    const res = await fetchCounts({
      page,
      limit,
      search,
      warehouseId,
      branchId,
      status: status && ["counting", "done", "cancelled"].includes(status) ? status : undefined,
    });
    if (!res.success) return <StateMessage variant="error" message={res.message} />;
    return (
      <CountsList
        counts={res.data ?? []}
        total={Number(res.dataExtra?.total ?? 0)}
        page={page}
        limit={limit}
        warehouses={scopedWarehouses}
        branchFilter={branchFilter}
        canCreate={can.startCount}
        tabs={tabs}
      />
    );
  }

  if (tab === "documents") {
    const status = first(params.status);
    const res = await fetchInventoryDocuments({
      page,
      limit,
      search,
      warehouseId,
      branchId,
      status: status && ["open", "draft", "confirmed", "pending", "in_transit", "done", "cancelled"].includes(status) ? status : undefined,
      backorder: first(params.backorder) === "yes" || undefined,
    });
    if (!res.success) return <StateMessage variant="error" message={res.message} />;
    return (
      <DocumentsList
        documents={res.data ?? []}
        total={Number(res.dataExtra?.total ?? 0)}
        page={page}
        limit={limit}
        warehouses={scopedWarehouses}
        branchFilter={branchFilter}
        can={can}
        canImport={can.createInitial && can.apply}
        showCosts={showCosts}
        tabs={tabs}
      />
    );
  }

  // Existencias: por producto (a la mano, apartado y disponible; por defecto) o por ubicación y lote
  const stockView = first(params.stockView) === "location" ? "location" : "product";
  const viewHref = (view: "product" | "location") => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (key === "page" || key === "stockView" || value === undefined) continue;
      for (const item of Array.isArray(value) ? value : [value]) query.append(key, item);
    }
    query.set("tab", "stock");
    if (view === "location") query.set("stockView", "location");
    return `?${query.toString()}`;
  };
  const viewSwitch = (
    <div role="tablist" className="join">
      {(["product", "location"] as const).map((view) => (
        <Link
          key={view}
          role="tab"
          href={viewHref(view)}
          aria-selected={stockView === view}
          className={`join-item btn btn-sm ${stockView === view ? "btn-active" : ""}`}
        >
          {view === "product" ? "Por producto" : "Por ubicación"}
        </Link>
      ))}
    </div>
  );

  if (stockView === "product") {
    const byProduct = await fetchStockByProduct({ page, limit, search, warehouseId, branchId });
    if (!byProduct.success) return <StateMessage variant="error" message={byProduct.message} />;
    return (
      <StockByProductList
        rows={byProduct.data ?? []}
        total={Number(byProduct.dataExtra?.total ?? 0)}
        page={page}
        limit={limit}
        warehouses={scopedWarehouses}
        branchFilter={branchFilter}
        tabs={tabs}
        viewSwitch={viewSwitch}
        showCosts={showCosts}
      />
    );
  }

  const res = await fetchStock({ page, limit, search, warehouseId, branchId });
  if (!res.success) return <StateMessage variant="error" message={res.message} />;
  return (
    <StockList
      viewSwitch={viewSwitch}
      rows={res.data ?? []}
      total={Number(res.dataExtra?.total ?? 0)}
      page={page}
      limit={limit}
      warehouses={scopedWarehouses}
      branchFilter={branchFilter}
      tabs={tabs}
      showCosts={showCosts}
    />
  );
}

export default function PageInventory({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando inventario..." />}>
      <InventoryView searchParams={searchParams} />
    </Suspense>
  );
}
