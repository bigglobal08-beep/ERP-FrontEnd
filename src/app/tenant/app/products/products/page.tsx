import Link from "next/link";
import { Suspense } from "react";
import { fetchProductLabels, fetchProductNeighbors, fetchProducts, findProductById } from "@/app/actions/products-actions";
import { findSatProductKey } from "@/app/actions/sat-actions";
import { fetchTaxes } from "@/app/actions/taxes-actions";
import { fetchUoms } from "@/app/actions/uoms-actions";
import ProductForm from "@/components/products/ProductForm";
import ProductsList from "@/components/products/ProductsList";
import { parseProductFilters } from "@/lib/products/filters";
import { PRODUCTS_MODULE, PRODUCTS_PATH } from "@/lib/products/routes";
import { PURCHASES_PERMISSION, PURCHASES_REQUIRED_MODULES } from "@/lib/purchases/routes";
import { SALES_PERMISSION, SALES_REQUIRED_MODULES } from "@/lib/sales/routes";
import LabelPrintButton from "@/components/ui/labels/LabelPrintButton";
import LoadingPage from "@/components/ui/LoadingPage";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import RecordPager from "@/components/ui/navigation/RecordPager";
import { FormSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StatusBadge from "@/components/ui/StatusBadge";
import { listHref, parseListOrder, parseListParams, type RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";
import type { IModuleAccess } from "@/lib/tenantAuth/interface";

// El regreso a la lista conserva sus filtros (búsqueda, estatus, página y vista)
const Breadcrumbs = ({ current, params = {} }: { current: string; params?: RawSearchParams }) => (
  <div className="breadcrumbs mb-2 text-sm">
    <ul>
      <li><Link href={listHref(PRODUCTS_PATH, params)}>Productos</Link></li>
      <li>{current}</li>
    </ul>
  </div>
);

async function ProductDetail({
  id,
  access,
  params,
  history,
}: {
  id: string;
  access: IModuleAccess;
  params: RawSearchParams;
  history: { purchases: boolean; sales: boolean };
}) {
  const [res, labels, uoms, taxes, neighbors] = await Promise.all([
    findProductById(id),
    fetchProductLabels(),
    fetchUoms(),
    fetchTaxes(),
    // Anterior y siguiente con los mismos filtros con los que se abrió desde la lista
    fetchProductNeighbors(id, parseProductFilters(params), parseListOrder(params)),
  ]);
  if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
  const product = res.data;
  // Descripción de su clave SAT (si el catálogo ya está cargado)
  const satKey = product.satProductKey ? await findSatProductKey(product.satProductKey) : null;
  const pager = neighbors.success ? neighbors.data : null;
  const recordHref = (otherId: string | null) => (otherId ? listHref(PRODUCTS_PATH, params, { id: otherId }) : null);

  // ‹ › navega con skeleton del formulario mientras llega el otro registro
  return (
    <PendingNavigationRoot>
      <Breadcrumbs current={product.name} params={params} />
      <PageTitle title={product.name}>
        <StatusBadge active={product.active} />
        <LabelPrintButton type="label-product" rows={[{ id: product.id, name: product.name, detail: product.sku ?? undefined, copies: 1 }]} />
        {pager && (
          <RecordPager
            position={pager.position}
            total={pager.total}
            previousHref={recordHref(pager.previousId)}
            nextHref={recordHref(pager.nextId)}
          />
        )}
      </PageTitle>
      {/* Se vuelve a montar con los datos nuevos después de guardar */}
      <PendingSwap skeleton={<FormSkeleton />}>
      <ProductForm
        key={product.updatedAt}
        product={product}
        labels={labels}
        uoms={uoms.data ?? []}
        taxes={taxes.data ?? []}
        satProductKey={satKey?.success ? (satKey.data ?? null) : null}
        canEdit={access.update}
        fieldAccess={access.fields}
        history={history}
      />
      </PendingSwap>
    </PendingNavigationRoot>
  );
}

async function NewProduct({ access }: { access: IModuleAccess }) {
  // El back también lo valida
  if (!access.create) {
    return <StateMessage variant="forbidden" message="No tienes permiso para crear productos." />;
  }
  const [labels, uoms, taxes] = await Promise.all([fetchProductLabels(), fetchUoms(), fetchTaxes()]);
  return (
    <>
      <Breadcrumbs current="Nuevo" />
      <PageTitle title="Nuevo producto" />
      <ProductForm key="new" labels={labels} uoms={uoms.data ?? []} taxes={taxes.data ?? []} canEdit fieldAccess={access.fields} />
    </>
  );
}

async function ProductsView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === PRODUCTS_MODULE)) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de productos. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  // Permisos del usuario en Productos (el dueño todo; el back también lo valida)
  const access = moduleAccess(user, PRODUCTS_MODULE);

  // ?id= ficha | ?view_type=form (sin id) alta | sin nada la lista
  const { id, page, limit, view } = parseListParams(params);
  // Pestañas Compras y Ventas de la ficha: con sus módulos contratados y permiso de ver (el back también lo valida)
  const contracted = new Set(modules.map((module) => module.key));
  const history = {
    purchases: PURCHASES_REQUIRED_MODULES.every((key) => contracted.has(key)) && moduleAccess(user, PURCHASES_PERMISSION).read,
    sales: SALES_REQUIRED_MODULES.every((key) => contracted.has(key)) && moduleAccess(user, SALES_PERMISSION).read,
  };
  if (id) return <ProductDetail id={id} access={access} params={params} history={history} />;
  if (params.view_type === "form") return <NewProduct access={access} />;

  const [res, uoms, taxes] = await Promise.all([fetchProducts({ page, limit }, parseProductFilters(params), parseListOrder(params)), fetchUoms(), fetchTaxes()]);
  if (!res.success) return <StateMessage variant="error" message={res.message} />;

  // Buscar, filtrar, ordenar y paginar muestran el skeleton de la lista mientras llega el resultado
  return (
    <PendingNavigationRoot>
    <ProductsList
      products={res.data ?? []}
      total={res.total ?? 0}
      page={res.page ?? page}
      limit={res.limit ?? limit}
      view={view}
      access={access}
      uoms={uoms.data ?? []}
      taxes={taxes.data ?? []}
    />
    </PendingNavigationRoot>
  );
}

export default function PageProducts({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando productos..." />}>
      <ProductsView searchParams={searchParams} />
    </Suspense>
  );
}
