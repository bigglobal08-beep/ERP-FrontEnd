import Link from "next/link";
import { Suspense } from "react";
import { fetchTenantUserOptions } from "@/app/actions/branches-actions";
import { fetchClientLabels, fetchClientNeighbors, fetchClients, findClientById } from "@/app/actions/clients-actions";
import { fetchSaleSettings } from "@/app/actions/sales-actions";
import { fetchTaxes } from "@/app/actions/taxes-actions";
import ClientForm from "@/components/clients/ClientForm";
import ClientsList from "@/components/clients/ClientsList";
import LoadingPage from "@/components/ui/LoadingPage";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import RecordPager from "@/components/ui/navigation/RecordPager";
import DocumentGenerator from "@/components/ui/documents/DocumentGenerator";
import PageTitle from "@/components/ui/PageTitle";
import { FormSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import StatusBadge from "@/components/ui/StatusBadge";
import { parseClientFilters } from "@/lib/clients/filters";
import { CLIENTS_MODULE, CLIENTS_PATH } from "@/lib/clients/routes";
import { listHref, parseListOrder, parseListParams, type RawSearchParams } from "@/lib/listParams";
import { SALES_MODULE } from "@/lib/sales/routes";
import { moduleAccess } from "@/lib/tenantAuth/access";
import type { IModuleAccess } from "@/lib/tenantAuth/interface";
import { getCurrentTenantUser } from "@/lib/tenantSession";

// El regreso a la lista conserva sus filtros (búsqueda, estatus, página y vista)
const Breadcrumbs = ({ current, params = {} }: { current: string; params?: RawSearchParams }) => (
  <div className="breadcrumbs mb-2 text-sm">
    <ul>
      <li>
        <Link href={listHref(CLIENTS_PATH, params)}>Clientes</Link>
      </li>
      <li>{current}</li>
    </ul>
  </div>
);

async function formData() {
  const { modules } = await getCurrentTenantUser();
  const hasSales = modules.some((module) => module.key === SALES_MODULE);
  const [labels, users, sales, taxes] = await Promise.all([fetchClientLabels(), fetchTenantUserOptions(), hasSales ? fetchSaleSettings() : null, fetchTaxes()]);
  // Formas de envío solo con Ventas (y si el usuario puede ver su configuración)
  return {
    labels,
    users: users.success ? (users.data ?? []) : [],
    shippingMethods: sales?.success ? (sales.data?.shippingMethods ?? []) : [],
    taxes: taxes.success ? (taxes.data ?? []) : [],
  };
}

async function ClientDetail({ id, access, params }: { id: string; access: IModuleAccess; params: RawSearchParams }) {
  const [res, { labels, users, shippingMethods, taxes }, neighbors] = await Promise.all([
    findClientById(id),
    formData(),
    fetchClientNeighbors(id, parseClientFilters(params), parseListOrder(params)),
  ]);
  if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
  const client = res.data;
  const pager = neighbors.success ? neighbors.data : null;
  const recordHref = (otherId: string | null) => (otherId ? listHref(CLIENTS_PATH, params, { id: otherId }) : null);

  return (
    <PendingNavigationRoot>
      <Breadcrumbs current={client.name} params={params} />
      <PageTitle title={client.name}>
        <span className="badge badge-ghost badge-sm">{client.code}</span>
        <StatusBadge active={client.active} />
        <DocumentGenerator source="client" id={client.id} />
        {pager && <RecordPager position={pager.position} total={pager.total} previousHref={recordHref(pager.previousId)} nextHref={recordHref(pager.nextId)} />}
      </PageTitle>
      <PendingSwap skeleton={<FormSkeleton />}>
        {/* Se vuelve a montar con los datos nuevos después de guardar */}
        <ClientForm
          key={client.updatedAt}
          client={client}
          labels={labels}
          users={users}
          shippingMethods={shippingMethods}
          taxes={taxes}
          canEdit={access.update}
          fieldAccess={access.fields}
        />
      </PendingSwap>
    </PendingNavigationRoot>
  );
}

async function NewClient({ access }: { access: IModuleAccess }) {
  if (!access.create) return <StateMessage variant="forbidden" message="No tienes permiso para dar de alta clientes." />;
  const { labels, users, shippingMethods, taxes } = await formData();
  return (
    <>
      <Breadcrumbs current="Nuevo" />
      <PageTitle title="Nuevo cliente" />
      <ClientForm key="new" labels={labels} users={users} shippingMethods={shippingMethods} taxes={taxes} canEdit fieldAccess={access.fields} />
    </>
  );
}

async function ClientsView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === CLIENTS_MODULE)) {
    return <StateMessage variant="forbidden" message="No tienes acceso al catálogo de clientes. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  // Permisos del usuario en Clientes (el dueño todo; el back también lo valida)
  const access = moduleAccess(user, CLIENTS_MODULE);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver los clientes." />;

  // ?id= ficha | ?view_type=form (sin id) alta | sin nada la lista
  const { id, page, limit, view } = parseListParams(params);
  if (id) return <ClientDetail id={id} access={access} params={params} />;
  if (params.view_type === "form") return <NewClient access={access} />;

  const res = await fetchClients({ page, limit }, parseClientFilters(params), parseListOrder(params));
  if (!res.success) return <StateMessage variant="error" message={res.message} />;
  return (
    <PendingNavigationRoot>
      <ClientsList clients={res.data ?? []} total={res.total ?? 0} page={res.page ?? page} limit={res.limit ?? limit} view={view} access={access} />
    </PendingNavigationRoot>
  );
}

export default function PageClients({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando clientes..." />}>
      <ClientsView searchParams={searchParams} />
    </Suspense>
  );
}
