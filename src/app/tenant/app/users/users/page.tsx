import Link from "next/link";
import { Suspense } from "react";
import { fetchBranches } from "@/app/actions/branches-actions";
import { fetchPermissionsCatalog, fetchTenantUsers, fetchUserWarehouseOptions, findTenantUserById } from "@/app/actions/tenant-users-actions";
import TenantUserForm from "@/components/tenantUsers/TenantUserForm";
import TenantUsersList from "@/components/tenantUsers/TenantUsersList";
import LoadingPage from "@/components/ui/LoadingPage";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import RecordPager from "@/components/ui/navigation/RecordPager";
import PageTitle from "@/components/ui/PageTitle";
import { FormSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import StatusBadge from "@/components/ui/StatusBadge";
import { BRANCHES_MODULE } from "@/lib/branches/routes";
import { listHref, parseListParams, type RawSearchParams } from "@/lib/listParams";
import { Copy } from "lucide-react";
import { copyTenantUserHref, TENANT_USERS_MODULE, TENANT_USERS_PATH } from "@/lib/tenantUsers/routes";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const Breadcrumbs = ({ current, params = {} }: { current: string; params?: RawSearchParams }) => (
  <div className="breadcrumbs mb-2 text-sm">
    <ul>
      <li><Link href={listHref(TENANT_USERS_PATH, params)}>Usuarios</Link></li>
      <li>{current}</li>
    </ul>
  </div>
);

async function TenantUsersView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user: me, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === TENANT_USERS_MODULE)) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de usuarios. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  // Permisos de quien entra en Usuarios (el dueño todo; el back también lo valida)
  const access = moduleAccess(me, TENANT_USERS_MODULE);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver los usuarios." />;
  const actor = { role: me.role, permissions: me.permissions ?? {} };
  const withBranches = modules.some((module) => module.key === BRANCHES_MODULE);
  const { id, search, active } = parseListParams(params);
  const isNew = !id && params.view_type === "form";
  // Alta copiando a otro usuario (?copy=<id>): se toma su puesto, sucursales, almacenes y permisos
  const copyId = isNew && typeof params.copy === "string" ? params.copy : null;
  const filters = search || active !== undefined;

  const [catalogRes, branchesRes, warehousesRes, all, detail, filtered] = await Promise.all([
    fetchPermissionsCatalog(),
    withBranches ? fetchBranches() : null,
    withBranches && (id || isNew) ? fetchUserWarehouseOptions() : null,
    fetchTenantUsers(),
    id ? findTenantUserById(id) : null,
    filters ? fetchTenantUsers({ search, active }) : null,
  ]);
  const copyRes = copyId ? await findTenantUserById(copyId) : null;
  const copyOf = copyRes?.success && copyRes.data && copyRes.data.role !== "owner" ? copyRes.data : undefined;
  if (!all.success) return <StateMessage variant="error" message={all.message} />;
  const branches = branchesRes?.success ? (branchesRes.data ?? []) : [];
  const warehouses = warehousesRes?.success ? (warehousesRes.data ?? []) : [];
  const catalog = catalogRes.success ? (catalogRes.data ?? []) : [];
  // De quién se pueden copiar permisos: los demás usuarios que no son el dueño
  const sources = (all.data ?? [])
    .filter((item) => item.role !== "owner" && item.id !== id)
    .map(({ id: userId, name, permissions }) => ({ id: userId, name, permissions: permissions ?? {} }));
  // Puestos que ya existen en la empresa, sin repetir y en orden alfabético
  const positions = [...new Set((all.data ?? []).map((item) => item.position?.trim()).filter((position): position is string => !!position))].sort(
    (a, b) => a.localeCompare(b, "es"),
  );
  const formProps = { positions, branches, warehouses, withBranches, selfId: me.id, catalog, sources, actor, fieldAccess: access.fields };

  if (detail) {
    if (!detail.success || !detail.data) return <StateMessage variant="error" message={detail.message} />;
    const user = detail.data;
    const list = (filtered?.success ? filtered.data : all.data) ?? [];
    const index = list.findIndex((item) => item.id === user.id);
    const recordHref = (item?: { id: string }) => (item ? listHref(TENANT_USERS_PATH, params, { id: item.id }) : null);
    return (
      <PendingNavigationRoot>
        <Breadcrumbs current={user.name} params={params} />
        <PageTitle title={user.name}>
          {user.role === "owner" && <span className="badge badge-neutral badge-sm">Dueño</span>}
          <StatusBadge active={user.active} />
          {access.create && user.role !== "owner" && (
            <Link href={copyTenantUserHref(user.id)} className="btn btn-outline btn-sm" title="Nuevo usuario con su puesto, sucursales, almacenes y permisos">
              <Copy className="size-4" /> Duplicar
            </Link>
          )}
          {index >= 0 && (
            <RecordPager position={index + 1} total={list.length} previousHref={recordHref(list[index - 1])} nextHref={recordHref(list[index + 1])} />
          )}
        </PageTitle>
        <PendingSwap skeleton={<FormSkeleton fields={4} tabs={2} />}>
          <TenantUserForm key={user.updatedAt} user={user} {...formProps} canEdit={access.update} />
        </PendingSwap>
      </PendingNavigationRoot>
    );
  }

  if (isNew) {
    if (!access.create) return <StateMessage variant="forbidden" message="No tienes permiso para dar de alta usuarios." />;
    return (
      <>
        <Breadcrumbs current="Nuevo" />
        <PageTitle title={copyOf ? `Nuevo usuario (copia de ${copyOf.name})` : "Nuevo usuario"} />
        {copyOf && (
          <div role="note" className="alert alert-info alert-soft mb-3 text-sm">
            Se copiaron el puesto, las sucursales, los almacenes y los permisos de {copyOf.name}. Captura el nombre y el correo del usuario
            nuevo; revisa los permisos antes de guardar.
          </div>
        )}
        <TenantUserForm key={copyOf ? `copy-${copyOf.id}` : "new"} {...formProps} copyOf={copyOf} canEdit />
      </>
    );
  }

  const shown = filtered ?? all;
  if (!shown.success) return <StateMessage variant="error" message={shown.message} />;
  return <TenantUsersList users={shown.data ?? []} branches={branches} withBranches={withBranches} canCreate={access.create} />;
}

export default function PageTenantUsers({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando usuarios..." />}>
      <TenantUsersView searchParams={searchParams} />
    </Suspense>
  );
}
