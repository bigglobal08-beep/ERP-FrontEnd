"use client";

import Link from "next/link";
import ListLayout, { ListBody, STICKY_HEAD, TABLE_WRAPPER } from "@/components/ui/list/ListLayout";
import ListToolbar from "@/components/ui/list/ListToolbar";
import Pagination from "@/components/ui/list/Pagination";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { COUNT_SCOPES, COUNT_STATUS_BADGE, COUNT_STATUS_LABELS, type IInventoryCount, type IInventoryWarehouse } from "@/lib/inventory/interface";
import { inventoryCountHref, newInventoryCountHref } from "@/lib/inventory/routes";
import type { FilterGroup } from "@/lib/listSearch";

/** Conteos de inventario, los más recientes primero. */
export default function CountsList({
  counts,
  total,
  page,
  limit,
  warehouses,
  branchFilter,
  canCreate,
  tabs,
}: {
  counts: IInventoryCount[];
  total: number;
  page: number;
  limit: number;
  warehouses: IInventoryWarehouse[];
  // Filtro Sucursal (por defecto la actual del selector); null sin Sucursales
  branchFilter: FilterGroup | null;
  canCreate: boolean;
  tabs: React.ReactNode;
}) {
  const filterGroups: FilterGroup[] = [
    ...(branchFilter ? [branchFilter] : []),
    {
      key: "status",
      label: "Estatus",
      options: [
        { value: "counting", label: "Contando" },
        { value: "done", label: "Terminados" },
        { value: "cancelled", label: "Cancelados" },
      ],
    },
    { key: "warehouseId", label: "Almacén", options: warehouses.filter((item) => item.type !== "transit").map((item) => ({ value: item.id, label: `${item.code} · ${item.name}` })) },
  ];

  return (
    <PendingNavigationRoot>
      <ListLayout>
        {tabs}
        <ListToolbar createLabel="Nuevo conteo" createHref={canCreate ? newInventoryCountHref : undefined} filterGroups={filterGroups} searchPlaceholder="Buscar por folio..." />
        <ListBody>
          <PendingSwap skeleton={<TableSkeleton rows={10} columns={7} />}>
            {!counts.length ? (
              <StateMessage message="Sin conteos." />
            ) : (
              <div className={TABLE_WRAPPER}>
                <table className="table table-sm">
                  <thead className={STICKY_HEAD}>
                    <tr>
                      <th>Folio</th>
                      <th>Fecha</th>
                      <th>Almacén</th>
                      <th>Alcance</th>
                      <th className="text-right">Contados</th>
                      <th className="text-right">Diferencias</th>
                      <th>Estatus</th>
                    </tr>
                  </thead>
                  <tbody>
                    {counts.map((count) => (
                      <tr key={count.id} className="hover:bg-base-200">
                        <td>
                          <Link href={inventoryCountHref(count.id)} className="link link-hover font-mono text-sm">
                            {count.folio}
                          </Link>
                          {count.purpose === "initial" && <span className="badge badge-ghost badge-xs ml-1">Carga inicial</span>}
                        </td>
                        <td className="whitespace-nowrap">{count.date}</td>
                        <td>{count.warehouseCode}</td>
                        <td>{COUNT_SCOPES.find((scope) => scope.value === count.scope)?.label}</td>
                        <td className="text-right tabular-nums">
                          {count.countedCount} / {count.lineCount}
                        </td>
                        <td className="text-right tabular-nums">{count.differenceCount}</td>
                        <td>
                          <span className={`badge badge-soft badge-sm ${COUNT_STATUS_BADGE[count.status]}`}>{COUNT_STATUS_LABELS[count.status]}</span>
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
    </PendingNavigationRoot>
  );
}
