"use client";

import { useState, type FormEvent } from "react";
import FormDialog from "@/components/ui/modal/FormDialog";
import type { IPurchaseOrder } from "@/lib/purchases/interface";

/** Orden confirmada: cambia entre recogerla nosotros (Logística) y que la entregue el proveedor. */
export default function PickupDialog({
  order,
  onSubmit,
  onClose,
}: {
  order: IPurchaseOrder;
  onSubmit: (body: { pickup: boolean; pickupPlace: string | null }) => void;
  onClose: () => void;
}) {
  const [pickup, setPickup] = useState(!!order.pickup);
  const [place, setPlace] = useState(order.pickupPlace ?? "");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit({ pickup, pickupPlace: pickup ? place.trim() || null : null });
  };
  return (
    <FormDialog title={`¿Quién la trae? · ${order.folio}`} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-3 text-sm">
        <label className="flex items-center gap-2">
          <input type="radio" name="pickup" className="radio radio-sm" checked={!pickup} onChange={() => setPickup(false)} />
          La entrega el proveedor
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name="pickup" className="radio radio-sm" checked={pickup} onChange={() => setPickup(true)} />
          La recogemos nosotros
        </label>
        {pickup ? (
          <label className="flex flex-col gap-1">
            <span className="font-medium">¿Dónde se recoge?</span>
            <input
              className="input input-sm w-full"
              maxLength={300}
              value={place}
              placeholder="Vacío: en el domicilio del proveedor"
              onChange={(event) => setPlace(event.target.value)}
            />
            <span className="text-base-content/60 text-xs">Aparece en Logística › Recolecciones con lo que falta por recibir.</span>
          </label>
        ) : (
          order.pickup && <p className="text-base-content/60 text-xs">Si ya estaba en Logística, su recolección se cancela.</p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-sm" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary btn-sm">
            Guardar
          </button>
        </div>
      </form>
    </FormDialog>
  );
}
