import { Suspense } from "react";
import { fetchCheckers } from "@/app/actions/attendance-actions";
import { fetchEmployeeFormOptions } from "@/app/actions/employees-actions";
import { fetchBranches } from "@/app/actions/branches-actions";
import CheckersScreen from "@/components/adminEmployees/checkers/CheckersScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import { companyTimeZoneOrNull } from "@/lib/adminEmployees/companyTimeZone";
import { CHECKERS_PERMISSION, EMPLOYEES_MODULE } from "@/lib/adminEmployees/routes";
import { BRANCHES_MODULE, BRANCHES_PATH } from "@/lib/branches/routes";
import { DEFAULT_TIMEZONE } from "@/lib/adminEmployees/attendance";
import type { RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

async function CheckersView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  // Permisos de quien entra en Checadores (el dueño todo; el back también lo valida). No hay eliminar: se archiva
  const access = moduleAccess(user, CHECKERS_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver los checadores." />;
  const withBranches = modules.some((module) => module.key === BRANCHES_MODULE);
  // Con permiso de ver Sucursales se piden ahí: traen su zona horaria (form-options solo trae el nombre)
  const branchesAccess = withBranches ? moduleAccess(user, BRANCHES_MODULE) : null;

  const [checkers, optionsRes, branchesRes, companyZone] = await Promise.all([
    fetchCheckers({ active: first(params.active) !== "false", branchId: first(params.branchId) || undefined }),
    withBranches && !branchesAccess?.read ? fetchEmployeeFormOptions() : null,
    branchesAccess?.read ? fetchBranches({ active: true }) : null,
    companyTimeZoneOrNull(),
  ]);
  const list = checkers.data ?? [];
  // Sin permiso de ver la Configuración, la zona de la empresa es la de un checador sin sucursal (si hay)
  const companyTimezone = companyZone ?? list.find((checker) => !checker.branch && checker.timezone)?.timezone ?? null;
  // Sucursales activas para el select. Sin permiso de ver Sucursales ni Empleados, las que ya usan los checadores
  // de la lista. timezone undefined = no se sabe (se ve al guardar)
  const used = new Map(list.flatMap((checker) => (checker.branch ? [[checker.branch.id, checker.branch] as const] : [])));
  const branches = !withBranches
    ? []
    : branchesRes?.success
      ? (branchesRes.data ?? []).map((branch) => ({ id: branch.id, name: branch.name, timezone: branch.timezone ?? null }))
      : optionsRes?.success
        ? (optionsRes.data?.branches ?? [])
        : [...used.values()];

  return (
    <CheckersScreen
      checkers={checkers}
      branches={branches}
      access={access}
      timeZone={companyTimezone ?? DEFAULT_TIMEZONE}
      companyTimezone={companyTimezone}
      branchesHref={branchesAccess?.update ? BRANCHES_PATH : null}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/admin-employees/checkers por el rewrite de proxy.ts
export default function PageCheckers({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando checadores..." />}>
      <CheckersView searchParams={searchParams} />
    </Suspense>
  );
}
