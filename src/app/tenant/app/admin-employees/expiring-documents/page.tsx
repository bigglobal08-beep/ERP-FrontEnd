import { Suspense } from "react";
import { fetchEmployeeFormOptions } from "@/app/actions/employees-actions";
import { fetchExpiringDocs } from "@/app/actions/records-actions";
import ExpiringDocsList from "@/components/adminEmployees/expiringDocs/ExpiringDocsList";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import { companyTimeZone } from "@/lib/adminEmployees/companyTimeZone";
import {
  EXPIRING_DOC_STATUSES,
  RECORDS_PERMISSION,
  type ExpiringDocStatus,
  type IExpiringDocsSummary,
} from "@/lib/adminEmployees/records";
import { EMPLOYEES_MODULE } from "@/lib/adminEmployees/routes";
import { BRANCHES_MODULE } from "@/lib/branches/routes";
import { parseListParams, type RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

const parseStatus = (value: string | undefined): ExpiringDocStatus | undefined =>
  EXPIRING_DOC_STATUSES.find((status) => status === value);

const summaryOf = (extra: Record<string, unknown> | undefined): IExpiringDocsSummary => {
  const summary = (extra?.summary ?? {}) as Partial<IExpiringDocsSummary>;
  return { expired: summary.expired ?? 0, expiring: summary.expiring ?? 0, noExpiry: summary.noExpiry ?? 0 };
};

async function ExpiringDocsView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return (
      <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />
    );
  }
  // El mismo permiso de ver el expediente (el back también lo valida)
  if (!moduleAccess(user, RECORDS_PERMISSION).read) {
    return <StateMessage variant="forbidden" message="No tienes permiso para ver los documentos del expediente." />;
  }
  const withBranches = modules.some((module) => module.key === BRANCHES_MODULE);
  const { page, limit, search } = parseListParams(params);
  const status = parseStatus(first(params.status));

  const [list, optionsRes, timeZone] = await Promise.all([
    fetchExpiringDocs({
      page,
      limit,
      status,
      search: search || undefined,
      departmentId: first(params.departmentId) || undefined,
      branchId: (withBranches && first(params.branchId)) || undefined,
    }),
    fetchEmployeeFormOptions(),
    companyTimeZone(),
  ]);
  if (!list.success) return <StateMessage variant="error" message={list.message} />;
  const options = optionsRes.success ? optionsRes.data : null;

  return (
    <ExpiringDocsList
      docs={list.data ?? []}
      total={list.total ?? 0}
      page={list.page ?? page}
      limit={list.limit ?? limit}
      summary={summaryOf(list.dataExtra)}
      status={status ?? null}
      departments={options?.departments ?? []}
      branches={withBranches ? (options?.branches ?? []) : []}
      timeZone={timeZone}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/admin-employees/expiring-documents por el rewrite de proxy.ts
export default function PageExpiringDocs({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando documentos por vencer..." />}>
      <ExpiringDocsView searchParams={searchParams} />
    </Suspense>
  );
}
