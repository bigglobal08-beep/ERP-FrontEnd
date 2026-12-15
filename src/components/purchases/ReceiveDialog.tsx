"use client";

import { useEffect, useState } from "react";
import { fetchPurchaseStockKeepers } from "@/app/actions/purchases-actions";
import FormDialog from "@/components/ui/modal/FormDialog";
import type { IPurchaseOrder, IStockKeeperOption, ReceiveInput } from "@/lib/purchases/interface";

const splitSerials = (text: string) =>
  text
    .split(/[\n,;]+/)
    .map((serial) => serial.trim())
    .filter(Boolean);

type Row = { quantity: string; lotName: string; expiryDate: string; serials: string };

const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });

/**
 * Recibir mercancía de una orden: por renglón lo que llegó (por defecto lo pendiente), lote y caducidad o series
 * según el producto, quién recibió y, en dólares, el tipo de cambio del día. Si queda algo pendiente, se elige si la
 * orden sigue abierta (backorder con el proveedor) o se cierra lo que falta (con motivo, si se permite).
 */
export default function ReceiveDialog({
  order,
  canClose,
  onSubmit,
  onClose,
}: {
  order: IPurchaseOrder;
  // Configuración y acción «Cerrar faltantes»
  canClose: boolean;
  onSubmit: (input: ReceiveInput) => void;
  onClose: () => void;
}) {
  const lines = (order.lines ?? []).filter((line) => line.quantity - line.receivedQuantity > 0);
  const [rows, setRows] = useState<Record<string, Row>>(() =>
    Object.fromEntries(
      lines.map((line) => [line.id, { quantity: String(Math.max(line.quantity - line.receivedQuantity, 0)), lotName: "", expiryDate: "", serials: "" }]),
    ),
  );
  const [keepers, setKeepers] = useState<IStockKeeperOption[]>([]);
  const [receiverId, setReceiverId] = useState("");
  const [exchangeRate, setExchangeRate] = useState(order.exchangeRate ? String(order.exchangeRate) : "");
  const [shortage, setShortage] = useState<"backorder" | "close">("backorder");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetchPurchaseStockKeepers(order.branchId).then((res) => setKeepers(res.data ?? []));
  }, [order.branchId]);

  const set = (id: string, change: Partial<Row>) => setRows((current) => ({ ...current, [id]: { ...current[id], ...change } }));
  const receivedOf = (id: string) => {
    const line = lines.find((item) => item.id === id)!;
    return line.product?.tracking === "serial" ? splitSerials(rows[id].serials).length : Number(rows[id].quantity) || 0;
  };
  const leavesPending = lines.some((line) => receivedOf(line.id) < line.quantity - line.receivedQuantity);

  const submit = () => {
    setError("");
    if (!receiverId) return setError("Elige quién recibió.");
    if (order.currency === "USD" && !(Number(exchangeRate) > 0)) return setError("Captura el tipo de cambio del día.");
    const picked = lines.filter((line) => receivedOf(line.id) > 0);
    if (!picked.length) return setError("Captura lo que llegó.");
    for (const line of picked) {
      const row = rows[line.id];
      if (line.product?.tracking === "lot" && !row.lotName.trim()) return setError(`${line.description}: captura el lote.`);
      if (line.product?.tracking === "lot" && line.product.expiryTracking && !row.expiryDate)
        return setError(`${line.description}: captura la caducidad del lote.`);
    }
    if (leavesPending && shortage === "close" && reason.trim().length < 3) return setError("Escribe el motivo para cerrar lo que falta.");
    onSubmit({
      receiverId,
      exchangeRate: order.currency === "USD" ? Number(exchangeRate) : null,
      lines: picked.map((line) => ({
        purchaseLineId: line.id,
        quantity: receivedOf(line.id),
        lotName: rows[line.id].lotName.trim() || null,
        expiryDate: rows[line.id].expiryDate || null,
        ...(line.product?.tracking === "serial" && { serials: splitSerials(rows[line.id].serials) }),
      })),
      ...(leavesPending && { shortage, shortageReason: shortage === "close" ? reason.trim() : null }),
    });
  };

  return (
    <FormDialog title={`Recibir ${order.folio}`} onClose={onClose} wide="xl">
      <p className="text-base-content/70 mb-3 text-sm">
        Entra a la ubicación de Recepción de {order.warehouseCode}; lo que requiere inspección, a Cuarentena. Captura lo que llegó de cada renglón (0 = no
        llegó).
      </p>
      <div className="border-base-300 rounded-box mb-4 overflow-x-auto border">
        <table className="table table-sm">
          <thead>
            <tr>
              <th className="w-10 text-right">#</th>
              <th>Producto</th>
              <th className="text-right">Pendiente</th>
              <th>Llegó</th>
              <th>Lote / caducidad o series</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line) => {
              const row = rows[line.id];
              const tracking = line.product?.tracking ?? "none";
              return (
                <tr key={line.id}>
                  <td className="text-base-content/60 text-right tabular-nums">{line.number}</td>
                  <td>
                    {line.description}
                    {line.product?.requiresInspection && <span className="badge badge-warning badge-soft badge-xs ml-2">Inspección</span>}
                  </td>
                  <td className="text-right tabular-nums">{line.quantity - line.receivedQuantity}</td>
                  <td>
                    {tracking === "serial" ? (
                      <span className="tabular-nums">{receivedOf(line.id)}</span>
                    ) : (
                      <input
                        type="number"
                        className="input input-sm w-24 text-right"
                        min={0}
                        step="any"
                        value={row.quantity}
                        onChange={(event) => set(line.id, { quantity: event.target.value })}
                        aria-label="Cantidad que llegó"
                      />
                    )}
                  </td>
                  <td>
                    {tracking === "lot" && (
                      <div className="flex gap-2">
                        <input
                          className="input input-sm w-36"
                          placeholder="Lote"
                          maxLength={60}
                          value={row.lotName}
                          onChange={(event) => set(line.id, { lotName: event.target.value })}
                        />
                        {line.product?.expiryTracking && (
                          <span className="flex flex-col">
                            <input
                              type="date"
                              className={`input input-sm w-40 ${row.expiryDate && row.expiryDate < today ? "input-error" : ""}`}
                              value={row.expiryDate}
                              onChange={(event) => set(line.id, { expiryDate: event.target.value })}
                              aria-label="Caducidad"
                            />
                            {row.expiryDate && row.expiryDate < today && <span className="text-error text-xs">Ya caducó: no contará como disponible</span>}
                          </span>
                        )}
                      </div>
                    )}
                    {tracking === "serial" && (
                      <textarea
                        className="textarea textarea-sm w-full min-w-56"
                        rows={2}
                        placeholder="Una serie por renglón o separadas por coma"
                        value={row.serials}
                        onChange={(event) => set(line.id, { serials: event.target.value })}
                      />
                    )}
                    {tracking === "none" && <span className="text-base-content/50">-</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Recibió *</span>
          <select className="select select-sm w-full" value={receiverId} onChange={(event) => setReceiverId(event.target.value)}>
            <option value="">Elige</option>
            {keepers.map((keeper) => (
              <option key={keeper.id} value={keeper.id}>
                {keeper.name}
                {keeper.position ? ` · ${keeper.position}` : ""}
              </option>
            ))}
          </select>
        </label>
        {order.currency === "USD" && (
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Tipo de cambio del día *</span>
            <input
              type="number"
              className="input input-sm w-full"
              min={0}
              step="0.0001"
              value={exchangeRate}
              onChange={(event) => setExchangeRate(event.target.value)}
            />
          </label>
        )}
      </div>

      {leavesPending && (
        <div className="mb-4 flex flex-col gap-2">
          <p className="text-sm font-medium">No llegó todo. ¿Qué pasa con lo que falta?</p>
          <label className="flex items-start gap-2">
            <input type="radio" className="radio radio-sm mt-0.5" checked={shortage === "backorder"} onChange={() => setShortage("backorder")} />
            <span className="text-sm">
              <span className="font-medium">Sigue pendiente con el proveedor</span>
              <span className="text-base-content/60 block text-xs">La orden queda recibida parcial hasta que llegue el resto.</span>
            </span>
          </label>
          {canClose && (
            <label className="flex items-start gap-2">
              <input type="radio" className="radio radio-sm mt-0.5" checked={shortage === "close"} onChange={() => setShortage("close")} />
              <span className="text-sm">
                <span className="font-medium">Cerrar lo que falta</span>
                <span className="text-base-content/60 block text-xs">La orden queda recibida; lo que faltó ya no se espera.</span>
              </span>
            </label>
          )}
          {shortage === "close" && (
            <textarea
              className="textarea textarea-sm w-full"
              rows={2}
              maxLength={300}
              placeholder="Motivo (obligatorio)"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          )}
        </div>
      )}

      {error && <p className="text-error mb-3 text-sm">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-sm" onClick={onClose}>
          Cancelar
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={submit}>
          Recibir
        </button>
      </div>
    </FormDialog>
  );
}
