"use client";

import RelationBadges from "@/components/ui/documents/RelationBadges";
import StageTabs from "@/components/ui/documents/StageTabs";
import type { StageCounts } from "@/lib/documents/stages";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import ListLayout, { ListBody, STICKY_HEAD, TABLE_WRAPPER } from "@/components/ui/list/ListLayout";
import ListToolbar from "@/components/ui/list/ListToolbar";
import Pagination from "@/components/ui/list/Pagination";
import { PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { moneyText, type IInventoryDocument } from "@/lib/inventory/interface";
import { listHref } from "@/lib/listParams";
import type { FilterGroup } from "@/lib/listSearch";
import { SALE_ORDERS_PATH, SALE_RETURNS_PATH } from "@/lib/sales/routes";

/** Devoluciones de clientes (entradas DVC a Cuarentena, ligadas al pedido y al envío). */
export default function SaleReturnsList({
  documents,
  total,
  counts,
  page,
  limit,
  branchFilter,
}: {
  documents: IInventoryDocument[];
  total: number;
  // Números de las pestañas por etapa
  counts: StageCounts;
  page: number;
  limit: number;
  branchFilter: FilterGroup | null;
}) {
  const searchParams = useSearchParams();
  const filterGroups: FilterGroup[] = [
    ...(branchFilter ? [branchFilter] : []),
    { key: "inspection", label: "Inspección", options: [{ value: "pending", label: "Con algo en Cuarentena" }] },
  ];

  return (
    <ListLayout>
      <PageTitle title="Devoluciones de clientes" />
      <StageTabs list="sale-returns" counts={counts} />
      <ListToolbar filterGroups={filterGroups} searchPlaceholder="Buscar por folio, pedido, cliente o motivo..." />
      <ListBody>
        <PendingSwap skeleton={<TableSkeleton rows={10} columns={8} />}>
          {!documents.length ? (
            <StateMessage message="Sin devoluciones de clientes." />
          ) : (
            <div className={TABLE_WRAPPER}>
              <table className="table table-sm">
                <thead className={STICKY_HEAD}>
                  <tr>
                    <th>Folio</th>
                    <th>Pedido</th>
                    <th>Cliente</th>
                    <th>Fecha</th>
                    <th>Motivo</th>
                    <th>Almacén</th>
                    <th className="text-right">Renglones</th>
                    <th className="text-right">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {documents.map((doc) => (
                    <tr key={doc.id} className="hover:bg-base-200">
                      <td className="whitespace-nowrap">
                        <Link href={listHref(SALE_RETURNS_PATH, searchParams, { id: doc.id })} className="link link-hover font-mono text-sm">
                          {doc.folio}
                        </Link>
                        <span className="ml-2">
                          <RelationBadges relations={doc.relations} size="xs" />
                        </span>
                      </td>
                      <td className="font-mono text-sm whitespace-nowrap">
                        {doc.saleOrderId ? (
                          <Link href={`${SALE_ORDERS_PATH}?id=${encodeURIComponent(doc.saleOrderId)}`} className="link link-hover">
                            {doc.saleFolio}
                          </Link>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td>{doc.clientName ?? "-"}</td>
                      <td className="whitespace-nowrap">{doc.date}</td>
                      <td className="max-w-60 truncate" title={doc.reason ?? ""}>
                        {doc.reason ?? "-"}
                      </td>
                      <td>
                        {doc.warehouseCode} <span className="text-base-content/60 text-xs">{doc.branchName}</span>
                      </td>
                      <td className="text-right tabular-nums">{doc.lineCount}</td>
                      <td className="text-right tabular-nums">{moneyText(doc.total)}</td>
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
