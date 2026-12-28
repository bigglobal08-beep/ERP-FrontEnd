import Link from "next/link";
import { Suspense } from "react";
import { fetchTaxes, findTaxById } from "@/app/actions/taxes-actions";
import TaxForm from "@/components/taxes/TaxForm";
import TaxesList from "@/components/taxes/TaxesList";
import LoadingPage from "@/components/ui/LoadingPage";
import RecordPager from "@/components/ui/navigation/RecordPager";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import StatusBadge from "@/components/ui/StatusBadge";
import { listHref, parseListParams, type RawSearchParams } from "@/lib/listParams";
import { TAXES_PATH } from "@/lib/taxes/routes";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

// El regreso a la lista conserva sus filtros
const Breadcrumbs = ({ current, params = {} }: { current: string; params?: RawSearchParams }) => (
  <div className="breadcrumbs mb-2 text-sm">
    <ul>
      <li><Link href={listHref(TAXES_PATH, params)}>Impuestos</Link></li>
      <li>{current}</li>
    </ul>
  </div>
);

async function TaxesView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === "products")) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de productos. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  // Submenú con permisos propios (el back también lo valida)
  const access = moduleAccess(user, "products-taxes");
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver impuestos." />;
  const canEdit = access.update;
  const { id, search, active } = parseListParams(params);
  const isNew = !id && params.view_type === "form";

  const [list, detail] = await Promise.all([fetchTaxes({ search, active }), id ? findTaxById(id) : null]);
  if (!list.success) return <StateMessage variant="error" message={list.message} />;
  const taxes = list.data ?? [];

  if (detail) {
    if (!detail.success || !detail.data) return <StateMessage variant="error" message={detail.message} />;
    const tax = detail.data;
    // Paginador: la misma lista (y orden) de la pantalla, con sus filtros
    const index = taxes.findIndex((item) => item.id === tax.id);
    const recordHref = (item?: { id: string }) => (item ? listHref(TAXES_PATH, params, { id: item.id }) : null);
    return (
      <>
        <Breadcrumbs current={tax.name} params={params} />
        <PageTitle title={tax.name}>
          <StatusBadge active={tax.active} />
          {index >= 0 && (
            <RecordPager
              position={index + 1}
              total={taxes.length}
              previousHref={recordHref(taxes[index - 1])}
              nextHref={recordHref(taxes[index + 1])}
            />
          )}
        </PageTitle>
        {/* Se vuelve a montar con los datos nuevos después de guardar */}
        <TaxForm key={tax.updatedAt} tax={tax} canEdit={canEdit} />
      </>
    );
  }

  if (isNew) {
    if (!access.create) return <StateMessage variant="forbidden" message="No tienes permiso para crear impuestos." />;
    return (
      <>
        <Breadcrumbs current="Nuevo" />
        <PageTitle title="Nuevo impuesto" />
        <TaxForm key="new" canEdit />
      </>
    );
  }

  return <TaxesList taxes={taxes} canCreate={access.create} />;
}

export default function PageTaxes({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando impuestos..." />}>
      <TaxesView searchParams={searchParams} />
    </Suspense>
  );
}
