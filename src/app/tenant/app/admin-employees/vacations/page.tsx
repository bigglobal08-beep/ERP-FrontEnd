import { Suspense } from "react";
import { fetchEmployeeFormOptions } from "@/app/actions/employees-actions";
import { fetchVacations } from "@/app/actions/vacations-actions";
import VacationsScreen from "@/components/adminEmployees/vacations/VacationsScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import { companyTimeZone } from "@/lib/adminEmployees/companyTimeZone";
import { parsePermitFilters } from "@/lib/adminEmployees/permitParams";
import { EMPLOYEES_MODULE, VACATIONS_PERMISSION } from "@/lib/adminEmployees/routes";
import { parseListParams, type RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

async function VacationsView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  // Permisos de la sección (el dueño todo; el back también lo valida). RH no pide ni firma aquí: eso es en el portal
  const access = moduleAccess(user, VACATIONS_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver las vacaciones." />;

  const { page, limit } = parseListParams(params);
  // Mismos filtros de la URL que Permisos (fechas, empleado, departamento y estado)
  const { from, to, employeeId, departmentId, status } = parsePermitFilters(params);
  const [list, options, timeZone] = await Promise.all([
    fetchVacations({ page, limit, from, to, employeeId, departmentId, status }),
    // Catálogo del filtro de departamento: pide permiso de ver Empleados; sin él, ese filtro no se muestra
    fetchEmployeeFormOptions(),
    companyTimeZone(),
  ]);

  return (
    <VacationsScreen
      vacations={list.data ?? []}
      total={list.total ?? 0}
      page={list.page ?? page}
      limit={list.limit ?? limit}
      error={list.success ? null : list.message}
      departments={options.success ? (options.data?.departments ?? []) : []}
      timeZone={timeZone}
      canCreate={access.create}
      canDelete={access.delete}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/admin-employees/vacations por el rewrite de proxy.ts
export default function PageVacations({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando vacaciones..." />}>
      <VacationsView searchParams={searchParams} />
    </Suspense>
  );
}
