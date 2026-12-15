"use client";

import { PackageCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { fetchInventoryLocations, fetchStockLocations, receiveTransfer, updateInventoryDocument } from "@/app/actions/inventory-actions";
import { destLocationOptions, suggestDestLocation, type IStockLocation } from "@/lib/inventory/suggest";
import { modalConfirm, modalError, withLoading } from "@/components/ui/modal/modal";
import { quantityText, type IInventoryDocument, type IInventoryLocation } from "@/lib/inventory/interface";
import ReceiptDifferenceDialog, { type ReceiptDifferenceChoice, type ReceiptDifferenceLine } from "./ReceiptDifferenceDialog";

/**
 * Recepción de un traspaso entre sucursales: lo que llegó por renglón (por defecto, lo enviado), la ubicación destino
 * (si el destino las controla) y Recibir. Si no llegó todo, el diálogo decide qué pasa con lo que falta.
 */
export default function TransferReceipt({
  document,
  destUsesLocations,
  receiverId,
  canCloseDifference,
}: {
  document: IInventoryDocument;
  destUsesLocations: boolean;
  // Recibió (almacenista del destino), elegido en el panel de almacenistas
  receiverId?: string;
  // Cerrar lo que no llegó como faltante: configuración y acción «Cerrar faltantes al recibir»
  canCloseDifference: boolean;
}) {
  const router = useRouter();
  // Lo que llegó: cantidad (texto del input) o las series marcadas
  const [arrived, setArrived] = useState<Record<string, string>>(() =>
    Object.fromEntries((document.lines ?? []).map((line) => [line.id, String(line.quantity)])),
  );
  const [arrivedSerials, setArrivedSerials] = useState<Record<string, string[]>>(() =>
    Object.fromEntries((document.lines ?? []).map((line) => [line.id, line.serials])),
  );
  const [difference, setDifference] = useState<ReceiptDifferenceLine[] | null>(null);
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
    Promise.all([fetchInventoryLocations(destId), fetchStockLocations(destId, [...new Set(lines.map((line) => line.productId))])]).then(
      ([locationsRes, stockRes]) => {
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
      },
    );
    return () => {
      alive = false;
    };
  }, [destUsesLocations, document.destWarehouseId, document.lines]);

  const receivedOf = (lineId: string) => {
    const line = (document.lines ?? []).find((item) => item.id === lineId)!;
    if (line.serials.length) return (arrivedSerials[lineId] ?? []).length;
    const value = Number(arrived[lineId]);
    return Number.isFinite(value) ? value : NaN;
  };

  const receive = async () => {
    const lines = document.lines ?? [];
    if (!receiverId && !document.receiver) return modalError("Elige quién recibió (Recibió, arriba).");
    const bad = lines.find((line) => !(receivedOf(line.id) >= 0) || receivedOf(line.id) > line.quantity);
    if (bad) return modalError("Lo recibido de cada renglón va de 0 a lo que se envió.");
    if (destUsesLocations && lines.some((line) => receivedOf(line.id) > 0 && !chosen[line.id]))
      return modalError("Elige la ubicación destino de cada renglón que llegó.");
    const short = lines.some((line) => receivedOf(line.id) < line.quantity);
    if (short) {
      setDifference(
        lines.map((line) => ({
          lineId: line.id,
          productName: line.product ? `${line.product.sku ? `${line.product.sku} · ` : ""}${line.product.name}` : line.productId,
          shipped: line.quantity,
          received: receivedOf(line.id),
        })),
      );
      return;
    }
    const ok = await modalConfirm(`Entran ${lines.length} renglones a ${document.destWarehouseName}.`, {
      title: "¿Recibir el traspaso completo?",
      confirmText: "Recibir",
    });
    if (ok) await submit();
  };

  const submit = async (choice?: ReceiptDifferenceChoice) => {
    setDifference(null);
    const lines = document.lines ?? [];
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
    const received = choice
      ? lines.map((line) => ({ lineId: line.id, quantity: receivedOf(line.id), ...(line.serials.length && { serials: arrivedSerials[line.id] ?? [] }) }))
      : undefined;
    const res = await withLoading(receiveTransfer(document.id, { receiverId, received, ...choice }), "Recibiendo...");
    if (!res.success) return modalError(res.message);
    toast.success(res.message);
    router.refresh();
  };

  return (
    <section className="border-info/40 bg-info/5 rounded-box mb-4 border p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm">
          En tránsito hacia{" "}
          <strong>
            {document.destWarehouseCode} · {document.destWarehouseName}
          </strong>
          {document.destBranchName ? ` (${document.destBranchName})` : ""}. Si no llegó todo, captura lo recibido.
        </p>
        <button type="button" className="btn btn-primary btn-sm" onClick={receive}>
          <PackageCheck className="size-4" />
          Recibir
        </button>
      </div>
      {difference && <ReceiptDifferenceDialog lines={difference} canClose={canCloseDifference} onSubmit={submit} onClose={() => setDifference(null)} />}
      <div className="overflow-x-auto">
        <table className="one2many-grid table table-sm">
          <thead>
            <tr>
              <th className="w-10 text-right">#</th>
              <th>Producto</th>
              <th>Lote / series</th>
              <th className="text-right">Enviado</th>
              <th>Recibido</th>
              {destUsesLocations && <th>Ubicación destino *</th>}
            </tr>
          </thead>
          <tbody>
            {(document.lines ?? []).map((line, index) => (
              <tr key={line.id}>
                <td className="text-base-content/60 text-right tabular-nums">{index + 1}</td>
                <td>{line.product ? `${line.product.sku ? `${line.product.sku} · ` : ""}${line.product.name}` : line.productId}</td>
                <td className="text-xs">{line.lotName ?? (line.serials.length ? `${line.serials.length} series` : "-")}</td>
                <td className="text-right tabular-nums">
                  {quantityText(line.quantity, line.product?.decimals ?? 0)} {line.product?.uom ?? ""}
                </td>
                <td>
                  {line.serials.length ? (
                    // Series: se marcan las que llegaron
                    <div className="flex flex-wrap gap-x-3 gap-y-1">
                      {line.serials.map((serial) => (
                        <label key={serial} className="flex items-center gap-1 text-xs">
                          <input
                            type="checkbox"
                            className="checkbox checkbox-xs"
                            checked={(arrivedSerials[line.id] ?? []).includes(serial)}
                            onChange={(event) =>
                              setArrivedSerials((current) => ({
                                ...current,
                                [line.id]: event.target.checked
                                  ? [...(current[line.id] ?? []), serial]
                                  : (current[line.id] ?? []).filter((item) => item !== serial),
                              }))
                            }
                          />
                          {serial}
                        </label>
                      ))}
                    </div>
                  ) : (
                    <input
                      type="number"
                      className={`input input-sm w-24 text-right ${receivedOf(line.id) < line.quantity ? "input-warning" : ""}`}
                      min={0}
                      max={line.quantity}
                      step="any"
                      value={arrived[line.id] ?? ""}
                      onChange={(event) => setArrived((current) => ({ ...current, [line.id]: event.target.value }))}
                      aria-label="Cantidad recibida"
                    />
                  )}
                </td>
                {destUsesLocations && (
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
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
