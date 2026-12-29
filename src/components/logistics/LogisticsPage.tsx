import Link from "next/link";
import { fetchDriverLog, fetchLogisticsIndicators, fetchLogisticsOptions, fetchVisitBoard, fetchVisitCounts, fetchVisits, findVisit } from "@/app/actions/logistics-actions";
import CountBadge from "@/components/ui/CountBadge";
import ListToolbar from "@/components/ui/list/ListToolbar";
import Pagination from "@/components/ui/list/Pagination";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { listHref, parseListOrder, parseListParams, type RawSearchParams } from "@/lib/listParams";
import type { FilterGroup } from "@/lib/listSearch";
import {
  VISIT_CHANNEL_LABELS,
  VISIT_PRIORITY_LABELS,
  VISIT_STATUS_BADGE,
  VISIT_STATUS_LABELS,
  VISIT_TYPE_LABELS,
  type ILogisticsOptions,
  type VisitChannel,
  type VisitOperations,
} from "@/lib/logistics/interface";
import { addDays, LOGISTICS_PATH, LOGISTICS_PERMISSION, todayMx } from "@/lib/logistics/routes";
import { SALES_REQUIRED_MODULES } from "@/lib/sales/routes";
import { canOperate, moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";
import DriverLogView from "./DriverLogView";
import IndicatorsView from "./IndicatorsView";
import VisitBoard from "./VisitBoard";
import VisitsList from "./VisitsList";
import VisitView from "./VisitView";

const NO_OPTIONS: ILogisticsOptions = { drivers: [], vehicles: [], fleet: false };
const optionsOf = <T extends string>(labels: Record<T, string>) => (Object.entries(labels) as [T, string][]).map(([value, label]) => ({ value, label }));

/** Parámetros que solo usa la lista o los indicadores. */
const BOARD_ONLY = { tab: null, page: null, order: null, status: null, type: null, priority: null, when: null, from: null, to: null };

const VIEWS = [
  { id: "board", label: "Tablero" },
  { id: "list", label: "Lista" },
  { id: "log", label: "Bitácora" },
  { id: "indicators", label: "Indicadores" },
] as const;
type View = (typeof VIEWS)[number]["id"];
/** Vistas de un periodo: sin buscador ni filtro de chofer. */
const period = (view: View) => view === "log" || view === "indicators";

/** Logística: tablero del día y lista de visitas; ?id= la ficha. */
export default async function LogisticsPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules, branches, currentBranchId }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!SALES_REQUIRED_MODULES.every((key) => modules.some((module) => module.key === key))) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Ventas. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  const access = moduleAccess(user, LOGISTICS_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver Logística." />;
  const can: VisitOperations = {
    create: access.create,
    edit: access.update,
    schedule: canOperate(access, "schedule", "update"),
    start: canOperate(access, "start", "update"),
    finish: canOperate(access, "finish", "update"),
    fail: canOperate(access, "fail", "update"),
    cancel: canOperate(access, "cancel", "update"),
  };
  const branchOptions = branches.map(({ id, name }) => ({ id, name }));
  const branchId = currentBranchId ?? undefined;
  const { id, page, limit, search } = parseListParams(params);

  if (id) {
    const [found, options] = await Promise.all([findVisit(id), fetchLogisticsOptions(branchId)]);
    if (!found.success || !found.data) return <StateMessage variant="error" message={found.message} />;
    const visit = found.data;
    return (
      <>
        <div className="breadcrumbs mb-2 text-sm">
          <ul>
            <li>
              <Link href={listHref(LOGISTICS_PATH, params, { id: null })}>Logística</Link>
            </li>
            <li>{visit.folio}</li>
          </ul>
        </div>
        <PageTitle title={`${visit.folio} · ${visit.destination.name}`}>
          <span className={`badge badge-soft badge-sm ${VISIT_STATUS_BADGE[visit.status]}`}>{VISIT_STATUS_LABELS[visit.status]}</span>
        </PageTitle>
        <VisitView key={visit.updatedAt} visit={visit} can={can} options={options.data ?? NO_OPTIONS} branches={branchOptions} />
      </>
    );
  }

  const one = (key: string) => (typeof params[key] === "string" ? (params[key] as string) : undefined);
  const view: View = VIEWS.find((item) => item.id === one("tab"))?.id ?? "board";
  const list = view === "list";
  const channel = one("channel") === "delivery" || one("channel") === "pickup" ? (one("channel") as VisitChannel) : undefined;
  const driverId = one("driver");
  const dayOf = (key: string) => (/^\d{4}-\d{2}-\d{2}$/.test(one(key) ?? "") ? one(key) : undefined);
  const date = dayOf("date");
  const common = { channel, branchId, driverId, search: search || undefined };

  // El tablero da de alta las visitas nuevas: los conteos se piden después
  const today = todayMx();
  // Indicadores: los últimos 30 días; bitácora: hoy
  const to = dayOf("to") ?? today;
  const from = dayOf("from") ?? (view === "indicators" ? addDays(to, -29) : to);
  const [board, visits, indicators, log, options] = await Promise.all([
    view !== "board" ? null : fetchVisitBoard({ ...common, date }),
    list
      ? fetchVisits({
          ...common,
          page,
          limit,
          order: parseListOrder(params),
          status: one("status"),
          type: one("type"),
          priority: one("priority"),
          overdue: one("when") === "overdue" || undefined,
          rescheduled: one("when") === "rescheduled" || undefined,
        })
      : null,
    view === "indicators" ? fetchLogisticsIndicators({ dateFrom: from, dateTo: to, branchId, channel }) : null,
    view === "log" ? fetchDriverLog({ dateFrom: from, dateTo: to, branchId }) : null,
    fetchLogisticsOptions(branchId),
  ]);
  const counts = await fetchVisitCounts(branchId);
  const drivers: FilterGroup = { key: "driver", label: "Chofer", options: (options.data?.drivers ?? []).map((driver) => ({ value: driver.id, label: driver.name })) };
  const filterGroups: FilterGroup[] = list
    ? [
        { key: "status", label: "Estado", options: optionsOf(VISIT_STATUS_LABELS) },
        { key: "type", label: "Tipo", options: optionsOf(VISIT_TYPE_LABELS) },
        drivers,
        { key: "priority", label: "Prioridad", options: optionsOf(VISIT_PRIORITY_LABELS) },
        {
          key: "when",
          label: "Incidencias",
          options: [
            { value: "overdue", label: "Atrasadas" },
            { value: "rescheduled", label: "Reprogramadas" },
          ],
        },
      ]
    : [drivers];
  const channels: { value: VisitChannel | null; label: string; count?: number }[] = [
    { value: null, label: "Todas", count: counts.data ? counts.data.delivery + counts.data.pickup : undefined },
    ...(["delivery", "pickup"] as const).map((value) => ({ value, label: VISIT_CHANNEL_LABELS[value], count: counts.data?.[value] })),
  ];
  const failed = [board, visits, indicators, log].find((res) => res && !res.success);

  return (
    <PendingNavigationRoot>
      <PageTitle title="Logística">
        <div role="tablist" aria-label="Vista" className="tabs tabs-box tabs-sm flex-nowrap overflow-x-auto">
          {VIEWS.map((item) => (
            <Link
              key={item.id}
              role="tab"
              aria-selected={view === item.id}
              className={`tab whitespace-nowrap ${view === item.id ? "tab-active" : ""}`}
              href={listHref(LOGISTICS_PATH, params, {
                ...BOARD_ONLY,
                tab: item.id === "board" ? null : item.id,
                ...(item.id !== "board" && { date: null }),
                ...(period(item.id) && { search: null, driver: null }),
              })}
            >
              {item.label}
            </Link>
          ))}
        </div>
      </PageTitle>
      {view !== "log" && (
        <div role="tablist" aria-label="Canal" className="tabs tabs-border mb-3 flex-nowrap overflow-x-auto">
          {channels.map((item) => (
            <Link
              key={item.label}
              role="tab"
              aria-selected={channel === (item.value ?? undefined)}
              className={`tab whitespace-nowrap ${channel === (item.value ?? undefined) ? "tab-active" : ""}`}
              href={listHref(LOGISTICS_PATH, params, { channel: item.value, page: null })}
            >
              {item.label}
              <CountBadge value={item.count} active={channel === (item.value ?? undefined)} />
            </Link>
          ))}
        </div>
      )}
      {!period(view) && <ListToolbar filterGroups={filterGroups} searchPlaceholder="Buscar por folio, pedido, destino, domicilio, chofer o producto..." />}
      <PendingSwap skeleton={<TableSkeleton rows={6} columns={4} />}>
        {failed ? (
          <StateMessage variant="error" message={failed.message} />
        ) : log?.data ? (
          <DriverLogView
            rows={log.data}
            from={from}
            to={to}
            exportHref={`${LOGISTICS_PATH}/log?${new URLSearchParams({ from, to, ...(branchId && { branchId }) }).toString()}`}
            canEditMileage={canOperate(access, "mileage", "update")}
          />
        ) : indicators?.data ? (
          <IndicatorsView data={indicators.data} />
        ) : board?.data ? (
          <VisitBoard board={board.data} can={can} options={options.data ?? NO_OPTIONS} branches={branchOptions} branchId={currentBranchId ?? branchOptions[0]?.id ?? ""} />
        ) : (
          <>
            <VisitsList visits={visits?.data ?? []} />
            <Pagination page={visits?.page ?? page} limit={visits?.limit ?? limit} total={visits?.total ?? 0} />
          </>
        )}
      </PendingSwap>
    </PendingNavigationRoot>
  );
}
