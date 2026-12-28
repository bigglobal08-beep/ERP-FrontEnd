"use client";

import RelationBadges from "@/components/ui/documents/RelationBadges";
import { ArrowRightLeft, FileSpreadsheet, PackageMinus, Scale } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import ListActionsMenu from "@/components/ui/list/ListActionsMenu";
import ListLayout, { ListBody, STICKY_HEAD, TABLE_WRAPPER } from "@/components/ui/list/ListLayout";
import ListToolbar from "@/components/ui/list/ListToolbar";
import Pagination from "@/components/ui/list/Pagination";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { DOCUMENT_STATUS_BADGE, DOCUMENT_STATUS_LABELS, moneyText, type IInventoryDocument, type IInventoryWarehouse, type InventoryOperations } from "@/lib/inventory/interface";
import { inventoryDocumentHref, newInventoryDocumentHref } from "@/lib/inventory/routes";
import type { FilterGroup } from "@/lib/listSearch";
import BackorderBadge from "./BackorderBadge";
import InitialLoadImport from "./InitialLoadImport";

/** Documentos de inventario, los más recientes primero. */
export default function DocumentsList({
  documents,
  total,
  page,
  limit,
  warehouses,
  branchFilter,
  can,
  canImport,
  showCosts,
  tabs,
}: {
  documents: IInventoryDocument[];
  total: number;
  page: number;
  limit: number;
  warehouses: IInventoryWarehouse[];
  // Filtro Sucursal (por defecto la actual del selector); null sin Sucursales
  branchFilter: FilterGroup | null;
  // Qué documentos puede crear (acciones de la vista en Usuarios › Permisos)
  can: Pick<InventoryOperations, "createInitial" | "createTransfer" | "createAdjustment" | "createConsumption">;
  // Carga inicial por Excel: crear y aplicar, y que la configuración lo permita
  canImport: boolean;
  // Costos ocultos (Usuarios › Permisos): sin columna de total
  showCosts: boolean;
  tabs: React.ReactNode;
}) {
  const [importing, setImporting] = useState(false);
  const filterGroups: FilterGroup[] = [
    ...(branchFilter ? [branchFilter] : []),
    {
      key: "status",
      label: "Estatus",
      options: [
        { value: "open", label: "Pendientes (sin aplicar)" },
        { value: "draft", label: "Borradores" },
        { value: "confirmed", label: "Confirmados" },
        { value: "pending", label: "Por autorizar" },
        { value: "in_transit", label: "En tránsito" },
        { value: "done", label: "Aplicados" },
        { value: "cancelled", label: "Cancelados" },
      ],
    },
    { key: "backorder", label: "Backorder", options: [{ value: "yes", label: "Solo backorders y por recibir" }] },
    { key: "warehouseId", label: "Almacén", options: warehouses.filter((item) => item.type !== "transit").map((item) => ({ value: item.id, label: `${item.code} · ${item.name}` })) },
  ];

  return (
    <PendingNavigationRoot>
      <ListLayout>
        {tabs}
        <ListToolbar
          createLabel="Carga inicial"
          createHref={can.createInitial ? newInventoryDocumentHref("initial") : undefined}
          filterGroups={filterGroups}
          searchPlaceholder="Buscar por folio..."
          actions={
            <>
              {canImport && <ListActionsMenu actions={[{ key: "import", label: "Carga inicial desde Excel", icon: FileSpreadsheet, onSelect: () => setImporting(true) }]} />}
              {can.createTransfer && (
                <Link href={newInventoryDocumentHref("transfer")} className="btn btn-outline btn-sm">
                  <ArrowRightLeft className="size-4" />
                  Traspaso
                </Link>
              )}
              {can.createAdjustment && (
                <Link href={newInventoryDocumentHref("adjustment")} className="btn btn-outline btn-sm">
                  <Scale className="size-4" />
                  Ajuste
                </Link>
              )}
              {can.createConsumption && (
                <Link href={newInventoryDocumentHref("consumption")} className="btn btn-outline btn-sm">
                  <PackageMinus className="size-4" />
                  Consumo interno
                </Link>
              )}
            </>
          }
        />
        <ListBody>
          <PendingSwap skeleton={<TableSkeleton rows={10} columns={7} />}>
            {!documents.length ? (
              <StateMessage message="Sin documentos." />
            ) : (
              <div className={TABLE_WRAPPER}>
                <table className="table table-sm">
                  <thead className={STICKY_HEAD}>
                    <tr>
                      <th>Folio</th>
                      <th>Tipo</th>
                      <th>Fecha</th>
                      <th>Almacén</th>
                      <th className="text-right">Renglones</th>
                      {showCosts && <th className="text-right">Total</th>}
                      <th>Estatus</th>
                    </tr>
                  </thead>
                  <tbody>
                    {documents.map((doc) => (
                      <tr key={doc.id} className="hover:bg-base-200">
                        <td>
                          <Link href={inventoryDocumentHref(doc.id)} className="link link-hover font-mono text-sm">
                            {doc.folio ?? "Borrador"}
                          </Link>
                        </td>
                        <td>
                          {doc.typeLabel}
                          {doc.backorderOf && !["done", "cancelled"].includes(doc.status) && <BackorderBadge stage={doc.backorderStage} folio={doc.backorderOf.folio} size="xs" className="ml-2" />}
                          <span className="ml-2">
                            <RelationBadges relations={doc.relations} size="xs" />
                          </span>
                        </td>
                        <td className="whitespace-nowrap">{doc.date}</td>
                        <td>
                          {doc.warehouseCode}
                          {doc.destWarehouseCode && ` → ${doc.destWarehouseCode}`} <span className="text-base-content/60 text-xs">{doc.branchName}</span>
                        </td>
                        <td className="text-right tabular-nums">{doc.lineCount}</td>
                        {showCosts && <td className="text-right tabular-nums">{moneyText(doc.total)}</td>}
                        <td>
                          <span className={`badge badge-soft badge-sm ${DOCUMENT_STATUS_BADGE[doc.status]}`}>{DOCUMENT_STATUS_LABELS[doc.status]}</span>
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
      {importing && <InitialLoadImport warehouses={warehouses} onClose={() => setImporting(false)} />}
    </PendingNavigationRoot>
  );
}
