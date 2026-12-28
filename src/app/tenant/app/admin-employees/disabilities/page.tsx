import { Suspense } from "react";
import { fetchDisabilities, findDisability } from "@/app/actions/disabilities-actions";
import { fetchEmployeeFormOptions } from "@/app/actions/employees-actions";
import DisabilitiesScreen from "@/components/adminEmployees/disabilities/DisabilitiesScreen";
import DisabilityDetail from "@/components/adminEmployees/disabilities/DisabilityDetail";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import { companyTimeZone } from "@/lib/adminEmployees/companyTimeZone";
import {
  DISABILITY_CATEGORIES,
  DISABILITY_STATUSES,
  type DisabilityCategory,
  type DisabilityStatus,
} from "@/lib/adminEmployees/disabilities";
import { parsePermitFilters } from "@/lib/adminEmployees/permitParams";
import { DISABILITIES_PERMISSION, EMPLOYEES_MODULE } from "@/lib/adminEmployees/routes";
import { parseListParams, type RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
// Valores fuera del catálogo se ignoran
const oneOf = <T extends string>(values: readonly T[], value: string | undefined) =>
  value && (values as readonly string[]).includes(value) ? (value as T) : undefined;

async function DisabilitiesView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  // Permisos de la sección (el dueño todo; el back también lo valida)
  const access = moduleAccess(user, DISABILITIES_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver las incapacidades." />;

  // Con ?id= se muestra el detalle
  const id = first(params.id);
  if (id) {
    const [res, timeZone] = await Promise.all([findDisability(id), companyTimeZone()]);
    if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
    return <DisabilityDetail key={res.data.id} initial={res.data} access={access} timeZone={timeZone} />;
  }

  const { page, limit } = parseListParams(params);
  // Mismos filtros de la URL que Permisos (fechas, empleado y departamento), más estado, ramo y folio
  const { from, to, employeeId, departmentId } = parsePermitFilters(params);
  const status = oneOf<DisabilityStatus>(DISABILITY_STATUSES, first(params.status));
  const category = oneOf<DisabilityCategory>(DISABILITY_CATEGORIES, first(params.category));
  const folio = first(params.folio)?.trim().toUpperCase().slice(0, 30) || undefined;
  const [list, options] = await Promise.all([
    fetchDisabilities({ page, limit, from, to, employeeId, departmentId, status, category, folio }),
    // Catálogo del filtro de departamento: pide permiso de ver Empleados; sin él, ese filtro no se muestra
    fetchEmployeeFormOptions(),
  ]);

  return (
    <DisabilitiesScreen
      disabilities={list.data ?? []}
      total={list.total ?? 0}
      page={list.page ?? page}
      limit={list.limit ?? limit}
      error={list.success ? null : list.message}
      departments={options.success ? (options.data?.departments ?? []) : []}
      canCreate={access.create}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/admin-employees/disabilities por el rewrite de proxy.ts
export default function PageDisabilities({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando incapacidades..." />}>
      <DisabilitiesView searchParams={searchParams} />
    </Suspense>
  );
}
