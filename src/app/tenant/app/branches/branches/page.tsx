import Link from "next/link";
import { Suspense } from "react";
import { fetchBranches, fetchTenantUserOptions, findBranchById } from "@/app/actions/branches-actions";
import BranchDelete from "@/components/branches/BranchDelete";
import BranchesList from "@/components/branches/BranchesList";
import BranchForm from "@/components/branches/BranchForm";
import BranchWarehouses from "@/components/warehouses/BranchWarehouses";
import { fetchWarehouses } from "@/app/actions/warehouses-actions";
import { WAREHOUSES_PERMISSION } from "@/lib/warehouses/routes";
import { INVENTORY_MODULE } from "@/lib/inventory/routes";
import LoadingPage from "@/components/ui/LoadingPage";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import RecordPager from "@/components/ui/navigation/RecordPager";
import PageTitle from "@/components/ui/PageTitle";
import { FormSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import StatusBadge from "@/components/ui/StatusBadge";
import { BRANCHES_MODULE, BRANCHES_PATH } from "@/lib/branches/routes";
import { companyTimeZoneOrNull } from "@/lib/adminEmployees/companyTimeZone";
import { EMPLOYEE_CONFIG_PERMISSION, EMPLOYEES_MODULE } from "@/lib/adminEmployees/routes";
import { listHref, parseListParams, type RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

// El regreso a la lista conserva sus filtros
const Breadcrumbs = ({ current, params = {} }: { current: string; params?: RawSearchParams }) => (
  <div className="breadcrumbs mb-2 text-sm">
    <ul>
      <li><Link href={listHref(BRANCHES_PATH, params)}>Sucursales</Link></li>
      <li>{current}</li>
    </ul>
  </div>
);

async function BranchesView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === BRANCHES_MODULE)) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de sucursales. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  // Permisos del usuario en Sucursales (el dueño todo; el back también lo valida)
  const access = moduleAccess(user, BRANCHES_MODULE);
  const canEdit = access.update;
  const { id, search, active } = parseListParams(params);
  const isNew = !id && params.view_type === "form";
  const filters = search || active !== undefined;

  // Todas: para elegir de cuál se surte y para el nombre de la que surte a cada una (son pocas)
  const warehouseAccess = moduleAccess(user, WAREHOUSES_PERMISSION);
  // Zona de la empresa para la opción "La de la empresa (…)": pide el módulo de empleados y ver su Configuración
  const withCompanyZone =
    (!!id || isNew) && modules.some((module) => module.key === EMPLOYEES_MODULE) && moduleAccess(user, EMPLOYEE_CONFIG_PERMISSION).read;
  const [all, users, detail, filtered, warehouses, companyTimezone] = await Promise.all([
    fetchBranches(),
    fetchTenantUserOptions(),
    id ? findBranchById(id) : null,
    filters ? fetchBranches({ search, active }) : null,
    // Almacenes de la sucursal abierta (quien ve Sucursales también los ve), solo con el módulo Inventario
    id && modules.some((module) => module.key === INVENTORY_MODULE) ? fetchWarehouses({ branchId: id }) : null,
    withCompanyZone ? companyTimeZoneOrNull() : null,
  ]);
  if (!all.success) return <StateMessage variant="error" message={all.message} />;
  const branches = all.data ?? [];
  const userOptions = users.success ? (users.data ?? []) : [];

  if (detail) {
    if (!detail.success || !detail.data) return <StateMessage variant="error" message={detail.message} />;
    const branch = detail.data;
    // Paginador: la misma lista (y orden) de la pantalla de sucursales, con sus filtros
    const list = (filtered?.success ? filtered.data : branches) ?? [];
    const index = list.findIndex((item) => item.id === branch.id);
    const recordHref = (item?: { id: string }) => (item ? listHref(BRANCHES_PATH, params, { id: item.id }) : null);
    return (
      <PendingNavigationRoot>
        <Breadcrumbs current={branch.name} params={params} />
        <PageTitle title={branch.name}>
          {branch.isMain && <span className="badge badge-neutral badge-sm">Matriz</span>}
          <StatusBadge active={branch.active} feminine />
          {index >= 0 && (
            <RecordPager
              position={index + 1}
              total={list.length}
              previousHref={recordHref(list[index - 1])}
              nextHref={recordHref(list[index + 1])}
            />
          )}
        </PageTitle>
        <PendingSwap skeleton={<FormSkeleton />}>
          {/* Se vuelve a montar con los datos nuevos después de guardar */}
          <BranchForm
            key={branch.updatedAt}
            branch={branch}
            branches={branches}
            users={userOptions}
            canEdit={canEdit}
            fieldAccess={access.fields}
            companyTimezone={companyTimezone}
            warehouses={
              warehouses?.success ? (
                <BranchWarehouses
                  branchId={branch.id}
                  branchActive={branch.active}
                  warehouses={warehouses.data ?? []}
                  users={userOptions}
                  canCreate={warehouseAccess.create}
                />
              ) : undefined
            }
          />
          {access.delete && <BranchDelete branch={branch} />}
        </PendingSwap>
      </PendingNavigationRoot>
    );
  }

  if (isNew) {
    if (!access.create) {
      return <StateMessage variant="forbidden" message="No tienes permiso para crear sucursales." />;
    }
    return (
      <>
        <Breadcrumbs current="Nueva" />
        <PageTitle title="Nueva sucursal" />
        <BranchForm key="new" branches={branches} users={userOptions} canEdit fieldAccess={access.fields} companyTimezone={companyTimezone} />
      </>
    );
  }

  const shown = filtered ?? all;
  if (!shown.success) return <StateMessage variant="error" message={shown.message} />;
  return <BranchesList branches={shown.data ?? []} users={userOptions} canCreate={access.create} />;
}

export default function PageBranches({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando sucursales..." />}>
      <BranchesView searchParams={searchParams} />
    </Suspense>
  );
}
