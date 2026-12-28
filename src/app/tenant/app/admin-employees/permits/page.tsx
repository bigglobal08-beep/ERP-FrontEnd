import { Suspense } from "react";
import { fetchPermissionTypes } from "@/app/actions/employee-settings-actions";
import { fetchEmployeeFormOptions } from "@/app/actions/employees-actions";
import { fetchPermits } from "@/app/actions/permits-actions";
import PermitsScreen from "@/components/adminEmployees/permits/PermitsScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import { companyTimeZone } from "@/lib/adminEmployees/companyTimeZone";
import { parsePermitFilters } from "@/lib/adminEmployees/permitParams";
import { EMPLOYEES_MODULE, PERMITS_PERMISSION } from "@/lib/adminEmployees/routes";
import { parseListParams, type RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

async function PermitsView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  // Permisos de la sección (el dueño todo; el back también lo valida). RH no crea ni firma aquí: eso es en el portal
  const access = moduleAccess(user, PERMITS_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver los permisos." />;

  const { page, limit } = parseListParams(params);
  const { from, to, employeeId, departmentId, typeId, mode, status } = parsePermitFilters(params);
  const [list, types, options, timeZone] = await Promise.all([
    fetchPermits({ page, limit, from, to, employeeId, departmentId, typeId, mode, status }),
    // Catálogos de los filtros: piden permiso de ver la Configuración o Empleados; sin él, ese filtro no se muestra
    fetchPermissionTypes(),
    fetchEmployeeFormOptions(),
    companyTimeZone(),
  ]);

  return (
    <PermitsScreen
      permits={list.data ?? []}
      total={list.total ?? 0}
      page={list.page ?? page}
      limit={list.limit ?? limit}
      error={list.success ? null : list.message}
      types={types.success ? (types.data ?? []) : []}
      departments={options.success ? (options.data?.departments ?? []) : []}
      timeZone={timeZone}
      canDelete={access.delete}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/admin-employees/permits por el rewrite de proxy.ts
export default function PagePermits({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando permisos..." />}>
      <PermitsView searchParams={searchParams} />
    </Suspense>
  );
}
