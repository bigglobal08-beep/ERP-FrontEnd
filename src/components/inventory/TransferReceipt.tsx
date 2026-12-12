"use client";

import { PackageCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { fetchInventoryLocations, fetchStockLocations, receiveTransfer, updateInventoryDocument } from "@/app/actions/inventory-actions";
import { destLocationOptions, suggestDestLocation, type IStockLocation } from "@/lib/inventory/suggest";
import { modalConfirm, modalError, withLoading } from "@/components/ui/modal/modal";
import { quantityText, type IInventoryDocument, type IInventoryLocation } from "@/lib/inventory/interface";

/** Recepción de un traspaso entre sucursales: ubicación destino por renglón (si el destino las controla) y Recibir. */
export default function TransferReceipt({
  document,
  destUsesLocations,
  receiverId,
}: {
  document: IInventoryDocument;
  destUsesLocations: boolean;
  // Recibió (almacenista del destino), elegido en el panel de almacenistas
  receiverId?: string;
}) {
  const router = useRouter();
  const [locations, setLocations] = useState<IInventoryLocation[]>([]);
  const [chosen, setChosen] = useState<Record<string, string>>(() =>
    // Sin ubicación capturada: propone la ubicación fija del producto en el almacén destino
    Object.fromEntries(
      (document.lines ?? []).map((line) => [
        line.id,
        line.destLocationId ?? line.product?.fixedLocations?.find((item) => item.warehouseId === document.destWarehouseId)?.locationId ?? "",
      ]),
    ),
  );

  const [stock, setStock] = useState<IStockLocation[]>([]);

  useEffect(() => {
    const destId = document.destWarehouseId;
    if (!destUsesLocations || !destId) return;
    let alive = true;
    const lines = document.lines ?? [];
    Promise.all([fetchInventoryLocations(destId), fetchStockLocations(destId, [...new Set(lines.map((line) => line.productId))])]).then(([locationsRes, stockRes]) => {
      if (!alive) return;
      const list = locationsRes.data ?? [];
      const rows = stockRes.data ?? [];
      setLocations(list);
      setStock(rows);
      // Sin ubicación: la sugerida (fija → donde ya hay existencia → Recepción)
      setChosen((current) =>
        Object.fromEntries(
          lines.map((line) => [
            line.id,
            current[line.id] ||
              suggestDestLocation({
                productId: line.productId,
                lotName: line.lotName,
                fixedLocationId: line.product?.fixedLocations?.find((item) => item.warehouseId === destId)?.locationId,
                stock: rows,
                locations: list,
              }) ||
              "",
          ]),
        ),
      );
    });
    return () => {
      alive = false;
    };
  }, [destUsesLocations, document.destWarehouseId, document.lines]);

  const receive = async () => {
    const lines = document.lines ?? [];
    if (destUsesLocations && lines.some((line) => !chosen[line.id])) return modalError("Elige la ubicación destino de cada renglón.");
    if (!receiverId && !document.receiver) return modalError("Elige quién recibió (Recibió, arriba).");
    const ok = await modalConfirm(`Entran ${lines.length} renglones a ${document.destWarehouseName}.`, { title: "¿Recibir el traspaso completo?", confirmText: "Recibir" });
    if (!ok) return;
    if (destUsesLocations) {
      const saved = await withLoading(
        updateInventoryDocument(document.id, {
          lines: lines.map((line) => ({
            id: line.id,
            direction: null,
            productId: line.productId,
            locationId: line.locationId,
            lotName: line.lotName,
            expiryDate: line.expiryDate,
            serials: line.serials,
            quantity: line.quantity,
            unitCost: null,
            destLocationId: chosen[line.id] || null,
          })),
        }),
        "Guardando ubicaciones...",
      );
      if (!saved.success) return modalError(saved.message);
    }
    const res = await withLoading(receiveTransfer(document.id, { receiverId }), "Recibiendo...");
    if (!res.success) return modalError(res.message);
    toast.success(res.message);
    router.refresh();
  };

  return (
    <section className="border-info/40 bg-info/5 rounded-box mb-4 border p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm">
          En tránsito hacia <strong>{document.destWarehouseCode} · {document.destWarehouseName}</strong>
          {document.destBranchName ? ` (${document.destBranchName})` : ""}. Se recibe completo.
        </p>
        <button type="button" className="btn btn-primary btn-sm" onClick={receive}>
          <PackageCheck className="size-4" />
          Recibir
        </button>
      </div>
      {destUsesLocations && (
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Lote / series</th>
                <th className="text-right">Cantidad</th>
                <th>Ubicación destino *</th>
              </tr>
            </thead>
            <tbody>
              {(document.lines ?? []).map((line) => (
                <tr key={line.id}>
                  <td>{line.product ? `${line.product.sku ? `${line.product.sku} · ` : ""}${line.product.name}` : line.productId}</td>
                  <td className="text-xs">{line.lotName ?? (line.serials.length ? line.serials.join(", ") : "-")}</td>
                  <td className="text-right tabular-nums">
                    {quantityText(line.quantity, line.product?.decimals ?? 0)} {line.product?.uom ?? ""}
                  </td>
                  <td>
                    <select
                      className="select select-sm w-full max-w-xs"
                      value={chosen[line.id] ?? ""}
                      onChange={(event) => setChosen((current) => ({ ...current, [line.id]: event.target.value }))}
                      aria-label="Ubicación destino"
                    >
                      <option value="">Elige</option>
                      {/* Sugeridas primero: la fija y donde ya hay existencia */}
                      {destLocationOptions(
                        locations,
                        line.productId,
                        stock,
                        line.product?.fixedLocations?.find((item) => item.warehouseId === document.destWarehouseId)?.locationId,
                      ).map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label} · {option.hint}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
