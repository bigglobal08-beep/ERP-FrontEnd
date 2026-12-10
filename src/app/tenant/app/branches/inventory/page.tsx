import Link from "next/link";
import { Suspense } from "react";
import { fetchCounts, fetchInventoryDocuments, fetchInventoryWarehouses, fetchStock, findCount, findInventoryDocument } from "@/app/actions/inventory-actions";
import CountForm from "@/components/inventory/CountForm";
import CountsList from "@/components/inventory/CountsList";
import CountStartForm from "@/components/inventory/CountStartForm";
import DocumentsList from "@/components/inventory/DocumentsList";
import InventoryDocumentForm from "@/components/inventory/InventoryDocumentForm";
import InventoryTabs from "@/components/inventory/InventoryTabs";
import StockList from "@/components/inventory/StockList";
import LoadingPage from "@/components/ui/LoadingPage";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { FormSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { COUNT_STATUS_BADGE, COUNT_STATUS_LABELS, DOCUMENT_STATUS_BADGE, DOCUMENT_STATUS_LABELS, DOCUMENT_TYPE_LABELS } from "@/lib/inventory/interface";
import { INVENTORY_MODULE, INVENTORY_PERMISSION, inventoryTabHref } from "@/lib/inventory/routes";
import { parseListParams, type RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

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
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === INVENTORY_MODULE)) {
    return <StateMessage variant="forbidden" message="Tu empresa no tiene contratado el módulo de sucursales." />;
  }
  const access = moduleAccess(user, INVENTORY_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver el inventario." />;

  const rawTab = first(params.tab);
  const tab = rawTab === "documents" || rawTab === "counts" ? rawTab : "stock";
  const { id, page, limit, search } = parseListParams(params);
  const warehouseId = objectId(first(params.warehouseId));
  const warehousesRes = await fetchInventoryWarehouses();
  const warehouses = warehousesRes.data ?? [];

  // Ficha o alta de un documento
  if (tab === "documents" && (id || params.view_type === "form")) {
    if (id) {
      const res = await findInventoryDocument(id);
      if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
      const doc = res.data;
      return (
        <PendingNavigationRoot>
          <Breadcrumbs current={doc.folio ?? "Borrador"} />
          <PageTitle title={`${doc.typeLabel} ${doc.folio ?? "(borrador)"}`}>
            <span className={`badge badge-soft badge-sm ${DOCUMENT_STATUS_BADGE[doc.status]}`}>
              {DOCUMENT_STATUS_LABELS[doc.status]}
            </span>
          </PageTitle>
          <PendingSwap skeleton={<FormSkeleton />}>
            <InventoryDocumentForm key={doc.updatedAt} document={doc} warehouses={warehouses} canCreate={access.create} canUpdate={access.update} canCancel={access.delete} />
          </PendingSwap>
        </PendingNavigationRoot>
      );
    }
    if (!access.create) return <StateMessage variant="forbidden" message="No tienes permiso para capturar documentos de inventario." />;
    const rawType = first(params.type);
    const type = rawType === "consumption" || rawType === "adjustment" || rawType === "transfer" ? rawType : "initial";
    const title = `${type === "initial" ? "Nueva" : "Nuevo"} ${DOCUMENT_TYPE_LABELS[type].toLowerCase()}`;
    return (
      <>
        <Breadcrumbs current={title} />
        <PageTitle title={title} />
        <InventoryDocumentForm key={`new-${type}`} type={type} warehouses={warehouses} canCreate canUpdate={access.update} canCancel={access.delete} />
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
            <CountForm key={count.updatedAt} count={count} canUpdate={access.update} canCancel={access.delete} />
          </PendingSwap>
        </PendingNavigationRoot>
      );
    }
    if (!access.create) return <StateMessage variant="forbidden" message="No tienes permiso para iniciar conteos." />;
    return (
      <>
        <Breadcrumbs current="Nuevo conteo" tab="counts" />
        <PageTitle title="Nuevo conteo" />
        <CountStartForm warehouses={warehouses} />
      </>
    );
  }

  const tabs = (
    <>
      <PageTitle title="Inventario" />
      <InventoryTabs current={tab} />
    </>
  );

  if (tab === "counts") {
    const status = first(params.status);
    const res = await fetchCounts({ page, limit, search, warehouseId, status: status && ["counting", "done", "cancelled"].includes(status) ? status : undefined });
    if (!res.success) return <StateMessage variant="error" message={res.message} />;
    return <CountsList counts={res.data ?? []} total={Number(res.dataExtra?.total ?? 0)} page={page} limit={limit} warehouses={warehouses} canCreate={access.create} tabs={tabs} />;
  }

  if (tab === "documents") {
    const status = first(params.status);
    const res = await fetchInventoryDocuments({ page, limit, search, warehouseId, status: status && ["draft", "pending", "in_transit", "done", "cancelled"].includes(status) ? status : undefined });
    if (!res.success) return <StateMessage variant="error" message={res.message} />;
    return (
      <DocumentsList
        documents={res.data ?? []}
        total={Number(res.dataExtra?.total ?? 0)}
        page={page}
        limit={limit}
        warehouses={warehouses}
        canCreate={access.create}
        canImport={access.create && access.update}
        tabs={tabs}
      />
    );
  }

  const res = await fetchStock({ page, limit, search, warehouseId });
  if (!res.success) return <StateMessage variant="error" message={res.message} />;
  return <StockList rows={res.data ?? []} total={Number(res.dataExtra?.total ?? 0)} page={page} limit={limit} warehouses={warehouses} tabs={tabs} />;
}

export default function PageInventory({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando inventario..." />}>
      <InventoryView searchParams={searchParams} />
    </Suspense>
  );
}
