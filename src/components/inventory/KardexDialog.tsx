"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchKardex } from "@/app/actions/inventory-actions";
import FormDialog from "@/components/ui/modal/FormDialog";
import StateMessage from "@/components/ui/StateMessage";
import { DOCUMENT_TYPE_LABELS, moneyText, quantityText, type IInventoryProduct, type IKardexRow } from "@/lib/inventory/interface";
import { inventoryDocumentHref } from "@/lib/inventory/routes";

const LIMIT = 50;

/** Kardex de un producto (todos los almacenes o uno): movimientos en orden con la existencia y el costo que dejó cada uno. */
export default function KardexDialog({
  productId,
  productLabel,
  warehouseId,
  warehouseLabel,
  showCosts,
  onClose,
}: {
  productId: string;
  productLabel: string;
  warehouseId?: string;
  warehouseLabel?: string;
  // Costos ocultos (Usuarios › Permisos): sin costo unitario, promedio ni valor
  showCosts: boolean;
  onClose: () => void;
}) {
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<IKardexRow[] | null>(null);
  const [extra, setExtra] = useState<{ total: number; averageCost: number | null; valuedQuantity: number; value: number | null; product?: IInventoryProduct } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetchKardex({ productId, warehouseId, page, limit: LIMIT }).then((res) => {
      if (!alive) return;
      if (!res.success) return setError(res.message);
      setRows(res.data ?? []);
      setExtra((res.dataExtra ?? null) as typeof extra);
    });
    return () => {
      alive = false;
    };
  }, [productId, warehouseId, page]);

  const decimals = extra?.product?.decimals ?? 0;
  const uom = extra?.product?.uom ?? "";
  const pages = Math.max(Math.ceil((extra?.total ?? 0) / LIMIT), 1);

  return (
    <FormDialog title={`Kardex · ${productLabel}`} onClose={onClose} wide="xl">
      <p className="text-base-content/70 mb-3 text-sm">
        {warehouseLabel ? `Movimientos del almacén ${warehouseLabel}. ` : "Movimientos de todos los almacenes. "}
        {/* El costo es por empresa: no depende del almacén del filtro */}
        {extra &&
          (showCosts
            ? `Toda la empresa: costo promedio ${moneyText(extra.averageCost)} · existencia valuada ${quantityText(extra.valuedQuantity, decimals)} ${uom} · valor ${moneyText(extra.value)}`
            : `Toda la empresa: existencia valuada ${quantityText(extra.valuedQuantity, decimals)} ${uom}`)}
      </p>
      {error ? (
        <StateMessage variant="error" message={error} />
      ) : !rows ? (
        <div className="flex justify-center p-6">
          <span className="loading loading-spinner" />
        </div>
      ) : !rows.length ? (
        <StateMessage message="Sin movimientos." />
      ) : (
        <div className="max-h-[60vh] overflow-auto">
          <table className="table table-sm table-pin-rows">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Folio</th>
                <th>Origen</th>
                <th>Destino</th>
                <th>Lote / serie</th>
                <th className="text-right">Entrada</th>
                <th className="text-right">Salida</th>
                <th className="text-right">Existencia</th>
                {showCosts && <th className="text-right">Costo unitario</th>}
                {showCosts && <th className="text-right">Costo promedio</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="hover:bg-base-200">
                  <td className="whitespace-nowrap">{row.date}</td>
                  <td className="whitespace-nowrap">
                    <Link href={inventoryDocumentHref(row.documentId)} className="link link-hover font-mono text-xs" title={DOCUMENT_TYPE_LABELS[row.documentType]}>
                      {row.folio}
                    </Link>
                  </td>
                  <td className="text-xs whitespace-nowrap">{row.origin ?? row.warehouseCode}</td>
                  <td className="text-xs whitespace-nowrap">{row.destination ?? "-"}</td>
                  <td className="text-xs">{row.lotName ? `${row.lotKind === "serial" ? "Serie" : "Lote"} ${row.lotName}` : "-"}</td>
                  <td className="text-success text-right tabular-nums">{row.quantity > 0 ? quantityText(row.quantity, decimals) : ""}</td>
                  <td className="text-error text-right tabular-nums">{row.quantity < 0 ? quantityText(-row.quantity, decimals) : ""}</td>
                  <td className="text-right tabular-nums">{quantityText(row.warehouseQuantityAfter, decimals)}</td>
                  {showCosts && <td className="text-right tabular-nums">{moneyText(row.unitCost)}</td>}
                  {showCosts && <td className="text-right tabular-nums">{row.valued ? moneyText(row.averageCostAfter) : "-"}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <div className="mt-3 flex items-center justify-end gap-2 text-sm">
          <button type="button" className="btn btn-ghost btn-sm btn-square" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Anterior">
            <ChevronLeft className="size-4" />
          </button>
          <span>
            {page} de {pages}
          </span>
          <button type="button" className="btn btn-ghost btn-sm btn-square" disabled={page >= pages} onClick={() => setPage(page + 1)} aria-label="Siguiente">
            <ChevronRight className="size-4" />
          </button>
        </div>
      )}
    </FormDialog>
  );
}
