import RelationBadges from "@/components/ui/documents/RelationBadges";
import CountBadge from "@/components/ui/CountBadge";
import Link from "next/link";
import { fetchSaleSettings, fetchSaleStockKeepers, fetchShipmentCounts, fetchShipments, fetchToPick, findShipment } from "@/app/actions/sales-actions";
import ListToolbar from "@/components/ui/list/ListToolbar";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import Pagination from "@/components/ui/list/Pagination";
import DocumentGenerator from "@/components/ui/documents/DocumentGenerator";
import LogisticsTrail from "@/components/logistics/LogisticsTrail";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import { parseListOrder, parseListParams, type RawSearchParams } from "@/lib/listParams";
import type { FilterGroup } from "@/lib/listSearch";
import { SHIPMENT_STATUS_BADGE, SHIPMENT_STATUS_LABELS, type ShipmentOperations, type ShipmentStatus } from "@/lib/sales/interface";
import { SALE_SHIPMENTS_PATH, SALE_SHIPMENTS_PERMISSION, SALES_REQUIRED_MODULES } from "@/lib/sales/routes";
import { canOperate, moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";
import ShipmentsList from "./ShipmentsList";
import ShipmentView from "./ShipmentView";
import WaybillCoverageBox from "@/components/fleet/trips/WaybillCoverageBox";
import { FLEET_TRIPS_PERMISSION } from "@/lib/fleet/trips";
import ToPickList from "./ToPickList";

const TABS = [
  { id: "topick", label: "Por surtir" },
  { id: "active", label: "En proceso" },
  { id: "all", label: "Todos los envíos" },
] as const;
type Tab = (typeof TABS)[number]["id"];

/** Desde qué día (México) filtra el periodo de surtido: hoy, últimos 7 días o este mes. */
function periodStart(period: string | undefined): string | undefined {
  const day = (date: Date) => date.toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });
  const today = day(new Date());
  if (period === "today") return today;
  if (period === "7d") return day(new Date(Date.now() - 6 * 86_400_000));
  if (period === "month") return `${today.slice(0, 8)}01`;
  return undefined;
}

/** Surtido y envíos: Por surtir, envíos en proceso (sin entregar) y todos; ?id= la ficha del envío. */
export default async function ShipmentsPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules, currentBranchId }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!SALES_REQUIRED_MODULES.every((key) => modules.some((module) => module.key === key))) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Ventas. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  const access = moduleAccess(user, SALE_SHIPMENTS_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver el surtido y los envíos." />;
  const can: ShipmentOperations = {
    pick: canOperate(access, "pick", "create"),
    assign: canOperate(access, "assign", "create"),
    check: canOperate(access, "check", "update"),
    ready: canOperate(access, "ready", "update"),
    ship: canOperate(access, "ship", "update"),
    deliver: canOperate(access, "deliver", "update"),
    fail: canOperate(access, "fail", "update"),
    createReturn: canOperate(access, "createReturn", "create"),
    inspect: canOperate(access, "inspect", "update"),
    requestPickup: canOperate(access, "requestPickup", "create"),
  };
  const { id, page, limit } = parseListParams(params);

  if (id) {
    const res = await findShipment(id);
    if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
    const shipment = res.data;
    return (
      <>
        <div className="breadcrumbs mb-2 text-sm">
          <ul>
            <li>
              <Link href={`${SALE_SHIPMENTS_PATH}?tab=active`}>Envíos</Link>
            </li>
            <li>{shipment.folio}</li>
          </ul>
        </div>
        <PageTitle title={`Envío ${shipment.folio}`}>
          <span className={`badge badge-soft badge-sm ${SHIPMENT_STATUS_BADGE[shipment.status]}`}>{SHIPMENT_STATUS_LABELS[shipment.status]}</span>
          <RelationBadges relations={shipment.relations} />
          <DocumentGenerator source="shipment" id={shipment.id} />
        </PageTitle>
        {/* Carta Porte (Flota): entrega propia que aún no sale */}
        {shipment.shippingMethod?.kind === "own_delivery" && (shipment.status === "picked" || shipment.status === "checked") && (
          <WaybillCoverageBox source="shipment" id={shipment.id} canCreateTrip={!!moduleAccess(user, FLEET_TRIPS_PERMISSION).create} />
        )}
        <LogisticsTrail kind="shipment" id={shipment.id} />
        <ShipmentView key={shipment.updatedAt} shipment={shipment} can={can} />
      </>
    );
  }

  const tab: Tab = TABS.some((item) => item.id === params.tab) ? (params.tab as Tab) : "topick";
  const one = (key: string) => (typeof params[key] === "string" ? (params[key] as string) : undefined);
  const search = one("search")?.slice(0, 100);
  const [settings, keepers, counts] = await Promise.all([
    fetchSaleSettings(),
    fetchSaleStockKeepers(currentBranchId ?? undefined),
    fetchShipmentCounts(currentBranchId ?? undefined),
  ]);
  // Pendientes de cada pestaña (sin los filtros de la lista); si no se pudieron contar, las pestañas salen sin número
  const pending: Partial<Record<Tab, number>> = { topick: counts.data?.toPick, active: counts.data?.active };
  const shippingMethods = settings.data?.shippingMethods ?? [];
  const shippingFilter: FilterGroup | null = shippingMethods.length
    ? { key: "shipping", label: "Forma de envío", options: shippingMethods.map((method) => ({ value: method.id, label: method.name })) }
    : null;
  const shipping = one("shipping");

  // Por surtir: sin tomar / surtiendo, forma de envío y atrasados; En proceso y Todos: etapa, almacenista y periodo
  const filterGroups: FilterGroup[] =
    tab === "topick"
      ? [
          {
            key: "state",
            label: "Surtido",
            options: [
              { value: "unassigned", label: "Sin tomar" },
              { value: "picking", label: "Surtiendo" },
            ],
          },
          ...(shippingFilter ? [shippingFilter] : []),
          { key: "overdue", label: "Entrega", options: [{ value: "true", label: "Atrasados" }] },
        ]
      : [
          {
            key: "status",
            label: "Etapa",
            options: (Object.keys(SHIPMENT_STATUS_LABELS) as ShipmentStatus[])
              .filter((status) => tab === "all" || (status !== "delivered" && status !== "rejected"))
              .map((status) => ({ value: status, label: SHIPMENT_STATUS_LABELS[status] })),
          },
          ...(shippingFilter ? [shippingFilter] : []),
          { key: "failed", label: "Incidencias", options: [{ value: "true", label: "Con entrega fallida" }] },
          { key: "keeper", label: "Almacenista", options: (keepers.data ?? []).map((keeper) => ({ value: keeper.id, label: keeper.name })) },
          {
            key: "period",
            label: "Surtido el",
            options: [
              { value: "today", label: "Hoy" },
              { value: "7d", label: "Últimos 7 días" },
              { value: "month", label: "Este mes" },
            ],
          },
        ];

  let body;
  if (tab === "topick") {
    const state = one("state");
    const res = await fetchToPick({
      branchId: currentBranchId ?? undefined,
      search,
      shippingMethodId: shipping,
      state: state === "unassigned" || state === "picking" ? state : undefined,
      overdue: one("overdue") === "true" || undefined,
    });
    body = !res.success ? (
      <StateMessage variant="error" message={res.message} />
    ) : (
      <ToPickList orders={res.data ?? []} canPick={can.pick} canAssign={can.assign} currentUserId={user.id} branchId={currentBranchId} />
    );
  } else {
    const status = one("status") as ShipmentStatus | undefined;
    const dateFrom = periodStart(one("period"));
    const res = await fetchShipments({
      page,
      limit,
      active: tab === "active" || undefined,
      failed: one("failed") === "true" || undefined,
      status: status && status in SHIPMENT_STATUS_LABELS ? status : undefined,
      branchId: currentBranchId ?? undefined,
      search,
      shippingMethodId: shipping,
      keeperId: one("keeper"),
      dateFrom,
      sort: parseListOrder(params),
    });
    body = !res.success ? (
      <StateMessage variant="error" message={res.message} />
    ) : (
      <>
        <ShipmentsList shipments={res.data ?? []} />
        <Pagination page={res.page ?? page} limit={res.limit ?? limit} total={res.total ?? 0} />
      </>
    );
  }

  return (
    <PendingNavigationRoot>
      <PageTitle title="Surtido y envíos" />
      <div role="tablist" className="tabs tabs-border mb-3 flex-nowrap overflow-x-auto">
        {TABS.map((item) => (
          <Link
            key={item.id}
            role="tab"
            href={`${SALE_SHIPMENTS_PATH}?tab=${item.id}`}
            aria-selected={tab === item.id}
            className={`tab whitespace-nowrap ${tab === item.id ? "tab-active" : ""}`}
          >
            {item.label}
            <CountBadge value={pending[item.id]} active={tab === item.id} />
          </Link>
        ))}
      </div>
      <ListToolbar
        filterGroups={filterGroups}
        searchPlaceholder={
          tab === "topick" ? "Buscar por folio, cliente, surtidor o producto..." : "Buscar por folio, pedido, cliente, almacenista, chofer, guía o producto..."
        }
      />
      <PendingSwap skeleton={<TableSkeleton rows={8} columns={8} />}>{body}</PendingSwap>
    </PendingNavigationRoot>
  );
}
