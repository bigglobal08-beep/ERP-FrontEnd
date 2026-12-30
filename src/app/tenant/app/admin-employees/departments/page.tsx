import { Suspense } from "react";
import { fetchDepartments, fetchHierarchy, fetchPositions } from "@/app/actions/employees-actions";
import DepartmentsScreen from "@/components/adminEmployees/departments/DepartmentsScreen";
import OrgChartButton from "@/components/adminEmployees/orgChart/OrgChartButton";
import LoadingPage from "@/components/ui/LoadingPage";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import { DEFAULT_HIERARCHY } from "@/lib/adminEmployees/interface";
import { DEPARTMENTS_PERMISSION, EMPLOYEES_MODULE } from "@/lib/adminEmployees/routes";
import type { RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

// Revisa permisos sin frenar el título
const orgChartAction = (
  <Suspense fallback={null}>
    <OrgChartButton />
  </Suspense>
);

// Encabezado mientras cargan los datos o cuando no hay permiso; con datos lo pinta DepartmentsScreen (lleva el botón de crear)
const pageTitle = <PageTitle title="Departamentos">{orgChartAction}</PageTitle>;

async function DepartmentsView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return (
      <>
        {pageTitle}
        <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />
      </>
    );
  }
  // Permisos de quien entra en Departamentos (el dueño todo; el back también lo valida). No hay eliminar: se archiva
  const access = moduleAccess(user, DEPARTMENTS_PERMISSION);
  if (!access.read) {
    return (
      <>
        {pageTitle}
        <StateMessage variant="forbidden" message="No tienes permiso para ver los departamentos." />
      </>
    );
  }

  const [departments, positions, hierarchy] = await Promise.all([fetchDepartments(), fetchPositions(), fetchHierarchy()]);
  return (
    <DepartmentsScreen
      departments={departments}
      positions={positions}
      levels={hierarchy.data?.levels ?? DEFAULT_HIERARCHY}
      access={access}
      initialTab={first(params.tab)}
      actions={orgChartAction}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/admin-employees/departments por el rewrite de proxy.ts
export default function PageDepartments({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense
      fallback={
        <>
          {pageTitle}
          <LoadingPage message="Cargando departamentos..." />
        </>
      }
    >
      <DepartmentsView searchParams={searchParams} />
    </Suspense>
  );
}
