import { Suspense } from "react";
import { fetchDirectory } from "@/app/actions/devices-actions";
import { fetchEmployeeFormOptions } from "@/app/actions/employees-actions";
import DirectoryScreen from "@/components/adminEmployees/directory/DirectoryScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import { DIRECTORY_PERMISSION, EMPLOYEES_MODULE, EMPLOYEES_PERMISSION } from "@/lib/adminEmployees/routes";
import { BRANCHES_MODULE } from "@/lib/branches/routes";
import { parseListParams, type RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
// Ids de Mongo: uno inválido en la URL se ignora en vez de provocar un 400
const OBJECT_ID = /^[a-f\d]{24}$/i;
const objectId = (value: string | undefined) => (value && OBJECT_ID.test(value) ? value : undefined);

async function DirectoryView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return (
      <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />
    );
  }
  if (!moduleAccess(user, DIRECTORY_PERMISSION).read) {
    return <StateMessage variant="forbidden" message="No tienes permiso para ver el directorio." />;
  }
  const withBranches = modules.some((module) => module.key === BRANCHES_MODULE);
  const { page, limit, search } = parseListParams(params);
  const [list, optionsRes] = await Promise.all([
    fetchDirectory({
      page,
      limit,
      search: search || undefined,
      departmentId: objectId(first(params.departmentId)),
      branchId: withBranches ? objectId(first(params.branchId)) : undefined,
      withContact: first(params.withContact) === "true" || undefined,
    }),
    // Departamentos y sucursales: el back los da a quien lee Empleados; sin ese permiso no salen esos filtros
    moduleAccess(user, EMPLOYEES_PERMISSION).read ? fetchEmployeeFormOptions() : null,
  ]);
  const options = optionsRes?.success ? optionsRes.data : null;

  return (
    <DirectoryScreen
      entries={list.data ?? []}
      total={list.total ?? 0}
      page={list.page ?? page}
      limit={list.limit ?? limit}
      error={list.success ? null : list.message}
      departments={options?.departments ?? []}
      branches={withBranches ? (options?.branches ?? []) : []}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/admin-employees/directory por el rewrite de proxy.ts
export default function PageDirectory({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando directorio..." />}>
      <DirectoryView searchParams={searchParams} />
    </Suspense>
  );
}
