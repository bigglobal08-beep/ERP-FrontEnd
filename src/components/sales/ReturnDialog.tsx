"use client";

import { useEffect, useState } from "react";
import { fetchReturnReasons, returnShipment } from "@/app/actions/sales-actions";
import IconLabel from "@/components/ui/IconLabel";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalSuccess, withLoading } from "@/components/ui/modal/modal";
import type { IShipment } from "@/lib/sales/interface";

/**
 * Devolución de cliente de un envío entregado: por partida, cantidad (o series) que regresa y su motivo (de
 * Configuración de Ventas). Entra a Cuarentena para inspeccionarse.
 */
export default function ReturnDialog({ shipment, onDone, onClose }: { shipment: IShipment; onDone: () => void; onClose: () => void }) {
  const lines = shipment.lines.filter((line) => line.quantity - line.returnedQuantity > 0);
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [serials, setSerials] = useState<Record<string, string[]>>({});
  // Motivo de cada partida (id) y los que se pueden elegir (null = cargando)
  const [reasonIds, setReasonIds] = useState<Record<string, string>>({});
  const [reasons, setReasons] = useState<{ id: string; name: string }[] | null>(null);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    void fetchReturnReasons().then((res) => {
      if (!alive) return;
      setReasons(res.data ?? []);
      if (!res.success) setError(res.message);
    });
    return () => {
      alive = false;
    };
  }, []);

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
    const missing = lines.find((line) => body.some((item) => item.shipmentLineId === line.id) && !reasonIds[line.id]);
    if (missing) return setError(`Elige el motivo de ${missing.description}.`);
    const res = await withLoading(
      returnShipment(shipment.id, {
        notes: notes.trim() || null,
        lines: body.map((line) => ({ shipmentLineId: line.shipmentLineId, reasonId: reasonIds[line.shipmentLineId], quantity: line.quantity, ...("serials" in line && { serials: line.serials }) })),
      }),
      "Guardando...",
    );
    if (!res.success) return setError(res.message);
    onClose();
    await modalSuccess(res.message);
    onDone();
  };

  return (
    <FormDialog title={`Devolución del cliente · ${shipment.folio}`} onClose={onClose} wide>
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
              <th className="min-w-48">Motivo</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line) => {
              const left = line.quantity - line.returnedQuantity;
              const comesBack = line.serials.length ? (serials[line.id] ?? []).length > 0 : Number(quantities[line.id] || 0) > 0;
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
                  <td>
                    <select
                      className="select select-xs w-full"
                      aria-label={`Motivo de ${line.description}`}
                      value={reasonIds[line.id] ?? ""}
                      disabled={!comesBack || !reasons}
                      onChange={(event) => setReasonIds((current) => ({ ...current, [line.id]: event.target.value }))}
                    >
                      <option value="">{reasons ? "Elige el motivo" : "Cargando…"}</option>
                      {(reasons ?? []).map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mb-3 grid gap-3">
        <p className="text-base-content/60 text-sm">Recibió: queda registrado a tu nombre.</p>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Notas</IconLabel></span>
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
