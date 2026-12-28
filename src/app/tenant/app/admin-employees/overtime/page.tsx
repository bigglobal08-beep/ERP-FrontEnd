import { Suspense } from "react";
import { fetchPayPeriods } from "@/app/actions/employee-settings-actions";
import { fetchEmployeeFormOptions } from "@/app/actions/employees-actions";
import { fetchOvertime } from "@/app/actions/overtime-actions";
import OvertimeScreen from "@/components/adminEmployees/overtime/OvertimeScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import { companyTimeZone } from "@/lib/adminEmployees/companyTimeZone";
import { parsePermitFilters } from "@/lib/adminEmployees/permitParams";
import { EMPLOYEE_CONFIG_PERMISSION, EMPLOYEES_MODULE, OVERTIME_PERMISSION } from "@/lib/adminEmployees/routes";
import { parseListParams, type RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

// Año del filtro de periodos; si no viene o no es válido, el back usa el actual (en la zona de la empresa)
const parseYear = (value: string | undefined) => {
  const year = Number(value);
  return Number.isInteger(year) && year >= 2000 && year <= 2100 ? year : undefined;
};

async function OvertimeView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  // Permisos de la sección (el dueño todo; el back también lo valida). RH no captura ni firma aquí: eso es en el portal
  const access = moduleAccess(user, OVERTIME_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver las horas extras." />;
  // El catálogo de periodos lo da la configuración de empleados: sin permiso de verla, ese filtro no se muestra
  const canSeePeriods = moduleAccess(user, EMPLOYEE_CONFIG_PERMISSION).read;

  const { page, limit } = parseListParams(params);
  // Mismos filtros de la URL que Permisos (fechas, empleado, departamento y estado), más el periodo
  const { from, to, employeeId, departmentId, status } = parsePermitFilters(params);
  const payPeriodId = first(params.payPeriodId) || undefined;
  const requestedYear = parseYear(first(params.year));
  const [list, options, periods, timeZone] = await Promise.all([
    fetchOvertime({ page, limit, from, to, employeeId, departmentId, payPeriodId, status }),
    // Catálogo del filtro de departamento: pide permiso de ver Empleados; sin él, ese filtro no se muestra
    fetchEmployeeFormOptions(),
    canSeePeriods ? fetchPayPeriods(requestedYear) : null,
    companyTimeZone(),
  ]);

  // "Hoy" en la zona de la empresa lo da el back con los periodos
  const today = typeof periods?.dataExtra?.today === "string" ? periods.dataExtra.today : null;
  const currentYear = today ? Number(today.slice(0, 4)) : new Date().getFullYear();
  const year = requestedYear ?? (typeof periods?.dataExtra?.year === "number" ? periods.dataExtra.year : currentYear);

  return (
    <OvertimeScreen
      overtime={list.data ?? []}
      total={list.total ?? 0}
      page={list.page ?? page}
      limit={list.limit ?? limit}
      error={list.success ? null : list.message}
      departments={options.success ? (options.data?.departments ?? []) : []}
      periods={periods?.success ? (periods.data ?? []) : null}
      year={year}
      currentYear={currentYear}
      timeZone={timeZone}
      canDelete={access.delete}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/admin-employees/overtime por el rewrite de proxy.ts
export default function PageOvertime({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando horas extras..." />}>
      <OvertimeView searchParams={searchParams} />
    </Suspense>
  );
}
