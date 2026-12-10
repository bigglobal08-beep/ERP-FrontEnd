import { Suspense } from "react";
import { fetchCheckers } from "@/app/actions/attendance-actions";
import { fetchEmployeeFormOptions } from "@/app/actions/employees-actions";
import CheckersScreen from "@/components/adminEmployees/checkers/CheckersScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import { companyTimeZone } from "@/lib/adminEmployees/companyTimeZone";
import { CHECKERS_PERMISSION, EMPLOYEES_MODULE } from "@/lib/adminEmployees/routes";
import { BRANCHES_MODULE } from "@/lib/branches/routes";
import type { RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

async function CheckersView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return <StateMessage variant="forbidden" message="Tu empresa no tiene contratado el módulo de Administración de empleados." />;
  }
  // Permisos de quien entra en Checadores (el dueño todo; el back también lo valida). No hay eliminar: se archiva
  const access = moduleAccess(user, CHECKERS_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver los checadores." />;
  const withBranches = modules.some((module) => module.key === BRANCHES_MODULE);

  const [checkers, optionsRes, timeZone] = await Promise.all([
    fetchCheckers({ active: first(params.active) !== "false", branchId: first(params.branchId) || undefined }),
    withBranches ? fetchEmployeeFormOptions() : null,
    companyTimeZone(),
  ]);
  // Sucursales activas para el select. Las opciones piden permiso de ver Empleados: sin él, las sucursales que ya
  // usan los checadores de la lista
  const used = new Map((checkers.data ?? []).flatMap((checker) => (checker.branch ? [[checker.branch.id, checker.branch] as const] : [])));
  const branches = !withBranches ? [] : optionsRes?.success ? (optionsRes.data?.branches ?? []) : [...used.values()];

  return <CheckersScreen checkers={checkers} branches={branches} access={access} timeZone={timeZone} />;
}

// Se sirve en <slug>.<dominio>/app/admin-employees/checkers por el rewrite de proxy.ts
export default function PageCheckers({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando checadores..." />}>
      <CheckersView searchParams={searchParams} />
    </Suspense>
  );
}
