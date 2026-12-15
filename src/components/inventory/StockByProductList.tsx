"use client";

import { History } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchStockReservations } from "@/app/actions/inventory-actions";
import ListLayout, { ListBody, STICKY_HEAD, TABLE_WRAPPER } from "@/components/ui/list/ListLayout";
import ListToolbar from "@/components/ui/list/ListToolbar";
import Pagination from "@/components/ui/list/Pagination";
import FormDialog from "@/components/ui/modal/FormDialog";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { moneyText, quantityText, type IInventoryWarehouse, type IStockProductRow, type IStockReservation } from "@/lib/inventory/interface";
import type { FilterGroup } from "@/lib/listSearch";
import KardexDialog from "./KardexDialog";

const SALE_ORDERS_PATH = "/app/sales/orders";

/** Pedidos que tienen apartado el producto en el almacén. */
function ReservationsDialog({ row, onClose }: { row: IStockProductRow; onClose: () => void }) {
  const [orders, setOrders] = useState<IStockReservation[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    fetchStockReservations(row.productId, row.warehouseId).then((res) => (res.success ? setOrders(res.data ?? []) : setError(res.message)));
  }, [row.productId, row.warehouseId]);
  const decimals = row.product?.decimals ?? 0;
  return (
    <FormDialog title={`Apartado de ${row.product?.sku ?? row.product?.name ?? ""} en ${row.warehouseCode ?? ""}`} onClose={onClose}>
      {!orders ? (
        <p className="text-sm">{error || "Cargando..."}</p>
      ) : !orders.length ? (
        <p className="text-sm">Ningún pedido lo tiene apartado.</p>
      ) : (
        <table className="table table-sm">
          <thead>
            <tr>
              <th>Pedido</th>
              <th>Cliente</th>
              <th>Entrega</th>
              <th className="text-right">Apartado</th>
              <th className="text-right">En Embarque</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.orderId}>
                <td>
                  <Link href={`${SALE_ORDERS_PATH}?id=${encodeURIComponent(order.orderId)}`} className="link font-mono text-sm">
                    {order.folio}
                  </Link>
                </td>
                <td>{order.client}</td>
                <td className="text-sm">{order.expectedDate ?? "-"}</td>
                <td className="text-right tabular-nums">{quantityText(order.reserved, decimals)}</td>
                <td className="text-right tabular-nums">{order.inShipping ? quantityText(order.inShipping, decimals) : "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </FormDialog>
  );
}

/**
 * Existencias por producto y almacén: a la mano (lo físico), no disponible (por acomodar, en Cuarentena o
 * caducado), apartado por pedidos de venta (clic: quién lo aparta) y disponible para vender.
 */
export default function StockByProductList({
  rows,
  total,
  page,
  limit,
  warehouses,
  tabs,
  viewSwitch,
  showCosts,
  branchFilter,
}: {
  rows: IStockProductRow[];
  total: number;
  page: number;
  limit: number;
  warehouses: IInventoryWarehouse[];
  tabs: React.ReactNode;
  viewSwitch: React.ReactNode;
  showCosts: boolean;
  branchFilter: FilterGroup | null;
}) {
  const [kardex, setKardex] = useState<IStockProductRow | null>(null);
  const [reservations, setReservations] = useState<IStockProductRow | null>(null);
  const filterGroups: FilterGroup[] = [
    ...(branchFilter ? [branchFilter] : []),
    {
      key: "warehouseId",
      label: "Almacén",
      options: warehouses.filter((item) => item.type !== "transit").map((item) => ({ value: item.id, label: `${item.code} · ${item.name}` })),
    },
  ];

  return (
    <PendingNavigationRoot>
      <ListLayout>
        {tabs}
        <div className="flex flex-wrap items-center gap-2">
          {viewSwitch}
          <div className="min-w-0 flex-1">
            <ListToolbar filterGroups={filterGroups} searchPlaceholder="Buscar por SKU o producto..." />
          </div>
        </div>
        <ListBody>
          <PendingSwap skeleton={<TableSkeleton rows={10} columns={8} />}>
            {!rows.length ? (
              <StateMessage message="Sin existencias." />
            ) : (
              <div className={TABLE_WRAPPER}>
                <table className="table table-sm">
                  <thead className={STICKY_HEAD}>
                    <tr>
                      <th>Producto</th>
                      <th>Almacén</th>
                      <th className="text-right" title="Lo físico que hay en el almacén">
                        A la mano
                      </th>
                      <th className="text-right" title="Por acomodar, en Cuarentena o caducado">
                        No disponible
                      </th>
                      <th className="text-right" title="Apartado por pedidos de venta confirmados (incluye lo surtido en Embarque)">
                        Apartado
                      </th>
                      <th className="text-right" title="Lo que se puede vender">
                        Disponible
                      </th>
                      {showCosts && <th className="text-right">Valor</th>}
                      <th className="w-10" />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => {
                      const decimals = row.product?.decimals ?? 0;
                      const uom = row.product?.uom ?? "";
                      return (
                        <tr key={row.id} className="hover:bg-base-200">
                          <td>
                            <p className="font-medium">{row.product?.name ?? row.productId}</p>
                            {row.product?.sku && <p className="text-base-content/60 font-mono text-xs">{row.product.sku}</p>}
                          </td>
                          <td className="whitespace-nowrap">
                            {row.warehouseCode}
                            {!row.sellable && <span className="badge badge-ghost badge-xs ml-1">No vende</span>}
                          </td>
                          <td className="text-right tabular-nums">
                            {quantityText(row.onHand, decimals)} {uom}
                          </td>
                          <td className="text-base-content/70 text-right tabular-nums">{row.notAvailable ? quantityText(row.notAvailable, decimals) : "-"}</td>
                          <td className="text-right tabular-nums">
                            {row.reserved ? (
                              <button type="button" className="link link-primary" title="Ver los pedidos que lo apartan" onClick={() => setReservations(row)}>
                                {quantityText(row.reserved, decimals)}
                              </button>
                            ) : (
                              "-"
                            )}
                          </td>
                          <td className={`text-right font-semibold tabular-nums ${row.available <= 0 ? "text-warning" : ""}`}>
                            {quantityText(row.available, decimals)} {uom}
                          </td>
                          {showCosts && (
                            <td className="text-right tabular-nums">
                              {row.valued && row.averageCost !== null ? moneyText(row.onHand * row.averageCost) : "-"}
                            </td>
                          )}
                          <td>
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs btn-square"
                              title="Kardex"
                              aria-label={`Kardex de ${row.product?.name ?? ""}`}
                              onClick={() => setKardex(row)}
                            >
                              <History className="size-4" />
                            </button>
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
      {reservations && <ReservationsDialog row={reservations} onClose={() => setReservations(null)} />}
      {kardex && (
        <KardexDialog
          productId={kardex.productId}
          productLabel={`${kardex.product?.sku ? `${kardex.product.sku} · ` : ""}${kardex.product?.name ?? ""}`}
          warehouseId={kardex.warehouseId}
          warehouseLabel={kardex.warehouseCode ?? undefined}
          showCosts={showCosts}
          onClose={() => setKardex(null)}
        />
      )}
    </PendingNavigationRoot>
  );
}
