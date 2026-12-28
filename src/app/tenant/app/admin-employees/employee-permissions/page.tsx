import { Suspense } from "react";
import {
  fetchEmployeePermissions,
  fetchEmployeePermissionsCatalog,
  fetchPermissionTemplate,
} from "@/app/actions/employee-permissions-actions";
import { fetchEmployeeFormOptions } from "@/app/actions/employees-actions";
import EmployeePermissionsScreen from "@/components/adminEmployees/employeePermissions/EmployeePermissionsScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import { companyTimeZone } from "@/lib/adminEmployees/companyTimeZone";
import { employeePermissionsExtra } from "@/lib/adminEmployees/employeePermissions";
import type { IEmployeeFormOptions } from "@/lib/adminEmployees/interface";
import { EMPLOYEE_PERMISSIONS_PERMISSION, EMPLOYEES_MODULE } from "@/lib/adminEmployees/routes";
import { BRANCHES_MODULE } from "@/lib/branches/routes";
import { parseListParams, type RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const EMPTY_OPTIONS: IEmployeeFormOptions = { departments: [], positions: [], shifts: [], branches: [] };
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
// Ids de Mongo: uno inválido en la URL se ignora en vez de provocar un 400
const OBJECT_ID = /^[a-f\d]{24}$/i;
const objectId = (value: string | undefined) => (value && OBJECT_ID.test(value) ? value : undefined);

async function EmployeePermissionsView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return (
      <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />
    );
  }
  const access = moduleAccess(user, EMPLOYEE_PERMISSIONS_PERMISSION);
  if (!access.read) {
    return <StateMessage variant="forbidden" message="No tienes permiso para ver los permisos de empleados." />;
  }
  // Quien edita: el editor no deja dar lo que él no tiene (el back lo valida igual)
  const actor = { role: user.role, permissions: user.permissions };
  const [catalogRes, templateRes, timeZone] = await Promise.all([
    fetchEmployeePermissionsCatalog(),
    fetchPermissionTemplate(),
    companyTimeZone(),
  ]);
  const common = {
    catalog: catalogRes.data ?? [],
    catalogError: catalogRes.success ? null : catalogRes.message,
    actor,
    canUpdate: access.update,
    template: templateRes.success ? (templateRes.data ?? null) : null,
    timeZone,
  };

  if (first(params.tab) === "template") return <EmployeePermissionsScreen tab="template" {...common} />;

  const { page, limit, search } = parseListParams(params);
  const withBranches = modules.some((module) => module.key === BRANCHES_MODULE);
  const [list, optionsRes] = await Promise.all([
    fetchEmployeePermissions({
      page,
      limit,
      search: search || undefined,
      departmentId: objectId(first(params.departmentId)),
      positionId: objectId(first(params.positionId)),
      branchId: withBranches ? objectId(first(params.branchId)) : undefined,
    }),
    fetchEmployeeFormOptions(),
  ]);

  return (
    <EmployeePermissionsScreen
      tab="employees"
      {...common}
      rows={list.data ?? []}
      total={list.total ?? 0}
      page={list.page ?? page}
      limit={list.limit ?? limit}
      error={list.success ? null : list.message}
      extra={employeePermissionsExtra(list.dataExtra)}
      options={optionsRes.success ? (optionsRes.data ?? EMPTY_OPTIONS) : EMPTY_OPTIONS}
      withBranches={withBranches}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/admin-employees/employee-permissions por el rewrite de proxy.ts
export default function PageEmployeePermissions({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando permisos de empleados..." />}>
      <EmployeePermissionsView searchParams={searchParams} />
    </Suspense>
  );
}
