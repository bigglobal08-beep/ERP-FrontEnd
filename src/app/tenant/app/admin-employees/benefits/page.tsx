import { Suspense } from "react";
import { fetchBenefitPeriods, fetchBenefits } from "@/app/actions/benefits-actions";
import { fetchEmployeeSettings } from "@/app/actions/employee-settings-actions";
import BenefitsScreen from "@/components/adminEmployees/benefits/BenefitsScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import { DEFAULT_TIMEZONE } from "@/lib/adminEmployees/attendance";
import { FIXED_BONUSES_FIELD } from "@/lib/adminEmployees/benefits";
import { pickPeriod } from "@/lib/adminEmployees/prepayroll";
import { BENEFITS_PERMISSION, EMPLOYEE_CONFIG_PERMISSION, EMPLOYEES_MODULE } from "@/lib/adminEmployees/routes";
import type { RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

// Año del selector; si no viene o no es válido, el back usa el actual (en la zona de la empresa)
const parseYear = (value: string | undefined) => {
  const year = Number(value);
  return Number.isInteger(year) && year >= 2000 && year <= 2100 ? year : undefined;
};

async function BenefitsView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return (
      <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />
    );
  }
  // Solo lectura: ver y descargar (el back también lo valida)
  const access = moduleAccess(user, BENEFITS_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver los bonos." />;
  // Con permiso de ver la configuración: la regla del bono (para explicar por qué no sale) y el enlace a cada pestaña
  // cuyo campo no esté oculto
  const config = moduleAccess(user, EMPLOYEE_CONFIG_PERMISSION);
  const canSeeTab = (field: string) => config.read && config.fields[field] !== "hidden";

  const requestedYear = parseYear(first(params.year));
  const [periodsRes, settings] = await Promise.all([
    fetchBenefitPeriods(requestedYear),
    config.read ? fetchEmployeeSettings() : null,
  ]);
  if (!periodsRes.success) return <StateMessage variant="error" message={periodsRes.message} />;

  const periods = periodsRes.data ?? [];
  const year =
    requestedYear ?? (typeof periodsRes.dataExtra?.year === "number" ? periodsRes.dataExtra.year : new Date().getFullYear());
  const period = pickPeriod(periods, first(params.periodId));
  const benefits = period ? await fetchBenefits(period.id) : null;
  const bonusRule = settings?.success ? (settings.data?.attendanceBonus ?? null) : null;

  return (
    <BenefitsScreen
      periods={periods}
      year={year}
      period={period}
      benefits={benefits?.success ? (benefits.data ?? null) : null}
      error={benefits && !benefits.success ? benefits.message : null}
      // La zona de la empresa sale de la configuración ya pedida; sin permiso, la del back por defecto
      timeZone={(settings?.success && settings.data?.general?.timezone) || DEFAULT_TIMEZONE}
      configLinks={{
        attendanceBonus: canSeeTab("attendanceBonus"),
        fixedBonuses: canSeeTab(FIXED_BONUSES_FIELD),
        annualPremium: canSeeTab("annualPremium"),
      }}
      bonusRule={bonusRule ? { enabled: bonusRule.enabled, frequency: bonusRule.frequency } : null}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/admin-employees/benefits por el rewrite de proxy.ts
export default function PageBenefits({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando bonos..." />}>
      <BenefitsView searchParams={searchParams} />
    </Suspense>
  );
}
