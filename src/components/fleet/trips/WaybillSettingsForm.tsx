"use client";

import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { saveFleetSettings } from "@/app/actions/fleet-actions";
import IconLabel from "@/components/ui/IconLabel";
import { modalSuccess, withLoading } from "@/components/ui/modal/modal";
import { GROUPING_LABELS, type IFleetZone, type IWaybillSettings, type WaybillGrouping } from "@/lib/fleet/trips";

const list = (value: string) =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

/** Configuración de Carta Porte (submódulo premium de Flota): agrupación, cuándo se exige, bloqueos, folios y zonas. */
export default function WaybillSettingsForm({ settings, canEdit }: { settings: IWaybillSettings; canEdit: boolean }) {
  const router = useRouter();
  const [form, setForm] = useState(settings);
  const [zones, setZones] = useState(() => settings.zones.map((zone) => ({ ...zone, statesText: zone.states.join(", "), zipText: zone.zipPrefixes.join(", ") })));
  const [error, setError] = useState("");
  const set = <K extends keyof IWaybillSettings>(key: K, value: IWaybillSettings[K]) => setForm((current) => ({ ...current, [key]: value }));

  const save = async () => {
    setError("");
    if (!/^[A-Z0-9]{1,10}$/.test(form.series)) return setError("La serie lleva de 1 a 10 letras o números.");
    if (!/^[A-Z0-9]{1,6}$/.test(form.tripPrefix)) return setError("El prefijo de los viajes lleva de 1 a 6 letras o números.");
    if (zones.some((zone) => !zone.name.trim())) return setError("Escribe el nombre de cada zona.");
    const cleanZones: IFleetZone[] = zones.map((zone) => ({ id: zone.id, name: zone.name.trim(), states: list(zone.statesText), zipPrefixes: list(zone.zipText) }));
    if (cleanZones.some((zone) => zone.zipPrefixes.some((prefix) => !/^\d{1,5}$/.test(prefix)))) return setError("Los códigos postales de las zonas llevan de 1 a 5 dígitos.");
    const res = await withLoading(saveFleetSettings({ waybill: { ...form, zones: cleanZones } }), "Guardando...");
    if (!res.success) return setError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };

  const toggle = (key: "allowGroupingChange" | "requireForDeliveries" | "requireForTransfers" | "requireActualTimes" | "pdfToDriver" | "xmlToClient", label: string, hint?: string) => (
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" className="toggle toggle-sm mt-0.5" disabled={!canEdit} checked={form[key]} onChange={(event) => set(key, event.target.checked)} />
      <span>
        {label}
        {hint && <span className="text-base-content/60 block text-xs">{hint}</span>}
      </span>
    </label>
  );

  return (
    <div className="mt-8 flex max-w-3xl flex-col gap-6 border-t pt-6">
      <h2 className="text-lg font-semibold">Carta Porte</h2>

      <section className="flex flex-col gap-2">
        <h3 className="font-semibold">Agrupación</h3>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Cómo se reparten las Cartas Porte de un viaje</IconLabel></span>
          <select className="select select-sm w-96" disabled={!canEdit} value={form.grouping} onChange={(event) => set("grouping", event.target.value as WaybillGrouping)}>
            {(Object.keys(GROUPING_LABELS) as WaybillGrouping[]).map((value) => (
              <option key={value} value={value}>
                {GROUPING_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
        {toggle("allowGroupingChange", "Se puede cambiar en cada viaje y mover cargas a otra Carta Porte")}
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="font-semibold">Cuándo se exige</h3>
        {toggle("requireForDeliveries", "En entregas a clientes con unidad propia")}
        {toggle("requireForTransfers", "En traspasos entre sucursales")}
        <span className="text-base-content/60 text-xs">Mostrador y «el cliente recoge» nunca van en un viaje. Las demás excepciones decídelas con tu contador.</span>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Embarcar sin Carta Porte timbrada</IconLabel></span>
          <select className="select select-sm w-80" disabled={!canEdit} value={form.missingPolicy} onChange={(event) => set("missingPolicy", event.target.value as "block" | "warn")}>
            <option value="block">Bloquear la salida</option>
            <option value="warn">Solo avisar (queda en la bitácora)</option>
          </select>
        </label>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="font-semibold">Operación del viaje</h3>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Peso a bordo arriba de la capacidad del vehículo en algún tramo</IconLabel></span>
          <select className="select select-sm w-80" disabled={!canEdit} value={form.capacityPolicy} onChange={(event) => set("capacityPolicy", event.target.value as "block" | "warn")}>
            <option value="block">No dejar confirmar</option>
            <option value="warn">Solo avisar</option>
          </select>
        </label>
        {toggle("requireActualTimes", "Pedir la hora real de llegada y salida de cada parada para finalizar")}
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="font-semibold">Folios y envío</h3>
        <div className="flex flex-wrap gap-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium"><IconLabel>Serie de las Cartas Porte</IconLabel></span>
            <input
              className="input input-sm w-32 font-mono uppercase"
              maxLength={10}
              disabled={!canEdit}
              value={form.series}
              onChange={(event) => set("series", event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium"><IconLabel>Prefijo de los viajes</IconLabel></span>
            <input
              className="input input-sm w-28 font-mono uppercase"
              maxLength={6}
              disabled={!canEdit}
              value={form.tripPrefix}
              onChange={(event) => set("tripPrefix", event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
            />
          </label>
        </div>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Mandarle a un cliente una Carta Porte que incluye a otros destinatarios</IconLabel></span>
          <select
            className="select select-sm w-80"
            disabled={!canEdit}
            value={form.groupedCopyToClient}
            onChange={(event) => set("groupedCopyToClient", event.target.value as "deny" | "warn")}
          >
            <option value="deny">No permitir</option>
            <option value="warn">Permitir con aviso</option>
          </select>
        </label>
        {toggle("pdfToDriver", "Al timbrar, mandar el PDF al chofer")}
        {toggle("xmlToClient", "Incluir el XML en el correo al cliente")}
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="font-semibold">Zonas</h3>
        <p className="text-base-content/60 text-xs">
          Para agrupar por zona. Una entrega cae en la zona cuyo inicio de código postal coincide (el más largo gana) o, si no, en la de su estado.
        </p>
        {zones.map((zone, index) => (
          <div key={zone.id || index} className="grid items-end gap-2 md:grid-cols-[1fr_1.5fr_1.5fr_auto]">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium"><IconLabel>Nombre</IconLabel></span>
              <input
                className="input input-sm"
                maxLength={60}
                disabled={!canEdit}
                value={zone.name}
                onChange={(event) => setZones((current) => current.map((item, i) => (i === index ? { ...item, name: event.target.value } : item)))}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium"><IconLabel>Estados (separados por coma)</IconLabel></span>
              <input
                className="input input-sm"
                disabled={!canEdit}
                value={zone.statesText}
                onChange={(event) => setZones((current) => current.map((item, i) => (i === index ? { ...item, statesText: event.target.value } : item)))}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium"><IconLabel>Inicios de código postal</IconLabel></span>
              <input
                className="input input-sm"
                placeholder="44, 451"
                disabled={!canEdit}
                value={zone.zipText}
                onChange={(event) => setZones((current) => current.map((item, i) => (i === index ? { ...item, zipText: event.target.value } : item)))}
              />
            </label>
            {canEdit && (
              <button type="button" className="btn btn-ghost btn-sm" aria-label="Quitar zona" onClick={() => setZones((current) => current.filter((_, i) => i !== index))}>
                <Trash2 className="size-4" />
              </button>
            )}
          </div>
        ))}
        {canEdit && (
          <button
            type="button"
            className="btn btn-ghost btn-sm self-start"
            onClick={() => setZones((current) => [...current, { id: "", name: "", states: [], zipPrefixes: [], statesText: "", zipText: "" }])}
          >
            <Plus className="size-4" /> Agregar zona
          </button>
        )}
      </section>

      {canEdit && (
        <div className="flex items-center justify-end gap-3">
          {error && <span className="text-error text-sm">{error}</span>}
          <button type="button" className="btn btn-primary btn-sm" onClick={save}>
            Guardar Carta Porte
          </button>
        </div>
      )}
    </div>
  );
}
