"use client";

import { useState, type FormEvent } from "react";
import FormDialog from "@/components/ui/modal/FormDialog";
import type { ActionResponse } from "@/lib/definitions";
import type { IMileage, MileageInput } from "@/lib/logistics/interface";

/** Odómetro de un vehículo en el día: al salir y al terminar. Lo usan el chofer y la bitácora. */
export default function MileageDialog({
  title,
  mileage,
  lastKm,
  onSave,
  onClose,
}: {
  title: string;
  mileage: IMileage;
  /** Último que se capturó de ese vehículo, para comparar. */
  lastKm?: number | null;
  onSave: (body: MileageInput) => Promise<ActionResponse<unknown>>;
  onClose: () => void;
}) {
  const [start, setStart] = useState(mileage.startKm?.toString() ?? "");
  const [end, setEnd] = useState(mileage.endKm?.toString() ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const km = start !== "" && end !== "" ? Number(end) - Number(start) : null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    if (start === "") return setError("Captura el kilometraje de salida.");
    if (km !== null && km < 0) return setError("El kilometraje final no puede ser menor al de salida.");
    setSaving(true);
    setError("");
    try {
      const res = await onSave({
        vehicleId: mileage.vehicle?.id ?? null,
        vehicle: mileage.vehicle?.id ? null : (mileage.vehicle?.label ?? null),
        startKm: Number(start),
        endKm: end === "" ? null : Number(end),
      });
      if (!res.success) setError(res.fieldErrors?.[0]?.message ?? res.message);
    } catch {
      setError("No hay conexión. Revisa la señal e intenta de nuevo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormDialog title={title} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-3 text-sm">
        <p className="font-semibold">{mileage.vehicle?.label ?? "Sin vehículo asignado"}</p>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-medium">Al salir *</span>
            <input type="number" inputMode="numeric" min={0} step="any" className="input w-full" value={start} onChange={(event) => setStart(event.target.value)} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-medium">Al terminar</span>
            <input type="number" inputMode="numeric" min={0} step="any" className="input w-full" value={end} onChange={(event) => setEnd(event.target.value)} />
          </label>
        </div>
        <p className="text-base-content/70">
          {km !== null && km >= 0 ? `Recorrido: ${km.toLocaleString("es-MX")} km` : "Lo que marca el odómetro del tablero."}
          {lastKm != null && ` El último capturado fue ${lastKm.toLocaleString("es-MX")}.`}
        </p>
        {error && (
          <p role="alert" className="text-error">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-sm" onClick={onClose}>
            Regresar
          </button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
            Guardar
          </button>
        </div>
      </form>
    </FormDialog>
  );
}
