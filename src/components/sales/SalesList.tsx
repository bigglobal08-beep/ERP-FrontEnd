"use client";

import RelationBadges from "@/components/ui/documents/RelationBadges";
import StageTabs from "@/components/ui/documents/StageTabs";
import type { StageCounts } from "@/lib/documents/stages";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import ListLayout, { ListBody, STICKY_HEAD, TABLE_WRAPPER } from "@/components/ui/list/ListLayout";
import ListToolbar from "@/components/ui/list/ListToolbar";
import Pagination from "@/components/ui/list/Pagination";
import SortableHeader from "@/components/ui/list/SortableHeader";
import { PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { listHref } from "@/lib/listParams";
import type { FilterGroup } from "@/lib/listSearch";
import {
  SALE_STAGE_BADGE,
  SALE_STAGE_LABELS,
  SALE_STATUS_BADGE,
  SALE_STATUS_LABELS,
  saleDeliveryCounter,
  saleMoney,
  type ISaleOrder,
  type IShippingMethod,
} from "@/lib/sales/interface";
import { newSaleQuotationHref, saleFilterGroups, salePath, type SaleView } from "@/lib/sales/routes";
import SalesActions from "./SalesActions";

const shortDate = (value: string | null) =>
  value ? new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`)) : "-";

/** Lista de Cotizaciones o Pedidos de venta (la misma colección, filtrada por estado). */
export default function SalesList({
  view,
  orders,
  total,
  counts,
  page,
  limit,
  branchFilter,
  salespeople,
  shippingMethods,
  canCreate,
}: {
  view: SaleView;
  orders: ISaleOrder[];
  total: number;
  // Números de las pestañas por etapa
  counts: StageCounts;
  page: number;
  limit: number;
  branchFilter: FilterGroup | null;
  salespeople: { id: string; name: string }[];
  shippingMethods: IShippingMethod[];
  canCreate: boolean;
}) {
  const searchParams = useSearchParams();
  const path = salePath(view);
  const detailHref = (id: string) => listHref(path, searchParams, { id });
  const isOrders = view === "orders";

  return (
    <ListLayout>
      <PageTitle title={isOrders ? "Pedidos de venta" : "Cotizaciones de venta"} />
      <StageTabs list={isOrders ? "sale-orders" : "sale-quotations"} counts={counts} />
      <ListToolbar
        createLabel="Nueva cotización"
        createHref={canCreate ? newSaleQuotationHref : undefined}
        filterGroups={saleFilterGroups(view, branchFilter, salespeople, shippingMethods)}
        searchPlaceholder="Buscar por folio, cliente, referencia o producto..."
        actions={<SalesActions view={view} canImport={canCreate} />}
      />
      <ListBody>
        <PendingSwap skeleton={<TableSkeleton rows={10} columns={isOrders ? 12 : 10} />}>
          {!orders.length ? (
            <StateMessage message={isOrders ? "Sin pedidos de venta." : "Sin cotizaciones."} />
          ) : (
            <div className={TABLE_WRAPPER}>
              <table className="table table-sm">
                <thead className={STICKY_HEAD}>
                  <tr>
                    <SortableHeader field="folio" label="Folio" />
                    <SortableHeader field="client" label="Cliente" />
                    <th>Referencia</th>
                    <SortableHeader field="date" label="Fecha" />
                    {isOrders ? <SortableHeader field="expectedDate" label="Entrega" /> : <SortableHeader field="validUntil" label="Vigencia" />}
                    {isOrders && <th>Días</th>}
                    <th>Vendedor</th>
                    <th>Atendió</th>
                    <th>Envío</th>
                    <SortableHeader field="total" label="Total" className="text-right" align="right" />
                    {isOrders && <th>Almacén</th>}
                    <SortableHeader field="status" label="Estatus" />
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => {
                    const counter = saleDeliveryCounter(order);
                    const tone = counter ? { normal: "", warning: "badge-warning", error: "badge-error" }[counter.tone] : "";
                    return (
                      <tr key={order.id} className="hover:bg-base-200">
                        <td className="whitespace-nowrap">
                          <Link href={detailHref(order.id)} className="link link-hover font-mono text-sm">
                            {order.folio}
                          </Link>
                        </td>
                        <td className="font-medium">{order.client.name}</td>
                        <td className="text-sm">{order.clientReference ?? "-"}</td>
                        <td className="whitespace-nowrap">{shortDate(order.date)}</td>
                        <td className="whitespace-nowrap">
                          {shortDate(isOrders ? order.expectedDate : order.validUntil)}
                          {order.expired && <span className="badge badge-warning badge-soft badge-xs ml-1">Vencida</span>}
                        </td>
                        {isOrders && (
                          <td className="whitespace-nowrap">{counter ? <span className={`badge badge-soft badge-sm ${tone}`}>{counter.text}</span> : "-"}</td>
                        )}
                        <td className="text-sm">{order.salespersonName ?? "-"}</td>
                        <td className="text-sm">{order.attendedByName ?? "-"}</td>
                        <td className="text-sm">{order.shippingMethod?.name ?? "-"}</td>
                        <td className="text-right whitespace-nowrap tabular-nums">{saleMoney(order.total)}</td>
                        {isOrders && (
                          <td className="whitespace-nowrap">
                            {order.warehouseStage ? (
                              <span className={`badge badge-soft badge-sm ${SALE_STAGE_BADGE[order.warehouseStage]}`}>
                                {SALE_STAGE_LABELS[order.warehouseStage]}
                              </span>
                            ) : (
                              "-"
                            )}
                            {order.moreToPick && order.warehouseStage !== "to_pick" && order.warehouseStage !== "picking" && (
                              <span className="badge badge-warning badge-soft badge-sm ml-1">Falta surtir</span>
                            )}
                            {order.backorder && <span className="badge badge-warning badge-soft badge-sm ml-1">Backorder</span>}
                          </td>
                        )}
                        <td>
                          <span className={`badge badge-soft badge-sm ${SALE_STATUS_BADGE[order.status]}`}>{SALE_STATUS_LABELS[order.status]}</span>
                          <span className="ml-1">
                            <RelationBadges relations={order.relations} />
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </PendingSwap>
      </ListBody>
      <Pagination page={page} limit={limit} total={total} />
    </ListLayout>
  );
}
