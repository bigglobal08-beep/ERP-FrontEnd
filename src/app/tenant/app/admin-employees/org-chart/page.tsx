import { Suspense } from "react";
import { fetchDepartments, fetchEmployeeFormOptions, fetchOrgChart } from "@/app/actions/employees-actions";
import OrgChartScreen from "@/components/adminEmployees/orgChart/OrgChartScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import { DEPARTMENTS_PERMISSION, EMPLOYEES_MODULE, EMPLOYEES_PERMISSION } from "@/lib/adminEmployees/routes";
import type { RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** Departamentos activos para el filtro: de Departamentos si puede leerlos; si no, de las opciones del formulario de Empleados. */
async function departmentOptions(canReadDepartments: boolean): Promise<{ id: string; name: string }[]> {
  if (canReadDepartments) {
    const res = await fetchDepartments({ active: true });
    return res.success ? (res.data ?? []).map(({ id, name }) => ({ id, name })) : [];
  }
  const res = await fetchEmployeeFormOptions();
  return res.success ? (res.data?.departments ?? []) : [];
}

async function OrgChartView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  // Lo ve quien lee Empleados o Departamentos (el back valida lo mismo)
  const employees = moduleAccess(user, EMPLOYEES_PERMISSION);
  const departments = moduleAccess(user, DEPARTMENTS_PERMISSION);
  if (!employees.read && !departments.read) {
    return <StateMessage variant="forbidden" message="No tienes permiso para ver el organigrama." />;
  }

  const departmentId = first(params.departmentId) || undefined;
  const [requested, options] = await Promise.all([fetchOrgChart(departmentId), departmentOptions(departments.read)]);

  // Departamento que ya no existe o se archivó: se avisa y se muestra el organigrama completo
  let chart = requested;
  let notice: string | undefined;
  if (departmentId && !requested.success && requested.status === 404) {
    notice = requested.message;
    chart = await fetchOrgChart();
  }
  if (!chart.success) {
    return <StateMessage variant={chart.status === 403 ? "forbidden" : "error"} message={chart.message} />;
  }

  return (
    <OrgChartScreen
      nodes={chart.data ?? []}
      departments={options}
      departmentId={notice ? undefined : departmentId}
      notice={notice}
      canOpenEmployee={employees.read}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/admin-employees/org-chart por el rewrite de proxy.ts
export default function PageOrgChart({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <>
      <PageTitle title="Organigrama" />
      <Suspense fallback={<LoadingPage message="Cargando organigrama..." />}>
        <OrgChartView searchParams={searchParams} />
      </Suspense>
    </>
  );
}
