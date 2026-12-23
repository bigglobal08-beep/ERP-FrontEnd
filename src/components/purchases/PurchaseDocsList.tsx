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
import { RECEIPTS_PATH, RETURNS_PATH } from "@/lib/purchases/routes";

/** Recepciones de compra o devoluciones a proveedor (documentos de inventario ligados a la orden). */
export default function PurchaseDocsList({
  kind,
  documents,
  total,
  counts,
  page,
  limit,
  branchFilter,
}: {
  kind: "receipts" | "returns";
  documents: IInventoryDocument[];
  total: number;
  // Números de las pestañas por etapa
  counts: StageCounts;
  page: number;
  limit: number;
  branchFilter: FilterGroup | null;
}) {
  const searchParams = useSearchParams();
  const path = kind === "receipts" ? RECEIPTS_PATH : RETURNS_PATH;
  const filterGroups: FilterGroup[] = [
    ...(branchFilter ? [branchFilter] : []),
    ...(kind === "receipts" ? [{ key: "inspection", label: "Inspección", options: [{ value: "pending", label: "Con algo en Cuarentena" }] }] : []),
  ];

  return (
    <ListLayout>
      <PageTitle title={kind === "receipts" ? "Recepciones" : "Devoluciones"} />
      {kind === "receipts" && <StageTabs list="purchase-receipts" counts={counts} />}
      <ListToolbar filterGroups={filterGroups} searchPlaceholder="Buscar por folio, orden de compra o proveedor..." />
      <ListBody>
        <PendingSwap skeleton={<TableSkeleton rows={10} columns={7} />}>
          {!documents.length ? (
            <StateMessage message={kind === "receipts" ? "Sin recepciones." : "Sin devoluciones."} />
          ) : (
            <div className={TABLE_WRAPPER}>
              <table className="table table-sm">
                <thead className={STICKY_HEAD}>
                  <tr>
                    <th>Folio</th>
                    <th>Orden de compra</th>
                    <th>Proveedor</th>
                    <th>Fecha</th>
                    <th>Almacén</th>
                    <th className="text-right">Renglones</th>
                    <th className="text-right">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {documents.map((doc) => (
                    <tr key={doc.id} className="hover:bg-base-200">
                      <td className="whitespace-nowrap">
                        <Link href={listHref(path, searchParams, { id: doc.id })} className="link link-hover font-mono text-sm">
                          {doc.folio}
                        </Link>
                        {doc.fromInspection && <span className="badge badge-warning badge-soft badge-xs ml-2">Rechazo</span>}
                        <span className="ml-2">
                          <RelationBadges relations={doc.relations} size="xs" />
                        </span>
                      </td>
                      <td className="font-mono text-sm">{doc.purchaseFolio ?? "-"}</td>
                      <td>{doc.supplierName ?? "-"}</td>
                      <td className="whitespace-nowrap">{doc.date}</td>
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
