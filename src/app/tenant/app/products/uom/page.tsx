import Link from "next/link";
import { Suspense } from "react";
import { findSatUnitKey } from "@/app/actions/sat-actions";
import { fetchUoms, findUomById } from "@/app/actions/uoms-actions";
import UomForm from "@/components/uoms/UomForm";
import UomsList from "@/components/uoms/UomsList";
import { UOMS_PATH } from "@/lib/uoms/routes";
import LoadingPage from "@/components/ui/LoadingPage";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import RecordPager from "@/components/ui/navigation/RecordPager";
import StatusBadge from "@/components/ui/StatusBadge";
import { listHref, parseListParams, type RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";
import { uomReferences } from "@/lib/uoms/interface";

// El regreso a la lista conserva sus filtros
const Breadcrumbs = ({ current, params = {} }: { current: string; params?: RawSearchParams }) => (
  <div className="breadcrumbs mb-2 text-sm">
    <ul>
      <li><Link href={listHref(UOMS_PATH, params)}>Unidades de medida</Link></li>
      <li>{current}</li>
    </ul>
  </div>
);

async function UomsView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === "products")) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de productos. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  // Submenú con permisos propios (el back también lo valida)
  const access = moduleAccess(user, "products-uoms");
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver unidades de medida." />;
  const canEdit = access.update;
  const { id, search, active } = parseListParams(params);
  const isNew = !id && params.view_type === "form";

  // Las referencias de cada categoría salen del catálogo completo (equivalencias y ayudas del formulario)
  const filters = search || active !== undefined;
  const [all, detail, filtered] = await Promise.all([
    fetchUoms(),
    id ? findUomById(id) : null,
    filters ? fetchUoms({ search, active }) : null,
  ]);
  if (!all.success) return <StateMessage variant="error" message={all.message} />;
  const references = uomReferences(all.data ?? []);

  if (detail) {
    if (!detail.success || !detail.data) return <StateMessage variant="error" message={detail.message} />;
    const uom = detail.data;
    const satKey = uom.satUnitKey ? await findSatUnitKey(uom.satUnitKey) : null;
    // Paginador: la misma lista (y orden) que se ve en la pantalla de unidades, con sus filtros
    const list = (filtered?.success ? filtered.data : all.data) ?? [];
    const index = list.findIndex((item) => item.id === uom.id);
    const recordHref = (item?: { id: string }) => (item ? listHref(UOMS_PATH, params, { id: item.id }) : null);
    return (
      <>
        <Breadcrumbs current={uom.name} params={params} />
        <PageTitle title={uom.name}>
          {uom.isReference && <span className="badge badge-neutral badge-sm">Referencia</span>}
          <StatusBadge active={uom.active} feminine />
          {index >= 0 && (
            <RecordPager
              position={index + 1}
              total={list.length}
              previousHref={recordHref(list[index - 1])}
              nextHref={recordHref(list[index + 1])}
            />
          )}
        </PageTitle>
        {/* Se vuelve a montar con los datos nuevos después de guardar */}
        <UomForm
          key={uom.updatedAt}
          uom={uom}
          references={references}
          satUnitKey={satKey?.success ? (satKey.data ?? null) : null}
          canEdit={canEdit}
        />
      </>
    );
  }

  if (isNew) {
    if (!access.create) {
      return <StateMessage variant="forbidden" message="No tienes permiso para crear unidades." />;
    }
    return (
      <>
        <Breadcrumbs current="Nueva" />
        <PageTitle title="Nueva unidad" />
        <UomForm key="new" references={references} canEdit />
      </>
    );
  }

  const shown = filtered ?? all;
  if (!shown.success) return <StateMessage variant="error" message={shown.message} />;
  return <UomsList uoms={shown.data ?? []} references={references} canCreate={access.create} />;
}

export default function PageUoms({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando unidades..." />}>
      <UomsView searchParams={searchParams} />
    </Suspense>
  );
}
