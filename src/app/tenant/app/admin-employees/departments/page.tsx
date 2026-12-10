import { Suspense } from "react";
import { fetchDepartments, fetchPositions } from "@/app/actions/employees-actions";
import DepartmentsScreen from "@/components/adminEmployees/departments/DepartmentsScreen";
import OrgChartButton from "@/components/adminEmployees/orgChart/OrgChartButton";
import LoadingPage from "@/components/ui/LoadingPage";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import { DEPARTMENTS_PERMISSION, EMPLOYEES_MODULE } from "@/lib/adminEmployees/routes";
import type { RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

async function DepartmentsView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return <StateMessage variant="forbidden" message="Tu empresa no tiene contratado el módulo de Administración de empleados." />;
  }
  // Permisos de quien entra en Departamentos (el dueño todo; el back también lo valida). No hay eliminar: se archiva
  const access = moduleAccess(user, DEPARTMENTS_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver los departamentos." />;

  const [departments, positions] = await Promise.all([fetchDepartments(), fetchPositions()]);
  return <DepartmentsScreen departments={departments} positions={positions} access={access} initialTab={first(params.tab)} />;
}

// Se sirve en <slug>.<dominio>/app/admin-employees/departments por el rewrite de proxy.ts
export default function PageDepartments({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <>
      <PageTitle title="Departamentos">
        {/* Revisa permisos sin frenar el título */}
        <Suspense fallback={null}>
          <OrgChartButton />
        </Suspense>
      </PageTitle>
      <Suspense fallback={<LoadingPage message="Cargando departamentos..." />}>
        <DepartmentsView searchParams={searchParams} />
      </Suspense>
    </>
  );
}
