import { Suspense } from "react";
import { fetchEmployeeSettings } from "@/app/actions/employee-settings-actions";
import { fetchVoucherPeriods, fetchVouchers } from "@/app/actions/vouchers-actions";
import VouchersScreen from "@/components/adminEmployees/vouchers/VouchersScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import { DEFAULT_TIMEZONE } from "@/lib/adminEmployees/attendance";
import { pickPeriod } from "@/lib/adminEmployees/prepayroll";
import { EMPLOYEE_CONFIG_PERMISSION, EMPLOYEES_MODULE, VOUCHERS_PERMISSION } from "@/lib/adminEmployees/routes";
import type { RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

// Año del selector; si no viene o no es válido, el back usa el actual (en la zona de la empresa)
const parseYear = (value: string | undefined) => {
  const year = Number(value);
  return Number.isInteger(year) && year >= 2000 && year <= 2100 ? year : undefined;
};

async function VouchersView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return (
      <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />
    );
  }
  // Solo lectura: ver y descargar (el back también lo valida)
  if (!moduleAccess(user, VOUCHERS_PERMISSION).read) {
    return <StateMessage variant="forbidden" message="No tienes permiso para ver los vales de despensa." />;
  }
  const config = moduleAccess(user, EMPLOYEE_CONFIG_PERMISSION);

  const requestedYear = parseYear(first(params.year));
  const [periodsRes, settings] = await Promise.all([
    fetchVoucherPeriods(requestedYear),
    // Solo por la zona horaria de la empresa
    config.read ? fetchEmployeeSettings() : null,
  ]);
  if (!periodsRes.success) return <StateMessage variant="error" message={periodsRes.message} />;

  const periods = periodsRes.data ?? [];
  const year =
    requestedYear ?? (typeof periodsRes.dataExtra?.year === "number" ? periodsRes.dataExtra.year : new Date().getFullYear());
  const period = pickPeriod(periods, first(params.periodId));
  const view = period ? await fetchVouchers(period.id) : null;

  return (
    <VouchersScreen
      periods={periods}
      year={year}
      period={period}
      view={view?.success ? (view.data ?? null) : null}
      error={view && !view.success ? view.message : null}
      timeZone={(settings?.success && settings.data?.general?.timezone) || DEFAULT_TIMEZONE}
      canSeeConfig={config.read && config.fields.vouchers !== "hidden"}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/admin-employees/vouchers por el rewrite de proxy.ts
export default function PageVouchers({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando vales de despensa..." />}>
      <VouchersView searchParams={searchParams} />
    </Suspense>
  );
}
