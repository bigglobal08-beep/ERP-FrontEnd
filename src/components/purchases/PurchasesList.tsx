"use client";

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
import { deliveryCounter, PURCHASE_STATUS_BADGE, PURCHASE_STATUS_LABELS, purchaseMoney, type IPurchaseOrder } from "@/lib/purchases/interface";
import PurchasesActions from "./PurchasesActions";
import { newQuotationHref, purchaseFilterGroups, purchasePath, type PurchaseView } from "@/lib/purchases/routes";

const shortDate = (value: string | null) =>
  value ? new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`)) : "-";

/** Lista de Cotizaciones u Órdenes de compra (la misma colección, filtrada por estado). */
export default function PurchasesList({
  view,
  orders,
  total,
  page,
  limit,
  branchFilter,
  buyers,
  canCreate,
}: {
  view: PurchaseView;
  orders: IPurchaseOrder[];
  total: number;
  page: number;
  limit: number;
  // Filtro Sucursal (por defecto la actual del selector)
  branchFilter: FilterGroup | null;
  // Usuarios para el filtro Comprador
  buyers: { id: string; name: string }[];
  // Crear cotizaciones (permiso y acción de la vista)
  canCreate: boolean;
}) {
  const searchParams = useSearchParams();
  const path = purchasePath(view);
  const detailHref = (id: string) => listHref(path, searchParams, { id });
  const isOrders = view === "orders";

  return (
    <ListLayout>
      <PageTitle title={isOrders ? "Órdenes de compra" : "Cotizaciones"} />
      <ListToolbar
        createLabel="Nueva cotización"
        createHref={canCreate ? newQuotationHref : undefined}
        filterGroups={purchaseFilterGroups(view, branchFilter, buyers)}
        searchPlaceholder="Buscar por folio, proveedor, referencia o producto..."
        actions={<PurchasesActions view={view} canImport={canCreate} />}
      />
      <ListBody>
        <PendingSwap skeleton={<TableSkeleton rows={10} columns={isOrders ? 11 : 9} />}>
          {!orders.length ? (
            <StateMessage message={isOrders ? "Sin órdenes de compra." : "Sin cotizaciones."} />
          ) : (
            <div className={TABLE_WRAPPER}>
              <table className="table table-sm">
                <thead className={STICKY_HEAD}>
                  <tr>
                    <SortableHeader field="folio" label="Folio" />
                    <SortableHeader field="supplier" label="Proveedor" />
                    <th>Referencia</th>
                    <SortableHeader field="date" label="Fecha" />
                    <SortableHeader field="expectedDate" label="Entrega" />
                    {isOrders && <th>Días</th>}
                    <th>Comprador</th>
                    <th>Almacén</th>
                    <SortableHeader field="total" label="Total" className="text-right" align="right" />
                    {isOrders && <th className="text-right">Recibido</th>}
                    <SortableHeader field="status" label="Estatus" />
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.id} className="hover:bg-base-200">
                      <td className="whitespace-nowrap">
                        <Link href={detailHref(order.id)} className="link link-hover font-mono text-sm">
                          {order.folio}
                        </Link>
                      </td>
                      <td className="font-medium">{order.supplier.name}</td>
                      <td className="text-sm">{order.supplierReference ?? "-"}</td>
                      <td className="whitespace-nowrap">{shortDate(order.date)}</td>
                      <td className="whitespace-nowrap">{shortDate(order.expectedDate)}</td>
                      {isOrders && (
                        <td className="whitespace-nowrap">
                          {(() => {
                            const counter = deliveryCounter(order);
                            if (!counter) return "-";
                            const tone = { normal: "", warning: "badge-warning", error: "badge-error", success: "badge-success" }[counter.tone];
                            return <span className={`badge badge-soft badge-sm ${tone}`}>{counter.text}</span>;
                          })()}
                        </td>
                      )}
                      <td className="text-sm">{order.buyerName ?? "-"}</td>
                      <td>
                        {order.warehouseCode} <span className="text-base-content/60 text-xs">{order.branchName}</span>
                      </td>
                      <td className="text-right whitespace-nowrap tabular-nums">{purchaseMoney(order.total, order.currency)}</td>
                      {isOrders && <td className="text-right tabular-nums">{Math.round(order.receivedRatio * 100)}%</td>}
                      <td>
                        <span className={`badge badge-soft badge-sm ${PURCHASE_STATUS_BADGE[order.status]}`}>{PURCHASE_STATUS_LABELS[order.status]}</span>
                        {order.hasReturns && <span className="badge badge-error badge-soft badge-sm ml-1">Con devolución</span>}
                      </td>
                    </tr>
                  ))}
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
