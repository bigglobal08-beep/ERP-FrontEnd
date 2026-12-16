"use client";

import { useEffect, useState } from "react";
import { fetchSaleStockKeepers, returnShipment } from "@/app/actions/sales-actions";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalSuccess, withLoading } from "@/components/ui/modal/modal";
import type { IShipment, IStockKeeperOption } from "@/lib/sales/interface";

/**
 * Devolución de cliente de un envío entregado: por partida, cantidad (o series) que regresa, quién la recibió y
 * el motivo. Entra a Cuarentena para inspeccionarse.
 */
export default function ReturnDialog({ shipment, onDone, onClose }: { shipment: IShipment; onDone: () => void; onClose: () => void }) {
  const lines = shipment.lines.filter((line) => line.quantity - line.returnedQuantity > 0);
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [serials, setSerials] = useState<Record<string, string[]>>({});
  const [receiverId, setReceiverId] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [keepers, setKeepers] = useState<IStockKeeperOption[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchSaleStockKeepers(shipment.branchId).then((res) => setKeepers(res.data ?? []));
  }, [shipment.branchId]);

  const toggleSerial = (lineId: string, serial: string, checked: boolean) =>
    setSerials((current) => ({
      ...current,
      [lineId]: checked ? [...(current[lineId] ?? []), serial] : (current[lineId] ?? []).filter((item) => item !== serial),
    }));

  const submit = async () => {
    setError("");
    const body = lines
      .map((line) => {
        const left = line.quantity - line.returnedQuantity;
        if (line.serials.length) {
          const picked = serials[line.id] ?? [];
          return { shipmentLineId: line.id, quantity: picked.length, serials: picked, left };
        }
        return { shipmentLineId: line.id, quantity: Number(quantities[line.id] || 0), left };
      })
      .filter((line) => line.quantity > 0);
    if (!body.length) return setError("Indica lo que regresa.");
    const over = body.find((line) => line.quantity > line.left);
    if (over) return setError(`Una partida rebasa lo que se puede devolver (${over.left}).`);
    if (!receiverId) return setError("Elige quién recibió.");
    if (reason.trim().length < 3) return setError("Escribe el motivo.");
    const res = await withLoading(
      returnShipment(shipment.id, {
        receiverId,
        reason: reason.trim(),
        notes: notes.trim() || null,
        lines: body.map((line) => ({ shipmentLineId: line.shipmentLineId, quantity: line.quantity, ...("serials" in line && { serials: line.serials }) })),
      }),
      "Guardando...",
    );
    if (!res.success) return setError(res.message);
    onClose();
    await modalSuccess(res.message);
    onDone();
  };

  return (
    <FormDialog title={`Devolución del cliente · ${shipment.folio}`} onClose={onClose}>
      <p className="text-base-content/70 mb-3 text-sm">Lo devuelto entra a Cuarentena: ahí se inspecciona y se libera o se manda a Merma.</p>
      <div className="mb-3 overflow-x-auto">
        <table className="table table-sm">
          <thead>
            <tr>
              <th className="w-10 text-right">#</th>
              <th>Producto</th>
              <th className="text-right">Entregado</th>
              <th className="text-right">Devuelto</th>
              <th className="w-40">Regresa</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line) => {
              const left = line.quantity - line.returnedQuantity;
              return (
                <tr key={line.id}>
                  <td className="text-base-content/60 text-right tabular-nums">{line.lineNumber ?? "-"}</td>
                  <td>
                    {line.description}
                    {line.lotName && <span className="text-base-content/60 text-xs"> · lote {line.lotName}</span>}
                  </td>
                  <td className="text-right tabular-nums">{line.quantity}</td>
                  <td className="text-right tabular-nums">{line.returnedQuantity || "-"}</td>
                  <td>
                    {line.serials.length ? (
                      <div className="flex flex-wrap gap-x-3 gap-y-1">
                        {line.serials
                          .filter((serial) => !line.returnedSerials.includes(serial))
                          .map((serial) => (
                            <label key={serial} className="flex items-center gap-1 text-xs">
                              <input
                                type="checkbox"
                                className="checkbox checkbox-xs"
                                checked={(serials[line.id] ?? []).includes(serial)}
                                onChange={(event) => toggleSerial(line.id, serial, event.target.checked)}
                              />
                              {serial}
                            </label>
                          ))}
                      </div>
                    ) : (
                      <input
                        type="number"
                        className="input input-xs w-28 text-right"
                        min={0}
                        max={left}
                        step="any"
                        placeholder={`hasta ${left}`}
                        value={quantities[line.id] ?? ""}
                        onChange={(event) => setQuantities((current) => ({ ...current, [line.id]: event.target.value }))}
                      />
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mb-3 grid gap-3">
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
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Motivo *</span>
          <textarea className="textarea textarea-sm w-full" rows={2} maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Notas</span>
          <input className="input input-sm w-full" maxLength={300} value={notes} onChange={(event) => setNotes(event.target.value)} />
        </label>
      </div>
      {error && <p className="text-error mb-3 text-sm">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-sm" onClick={onClose}>
          Cancelar
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={submit}>
          Registrar devolución
        </button>
      </div>
    </FormDialog>
  );
}
