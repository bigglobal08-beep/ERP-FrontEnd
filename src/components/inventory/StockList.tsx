"use client";

import { History } from "lucide-react";
import { useState } from "react";
import ListLayout, { ListBody, STICKY_HEAD, TABLE_WRAPPER } from "@/components/ui/list/ListLayout";
import ListToolbar from "@/components/ui/list/ListToolbar";
import Pagination from "@/components/ui/list/Pagination";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { moneyText, quantityText, type IInventoryWarehouse, type IStockRow } from "@/lib/inventory/interface";
import type { FilterGroup } from "@/lib/listSearch";
import KardexDialog from "./KardexDialog";

/** Existencias por producto, almacén, ubicación y lote o serie; cada renglón abre el kardex del producto en su almacén. */
export default function StockList({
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
  rows: IStockRow[];
  total: number;
  page: number;
  limit: number;
  warehouses: IInventoryWarehouse[];
  tabs: React.ReactNode;
  // Por producto / Por ubicación
  viewSwitch?: React.ReactNode;
  // Costos ocultos (Usuarios › Permisos): sin columnas de costo ni valor
  showCosts: boolean;
  // Filtro Sucursal (por defecto la actual del selector); null sin Sucursales
  branchFilter: FilterGroup | null;
}) {
  const [kardex, setKardex] = useState<IStockRow | null>(null);
  const filterGroups: FilterGroup[] = [
    // Por defecto la sucursal actual; quitarlo = todas las del usuario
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
            <ListToolbar filterGroups={filterGroups} searchPlaceholder="Buscar por SKU, producto, lote o serie..." />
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
                      <th>Ubicación</th>
                      <th>Lote / serie</th>
                      <th className="text-right" title="Lo físico que hay en esa ubicación y lote">
                        A la mano
                      </th>
                      {showCosts && <th className="text-right">Costo promedio</th>}
                      {showCosts && <th className="text-right">Valor</th>}
                      <th className="w-10" />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => {
                      const decimals = row.product?.decimals ?? 0;
                      return (
                        <tr key={row.id} className="hover:bg-base-200">
                          <td>
                            <p className="font-medium">{row.product?.name ?? row.productId}</p>
                            {row.product?.sku && <p className="text-base-content/60 font-mono text-xs">{row.product.sku}</p>}
                          </td>
                          <td className="whitespace-nowrap">
                            {row.warehouseCode}
                            {!row.available && (
                              <span className="badge badge-ghost badge-xs ml-1">
                                {row.locationFunction === "receiving"
                                  ? "Por acomodar"
                                  : row.locationFunction === "quarantine"
                                    ? "En cuarentena"
                                    : "No disponible"}
                              </span>
                            )}
                          </td>
                          <td className="font-mono text-xs">{row.locationCode ?? "-"}</td>
                          <td className="text-xs">
                            {row.lotName ? (
                              <>
                                {row.lotKind === "serial" ? "Serie" : "Lote"} {row.lotName}
                                {row.expiryDate && <span className="text-base-content/60 block">Caduca {row.expiryDate}</span>}
                              </>
                            ) : (
                              "-"
                            )}
                          </td>
                          <td className="text-right tabular-nums">
                            {quantityText(row.quantity, decimals)} {row.product?.uom ?? ""}
                          </td>
                          {showCosts && <td className="text-right tabular-nums">{moneyText(row.averageCost)}</td>}
                          {showCosts && (
                            <td className="text-right tabular-nums">
                              {row.valued && row.averageCost !== null ? moneyText(row.quantity * row.averageCost) : "-"}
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
