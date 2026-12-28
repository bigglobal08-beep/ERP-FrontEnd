import Link from "next/link";
import { Suspense } from "react";
import { fetchTenantUserOptions } from "@/app/actions/branches-actions";
import { fetchSupplierLabels, fetchSupplierNeighbors, fetchSuppliers, findSupplierById } from "@/app/actions/suppliers-actions";
import SupplierForm from "@/components/suppliers/SupplierForm";
import SuppliersList from "@/components/suppliers/SuppliersList";
import LoadingPage from "@/components/ui/LoadingPage";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import RecordPager from "@/components/ui/navigation/RecordPager";
import PageTitle from "@/components/ui/PageTitle";
import { FormSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import StatusBadge from "@/components/ui/StatusBadge";
import { parseSupplierFilters } from "@/lib/suppliers/filters";
import { SUPPLIERS_MODULE, SUPPLIERS_PATH } from "@/lib/suppliers/routes";
import { listHref, parseListOrder, parseListParams, type RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import type { IModuleAccess } from "@/lib/tenantAuth/interface";
import { getCurrentTenantUser } from "@/lib/tenantSession";

// El regreso a la lista conserva sus filtros (búsqueda, estatus, página y vista)
const Breadcrumbs = ({ current, params = {} }: { current: string; params?: RawSearchParams }) => (
  <div className="breadcrumbs mb-2 text-sm">
    <ul>
      <li>
        <Link href={listHref(SUPPLIERS_PATH, params)}>Proveedores</Link>
      </li>
      <li>{current}</li>
    </ul>
  </div>
);



async function formData() {
  const [labels, users] = await Promise.all([fetchSupplierLabels(), fetchTenantUserOptions()]);
  return { labels, users: users.success ? (users.data ?? []) : [] };
}

async function SupplierDetail({ id, access, params }: { id: string; access: IModuleAccess; params: RawSearchParams }) {
  const [res, { labels, users }, neighbors] = await Promise.all([
    findSupplierById(id),
    formData(),
    fetchSupplierNeighbors(id, parseSupplierFilters(params), parseListOrder(params)),
  ]);
  if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
  const supplier = res.data;
  const pager = neighbors.success ? neighbors.data : null;
  const recordHref = (otherId: string | null) => (otherId ? listHref(SUPPLIERS_PATH, params, { id: otherId }) : null);

  return (
    <PendingNavigationRoot>
      <Breadcrumbs current={supplier.name} params={params} />
      <PageTitle title={supplier.name}>
        <span className="badge badge-ghost badge-sm">{supplier.code}</span>
        <StatusBadge active={supplier.active} />
        {pager && <RecordPager position={pager.position} total={pager.total} previousHref={recordHref(pager.previousId)} nextHref={recordHref(pager.nextId)} />}
      </PageTitle>
      <PendingSwap skeleton={<FormSkeleton />}>
        {/* Se vuelve a montar con los datos nuevos después de guardar */}
        <SupplierForm key={supplier.updatedAt} supplier={supplier} labels={labels} users={users} canEdit={access.update} fieldAccess={access.fields} />
      </PendingSwap>
    </PendingNavigationRoot>
  );
}

async function NewSupplier({ access }: { access: IModuleAccess }) {
  if (!access.create) return <StateMessage variant="forbidden" message="No tienes permiso para dar de alta proveedores." />;
  const { labels, users } = await formData();
  return (
    <>
      <Breadcrumbs current="Nuevo" />
      <PageTitle title="Nuevo proveedor" />
      <SupplierForm key="new" labels={labels} users={users} canEdit fieldAccess={access.fields} />
    </>
  );
}

async function SuppliersView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === SUPPLIERS_MODULE)) {
    return <StateMessage variant="forbidden" message="No tienes acceso al catálogo de proveedores. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  // Permisos del usuario en Proveedores (el dueño todo; el back también lo valida)
  const access = moduleAccess(user, SUPPLIERS_MODULE);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver los proveedores." />;

  // ?id= ficha | ?view_type=form (sin id) alta | sin nada la lista
  const { id, page, limit, view } = parseListParams(params);
  if (id) return <SupplierDetail id={id} access={access} params={params} />;
  if (params.view_type === "form") return <NewSupplier access={access} />;

  const res = await fetchSuppliers({ page, limit }, parseSupplierFilters(params), parseListOrder(params));
  if (!res.success) return <StateMessage variant="error" message={res.message} />;
  return (
    <PendingNavigationRoot>
      <SuppliersList suppliers={res.data ?? []} total={res.total ?? 0} page={res.page ?? page} limit={res.limit ?? limit} view={view} access={access} />
    </PendingNavigationRoot>
  );
}

export default function PageSuppliers({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando proveedores..." />}>
      <SuppliersView searchParams={searchParams} />
    </Suspense>
  );
}
