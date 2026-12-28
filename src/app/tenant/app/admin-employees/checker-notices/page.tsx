import { Suspense } from "react";
import { fetchCheckers } from "@/app/actions/attendance-actions";
import { fetchCheckerNotices } from "@/app/actions/checker-notices-actions";
import CheckerNoticesScreen from "@/components/adminEmployees/checkerNotices/CheckerNoticesScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import {
  CHECKER_NOTICE_STATUSES,
  CHECKER_NOTICES_PERMISSION,
  type CheckerNoticeStatus,
  type ICheckerNoticesSummary,
} from "@/lib/adminEmployees/checkerNotices";
import { companyTimeZone } from "@/lib/adminEmployees/companyTimeZone";
import { CHECKERS_PERMISSION, EMPLOYEES_MODULE } from "@/lib/adminEmployees/routes";
import { parseListParams, type RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

const parseStatus = (value: string | undefined): CheckerNoticeStatus | undefined =>
  CHECKER_NOTICE_STATUSES.find((status) => status === value);

const summaryOf = (extra: Record<string, unknown> | undefined): ICheckerNoticesSummary => {
  const summary = (extra?.summary ?? {}) as Partial<ICheckerNoticesSummary>;
  return {
    live: summary.live ?? 0,
    scheduled: summary.scheduled ?? 0,
    paused: summary.paused ?? 0,
    expired: summary.expired ?? 0,
  };
};

async function CheckerNoticesView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return (
      <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />
    );
  }
  // Permisos de quien entra (el dueño todo; el back también lo valida)
  const access = moduleAccess(user, CHECKER_NOTICES_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver los avisos del tablero." />;
  // El catálogo de checadores pide permiso de verlos; sin él solo se conocen los que ya tienen los avisos
  const canSeeCheckers = moduleAccess(user, CHECKERS_PERMISSION).read;

  const { page, limit, search } = parseListParams(params);
  const checkerId = first(params.checkerId) || undefined;
  const [list, checkersRes, timeZone] = await Promise.all([
    fetchCheckerNotices({ page, limit, status: parseStatus(first(params.status)), checkerId, search: search || undefined }),
    canSeeCheckers ? fetchCheckers({ active: true }) : null,
    companyTimeZone(),
  ]);
  if (!list.success) return <StateMessage variant="error" message={list.message} />;
  const notices = list.data ?? [];

  const checkers = checkersRes?.success
    ? (checkersRes.data ?? []).map((checker) => ({ id: checker.id, name: checker.name }))
    : [...new Map(notices.flatMap((notice) => notice.checkers).map((checker) => [checker.id, checker])).values()];

  return (
    <CheckerNoticesScreen
      notices={notices}
      total={list.total ?? 0}
      page={list.page ?? page}
      limit={list.limit ?? limit}
      summary={summaryOf(list.dataExtra)}
      status={parseStatus(first(params.status)) ?? null}
      checkers={checkers}
      timeZone={timeZone}
      access={access}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/admin-employees/checker-notices por el rewrite de proxy.ts
export default function PageCheckerNotices({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando avisos del tablero..." />}>
      <CheckerNoticesView searchParams={searchParams} />
    </Suspense>
  );
}
