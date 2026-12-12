"use client";

import { useEffect, useState } from "react";
import { fetchProductStock } from "@/app/actions/products-actions";
import StateMessage from "@/components/ui/StateMessage";

type Row = { branchId: string; branchName: string | null; warehouseId: string; warehouseCode: string; warehouseName: string; quantity: number };

/**
 * Existencia disponible por sucursal y almacén de toda la empresa: el vendedor ve de dónde pedir el traspaso.
 * Disponible = almacenes General, sin Cuarentena, sin lotes caducados y menos lo reservado.
 */
export default function ProductStockDetail({ productId, uom }: { productId: string; uom?: string | null }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetchProductStock(productId).then((res) => {
      if (!alive) return;
      if (!res.success) setError(res.message);
      else setRows(res.data ?? []);
    });
    return () => {
      alive = false;
    };
  }, [productId]);

  if (error) return <StateMessage variant="error" message={error} />;
  if (!rows) return <span className="loading loading-spinner loading-sm" />;
  if (!rows.length) return <p className="text-base-content/60 text-sm">Sin existencia disponible en ningún almacén.</p>;
  const total = rows.reduce((sum, row) => sum + row.quantity, 0);
  return (
    <div className="border-base-300 rounded-box overflow-x-auto border">
      <table className="table table-sm">
        <thead>
          <tr>
            <th>Sucursal</th>
            <th>Almacén</th>
            <th className="text-right">Disponible</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.warehouseId}>
              <td>{row.branchName ?? "-"}</td>
              <td>
                {row.warehouseCode} · {row.warehouseName}
              </td>
              <td className="text-right tabular-nums">
                {row.quantity} {uom ?? ""}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={2}>Toda la empresa</td>
            <td className="text-right tabular-nums">
              {total} {uom ?? ""}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
