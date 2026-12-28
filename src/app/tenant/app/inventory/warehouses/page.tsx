import Link from "next/link";
import { Suspense } from "react";
import { fetchTenantUserOptions } from "@/app/actions/branches-actions";
import { fetchLocations, fetchWarehouseBranches, fetchWarehouses, findWarehouseById } from "@/app/actions/warehouses-actions";
import LoadingPage from "@/components/ui/LoadingPage";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import RecordPager from "@/components/ui/navigation/RecordPager";
import PageTitle from "@/components/ui/PageTitle";
import { FormSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import StatusBadge from "@/components/ui/StatusBadge";
import WarehouseDelete from "@/components/warehouses/WarehouseDelete";
import WarehouseForm from "@/components/warehouses/WarehouseForm";
import WarehouseLocations from "@/components/warehouses/WarehouseLocations";
import WarehousesList from "@/components/warehouses/WarehousesList";
import { BRANCHES_PATH, branchHref } from "@/lib/branches/routes";
import { INVENTORY_REQUIRED_MODULES } from "@/lib/inventory/routes";
import { listHref, parseListParams, type RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";
import { WAREHOUSES_PATH, WAREHOUSES_PERMISSION } from "@/lib/warehouses/routes";

type Crumb = { label: string; href?: string };

const Breadcrumbs = ({ items }: { items: Crumb[] }) => (
  <div className="breadcrumbs mb-2 text-sm">
    <ul>
      {items.map((item) => (
        <li key={item.label}>{item.href ? <Link href={item.href}>{item.label}</Link> : item.label}</li>
      ))}
    </ul>
  </div>
);

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

async function WarehousesView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!INVENTORY_REQUIRED_MODULES.every((key) => modules.some((module) => module.key === key))) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Inventario. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  // Permisos del usuario en Almacenes (el dueño todo; el back también lo valida)
  const access = moduleAccess(user, WAREHOUSES_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver almacenes." />;
  const { id, search, active } = parseListParams(params);
  const isNew = !id && params.view_type === "form";
  const branchId = first(params.branch_id) || null;
  const listCrumb = { label: "Almacenes", href: listHref(WAREHOUSES_PATH, params) };

  if (id || isNew) {
    const [branchesRes, users, detail, list, allWarehouses] = await Promise.all([
      fetchWarehouseBranches(),
      fetchTenantUserOptions(),
      id ? findWarehouseById(id) : null,
      id ? fetchWarehouses({ search, active }) : null,
      // Para "Recibe traspasos de"
      fetchWarehouses({}),
    ]);
    const warehouseOptions = allWarehouses.success ? (allWarehouses.data ?? []) : [];
    if (!branchesRes.success) return <StateMessage variant="error" message={branchesRes.message} />;
    const branches = branchesRes.data ?? [];
    const userOptions = users.success ? (users.data ?? []) : [];

    if (detail) {
      if (!detail.success || !detail.data) return <StateMessage variant="error" message={detail.message} />;
      const warehouse = detail.data;
      const locations = warehouse.usesLocations ? await fetchLocations(warehouse.id) : null;
      // Paginador: la misma lista (y orden) de la pantalla de almacenes, con su búsqueda
      const items = (list?.success ? list.data : []) ?? [];
      const index = items.findIndex((item) => item.id === warehouse.id);
      const recordHref = (item?: { id: string }) => (item ? listHref(WAREHOUSES_PATH, params, { id: item.id }) : null);
      return (
        <PendingNavigationRoot>
          <Breadcrumbs items={[listCrumb, { label: warehouse.name }]} />
          <PageTitle title={warehouse.name}>
            {warehouse.branchName && (
              <Link href={branchHref(warehouse.branchId)} className="badge badge-neutral badge-sm hover:underline">
                {warehouse.branchName}
              </Link>
            )}
            <StatusBadge active={warehouse.active} />
            {index >= 0 && (
              <RecordPager position={index + 1} total={items.length} previousHref={recordHref(items[index - 1])} nextHref={recordHref(items[index + 1])} />
            )}
          </PageTitle>
          <PendingSwap skeleton={<FormSkeleton />}>
            {/* Se vuelve a montar con los datos nuevos después de guardar */}
            <WarehouseForm
              key={warehouse.updatedAt}
              warehouse={warehouse}
              branches={branches}
              users={userOptions}
              warehouses={warehouseOptions}
              canEdit={access.update}
              fieldAccess={access.fields}
              locations={
                locations ? (
                  locations.success ? (
                    <WarehouseLocations warehouseId={warehouse.id} warehouseActive={warehouse.active} locations={locations.data ?? []} canManage={access.update} />
                  ) : (
                    <StateMessage variant="error" message={locations.message} />
                  )
                ) : undefined
              }
            />
            {access.delete && <WarehouseDelete warehouse={warehouse} />}
          </PendingSwap>
        </PendingNavigationRoot>
      );
    }

    if (!access.create) return <StateMessage variant="forbidden" message="No tienes permiso para crear almacenes." />;
    // Desde la ficha de una sucursal: nace ligado a ella y al guardar regresa a la sucursal
    const branch = branchId ? branches.find((item) => item.id === branchId) : null;
    if (branchId && !branch) return <StateMessage variant="error" message="La sucursal no existe." />;
    if (branch && !branch.active) return <StateMessage variant="error" message={`${branch.name} está archivada: no se le pueden agregar almacenes.`} />;
    return (
      <>
        <Breadcrumbs
          items={
            branch
              ? [{ label: "Sucursales", href: BRANCHES_PATH }, { label: branch.name, href: branchHref(branch.id) }, { label: "Nuevo almacén" }]
              : [listCrumb, { label: "Nuevo" }]
          }
        />
        <PageTitle title={branch ? `Nuevo almacén en ${branch.name}` : "Nuevo almacén"} />
        <WarehouseForm
          key={`new-${branch?.id ?? ""}`}
          branch={branch}
          branches={branches}
          users={userOptions}
          warehouses={warehouseOptions}
          canEdit
          fieldAccess={access.fields}
          returnHref={branch ? branchHref(branch.id) : undefined}
        />
      </>
    );
  }

  const [shown, users] = await Promise.all([fetchWarehouses({ search, active }), fetchTenantUserOptions()]);
  if (!shown.success) return <StateMessage variant="error" message={shown.message} />;
  return <WarehousesList warehouses={shown.data ?? []} users={users.success ? (users.data ?? []) : []} canCreate={access.create} />;
}

export default function PageWarehouses({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando almacenes..." />}>
      <WarehousesView searchParams={searchParams} />
    </Suspense>
  );
}
