"use client";

import { useState, type FormEvent } from "react";
import { requestReturnPickup } from "@/app/actions/sales-actions";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalSuccess, withLoading } from "@/components/ui/modal/modal";
import type { IShipment } from "@/lib/sales/interface";

/** Pide a Logística recoger con el cliente lo que va a devolver. La devolución se registra cuando llega. */
export default function ReturnPickupDialog({ shipment, onDone, onClose }: { shipment: IShipment; onDone: () => void; onClose: () => void }) {
  const lines = shipment.lines.map((line) => ({ ...line, left: line.quantity - line.returnedQuantity })).filter((line) => line.left > 0);
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [reason, setReason] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [error, setError] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    const picked = lines.map((line) => ({ line, quantity: Number(quantities[line.id] || 0) })).filter((item) => item.quantity > 0);
    if (!picked.length) return setError("Indica lo que se recoge.");
    const over = picked.find(({ line, quantity }) => quantity > line.left);
    if (over) return setError(`${over.line.description}: se pueden recoger hasta ${over.line.left}.`);
    if (reason.trim().length < 3) return setError("Escribe por qué regresa.");
    const res = await withLoading(
      requestReturnPickup(shipment.id, {
        lines: picked.map(({ line, quantity }) => ({ shipmentLineId: line.id, quantity })),
        reason: reason.trim(),
        dueDate: dueDate || null,
      }),
      "Guardando...",
    );
    if (!res.success) return setError(res.message);
    onClose();
    await modalSuccess(res.message);
    onDone();
  };

  return (
    <FormDialog title={`Pedir recolección · ${shipment.folio}`} onClose={onClose} wide>
      <form onSubmit={submit} className="flex flex-col gap-3 text-sm">
        <p className="text-base-content/70">Aparece en Logística › Recolecciones. Cuando llegue la mercancía, registra aquí «Devolución del cliente».</p>
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Producto</th>
                <th className="text-right">Lo tiene el cliente</th>
                <th className="w-40 text-right">Se recoge</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line) => (
                <tr key={line.id}>
                  <td>{line.description}</td>
                  <td className="text-right tabular-nums">{line.left}</td>
                  <td className="text-right">
                    <input
                      type="number"
                      aria-label={`Cantidad de ${line.description}`}
                      className="input input-xs w-28 text-right"
                      min={0}
                      max={line.left}
                      step="any"
                      placeholder={`hasta ${line.left}`}
                      value={quantities[line.id] ?? ""}
                      onChange={(event) => setQuantities((current) => ({ ...current, [line.id]: event.target.value }))}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
          <label className="flex flex-col gap-1">
            <span className="font-medium">¿Por qué regresa? *</span>
            <input className="input input-sm w-full" maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-medium">¿Para cuándo?</span>
            <input type="date" className="input input-sm w-full" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
          </label>
        </div>
        {error && (
          <p role="alert" className="text-error">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-sm" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary btn-sm">
            Pedir recolección
          </button>
        </div>
      </form>
    </FormDialog>
  );
}
