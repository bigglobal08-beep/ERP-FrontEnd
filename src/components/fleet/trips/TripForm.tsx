"use client";

import { ArrowDown, ArrowUp, MapPin, PackageCheck, Truck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { fetchAvailableCargo, saveTrip } from "@/app/actions/fleet-actions";
import IconLabel from "@/components/ui/IconLabel";
import { modalConfirm, modalError, withLoading } from "@/components/ui/modal/modal";
import useUnsavedChangesGuard from "@/hooks/useUnsavedChangesGuard";
import type { IFleetOption } from "@/lib/fleet/interface";
import {
  formatAddress,
  formatKg,
  GROUPING_LABELS,
  SOURCE_LABELS,
  tripHref,
  type IAvailableCargo,
  type IFleetZone,
  type ITripDetail,
  type IWaybillSettings,
  type WaybillGrouping,
} from "@/lib/fleet/trips";

const keyOf = (item: { source: string; sourceId: string }) => `${item.source}:${item.sourceId}`;

interface IStopDraft {
  id: string;
  kind: "pickup" | "delivery";
  name: string;
  plannedAt: string;
  distanceKm: string;
}

/** Fecha ISO → valor de <input type="datetime-local"> en la hora local. */
const toLocalInput = (value: string | null) => {
  if (!value) return "";
  const date = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/** La carga del viaje que se edita, con la misma forma que la disponible (para mostrarlas juntas). */
function cargoOfTrip(trip: ITripDetail): IAvailableCargo[] {
  const stops = new Map(trip.stops.map((stop) => [stop.id, stop]));
  return trip.cargo.map((item) => {
    const pickup = stops.get(item.pickupStopId);
    const delivery = stops.get(item.deliveryStopId);
    return {
      source: item.source,
      sourceId: item.sourceId,
      folio: item.folio,
      status: "",
      recipient: item.recipient,
      pickup: { id: item.pickupStopId, name: pickup?.name ?? "", warehouseId: pickup?.warehouseId ?? "" },
      delivery: { id: item.deliveryStopId, name: delivery?.name ?? item.recipient, address: delivery?.address ?? null, zoneId: delivery?.zoneId ?? null },
      lines: item.lines,
      totalWeightKg: item.totalWeightKg,
    };
  });
}

/** Alta y edición de un viaje en borrador: carga, recursos de Flota, paradas y agrupación de Cartas Porte. */
export default function TripForm({
  trip,
  available,
  settings,
  zones,
  vehicles,
  drivers,
  trailers,
  branches,
  defaultBranchId,
  preselect,
}: {
  trip?: ITripDetail;
  available: IAvailableCargo[];
  settings: IWaybillSettings;
  zones: IFleetZone[];
  vehicles: IFleetOption[];
  drivers: IFleetOption[];
  trailers: IFleetOption[];
  branches: { value: string; label: string }[];
  defaultBranchId: string;
  /** Carga ya elegida al abrir (source:id), desde Envíos o Traspasos. */
  preselect?: string;
}) {
  const router = useRouter();
  const today = new Date().toISOString().slice(0, 10);
  const [branchId, setBranchId] = useState(trip?.branchId ?? defaultBranchId);
  const [plannedDate, setPlannedDate] = useState(trip?.plannedDate ?? today);
  const [grouping, setGrouping] = useState<WaybillGrouping>(trip?.grouping ?? settings.grouping);
  const [vehicleId, setVehicleId] = useState(trip?.vehicleId ?? "");
  const [driverId, setDriverId] = useState(trip?.driverId ?? "");
  const [trailerIds, setTrailerIds] = useState<string[]>(trip?.trailerIds ?? []);
  const [notes, setNotes] = useState(trip?.notes ?? "");
  // null = la carga con que llegó la página: así, al volver a entrar no se ofrece la que ya se usó en otro viaje
  const [branchPool, setBranchPool] = useState<IAvailableCargo[] | null>(null);
  const own = trip ? cargoOfTrip(trip) : [];
  const ownKeys = new Set(own.map(keyOf));
  const pool = branchPool ?? [...own, ...available.filter((item) => !ownKeys.has(keyOf(item)))];
  // Cargas elegidas y su Carta Porte ('' = la que toca según la agrupación)
  const [selected, setSelected] = useState<Map<string, string>>(
    () =>
      new Map([
        ...(trip?.cargo ?? []).map((item) => [keyOf(item), item.group.startsWith("custom:") ? item.group : ""] as [string, string]),
        ...(preselect && available.some((item) => keyOf(item) === preselect) ? [[preselect, ""] as [string, string]] : []),
      ]),
  );
  const [stopEdits, setStopEdits] = useState<Map<string, { plannedAt: string; distanceKm: string }>>(
    () =>
      new Map(
        (trip?.stops ?? []).map((stop) => [stop.id, { plannedAt: toLocalInput(stop.plannedAt), distanceKm: stop.distanceKm === null ? "" : String(stop.distanceKm) }]),
      ),
  );
  const [order, setOrder] = useState<string[]>(() => (trip?.stops ?? []).map((stop) => stop.id));
  const [error, setError] = useState("");
  const zoneName = new Map(zones.map((zone) => [zone.id, zone.name]));

  const chosen = pool.filter((item) => selected.has(keyOf(item)));
  // Paradas que salen de la carga elegida, en el orden capturado (las nuevas: recolecciones primero)
  const stops: IStopDraft[] = (() => {
    const found = new Map<string, Omit<IStopDraft, "plannedAt" | "distanceKm">>();
    for (const item of chosen) {
      found.set(item.pickup.id, { id: item.pickup.id, kind: "pickup", name: item.pickup.name });
      found.set(item.delivery.id, { id: item.delivery.id, kind: "delivery", name: item.delivery.name });
    }
    const known = order.filter((id) => found.has(id));
    const fresh = [...found.values()].filter((stop) => !known.includes(stop.id)).sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "pickup" ? -1 : 1));
    return [...known.map((id) => found.get(id)!), ...fresh].map((stop) => ({
      ...stop,
      plannedAt: stopEdits.get(stop.id)?.plannedAt ?? "",
      distanceKm: stopEdits.get(stop.id)?.distanceKm ?? "",
    }));
  })();

  // Cambios sin guardar: lo que se mandaría al guardar, comparado con lo que había al abrir. En un viaje nuevo basta
  // con haber elegido carga (aunque venga preseleccionada desde Envíos o Traspasos)
  const draftKey = JSON.stringify([
    branchId,
    plannedDate,
    grouping,
    vehicleId,
    driverId,
    trailerIds,
    notes.trim(),
    chosen.map((item) => [keyOf(item), selected.get(keyOf(item)) ?? ""]),
    stops.map((stop) => [stop.id, stop.plannedAt, stop.distanceKm]),
  ]);
  const [initialKey] = useState(draftKey);
  const [saved, setSaved] = useState(false);
  const dirty = !saved && (draftKey !== initialKey || (!trip && chosen.length > 0));
  const confirmLeave = () =>
    modalConfirm("Tienes cambios sin guardar en el viaje. Si sales se pierden.", { title: "Cambios sin guardar", confirmText: "Salir sin guardar", danger: true });
  useUnsavedChangesGuard(dirty, async (proceed) => {
    if (await confirmLeave()) proceed();
  });
  const cancel = async () => {
    if (dirty && !(await confirmLeave())) return;
    router.back();
  };

  const totalWeight = chosen.reduce<number | null>((sum, item) => (sum === null || item.totalWeightKg === null ? null : sum + item.totalWeightKg), 0);

  const changeBranch = async (value: string) => {
    setBranchId(value);
    // La carga disponible depende de la sucursal: se conserva lo ya elegido
    const res = await withLoading(fetchAvailableCargo(value || undefined), "Buscando carga...");
    if (!res.success) return modalError(res.message);
    const kept = pool.filter((item) => selected.has(keyOf(item)));
    const keys = new Set(kept.map(keyOf));
    setBranchPool([...kept, ...(res.data ?? []).filter((item) => !keys.has(keyOf(item)))]);
  };
  const toggle = (item: IAvailableCargo) =>
    setSelected((current) => {
      const next = new Map(current);
      if (next.has(keyOf(item))) next.delete(keyOf(item));
      else next.set(keyOf(item), "");
      return next;
    });
  const move = (index: number, delta: number) => {
    const ids = stops.map((stop) => stop.id);
    const target = index + delta;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    setOrder(ids);
  };
  const editStop = (id: string, field: "plannedAt" | "distanceKm", value: string) =>
    setStopEdits((current) => {
      const next = new Map(current);
      next.set(id, { plannedAt: "", distanceKm: "", ...current.get(id), [field]: value });
      return next;
    });

  const save = async () => {
    setError("");
    if (!branchId) return setError("Elige la sucursal.");
    if (!chosen.length) return setError("Elige al menos un envío o traspaso.");
    const body = {
      branchId,
      plannedDate,
      grouping,
      vehicleId: vehicleId || null,
      driverId: driverId || null,
      trailerIds,
      notes: notes.trim() || null,
      cargo: chosen.map((item) => ({ source: item.source, sourceId: item.sourceId, group: selected.get(keyOf(item)) || null })),
      stops: stops.map((stop) => ({
        id: stop.id,
        plannedAt: stop.plannedAt ? new Date(stop.plannedAt).toISOString() : null,
        distanceKm: stop.distanceKm === "" ? null : Number(stop.distanceKm),
      })),
    };
    const res = await withLoading(saveTrip(trip?.id ?? null, body), "Guardando...");
    if (!res.success || !res.data) return setError(res.message);
    setSaved(true);
    router.push(tripHref(res.data.id));
  };

  return (
    <div className="flex max-w-6xl flex-col gap-6">
      <section className="grid gap-3 md:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Sucursal que organiza</IconLabel></span>
          <select className="select select-sm" value={branchId} onChange={(event) => changeBranch(event.target.value)}>
            {branches.map((branch) => (
              <option key={branch.value} value={branch.value}>
                {branch.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Fecha de salida</IconLabel></span>
          <input type="date" className="input input-sm" value={plannedDate} onChange={(event) => setPlannedDate(event.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Cartas Porte</IconLabel></span>
          <select
            className="select select-sm"
            value={grouping}
            disabled={!settings.allowGroupingChange}
            onChange={(event) => setGrouping(event.target.value as WaybillGrouping)}
          >
            {(Object.keys(GROUPING_LABELS) as WaybillGrouping[]).map((value) => (
              <option key={value} value={value}>
                {GROUPING_LABELS[value]}
              </option>
            ))}
          </select>
          {grouping === "zone" && !zones.length && <span className="text-warning text-xs">No hay zonas en la configuración: todo irá en «sin zona».</span>}
        </label>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <Truck className="size-4" aria-hidden="true" /> Vehículo, chofer y remolques
        </h2>
        <div className="grid gap-3 md:grid-cols-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium"><IconLabel>Vehículo</IconLabel></span>
            <select className="select select-sm" value={vehicleId} onChange={(event) => setVehicleId(event.target.value)}>
              <option value="">Sin elegir</option>
              {vehicles.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.code} · {option.label}
                  {option.status !== "active" ? " (no activo)" : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium"><IconLabel>Chofer</IconLabel></span>
            <select className="select select-sm" value={driverId} onChange={(event) => setDriverId(event.target.value)}>
              <option value="">Sin elegir</option>
              {drivers.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.code} · {option.label}
                  {option.status !== "active" ? " (no activo)" : ""}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="flex flex-col gap-1 text-sm">
            <legend className="mb-1 font-medium">Remolques (hasta 2)</legend>
            {!trailers.length && <span className="text-base-content/60 text-xs">Sin remolques registrados.</span>}
            {trailers.map((option) => (
              <label key={option.id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className="checkbox checkbox-xs"
                  checked={trailerIds.includes(option.id)}
                  disabled={!trailerIds.includes(option.id) && trailerIds.length >= 2}
                  onChange={(event) =>
                    setTrailerIds((current) => (event.target.checked ? [...current, option.id] : current.filter((id) => id !== option.id)))
                  }
                />
                {option.code} · {option.label}
              </label>
            ))}
          </fieldset>
        </div>
        <p className="text-base-content/60 text-xs">Lo que les falta para la Carta Porte (permisos, pólizas, licencia, capacidad) se revisa al confirmar.</p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <PackageCheck className="size-4" aria-hidden="true" /> Carga
          <span className="text-base-content/60 text-sm font-normal">
            {chosen.length} elegidas · {formatKg(totalWeight)}
          </span>
        </h2>
        <p className="text-base-content/60 text-xs">
          Envíos de entrega propia que aún no se embarcan y traspasos confirmados entre sucursales, de tus almacenes y que no están en otro viaje.
        </p>
        {!pool.length ? (
          <div className="text-base-content/60 rounded border border-dashed p-4 text-sm">No hay carga disponible en esta sucursal.</div>
        ) : (
          <div className="overflow-x-auto rounded border">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th className="w-8" />
                  <th>Folio</th>
                  <th>Recoge en</th>
                  <th>Entrega a</th>
                  <th className="text-right">Peso</th>
                  {settings.allowGroupingChange && <th>Carta Porte</th>}
                </tr>
              </thead>
              <tbody>
                {pool.map((item) => {
                  const key = keyOf(item);
                  const checked = selected.has(key);
                  return (
                    <tr key={key} className={checked ? "bg-base-200" : ""}>
                      <td>
                        <input type="checkbox" className="checkbox checkbox-sm" aria-label={`Elegir ${item.folio}`} checked={checked} onChange={() => toggle(item)} />
                      </td>
                      <td className="whitespace-nowrap">
                        <span className="badge badge-ghost badge-xs mr-1">{SOURCE_LABELS[item.source]}</span>
                        <span className="font-mono text-xs">{item.folio}</span>
                      </td>
                      <td className="text-sm">{item.pickup.name}</td>
                      <td className="text-sm">
                        <div className="font-medium">{item.recipient}</div>
                        <div className="text-base-content/60 text-xs">
                          {formatAddress(item.delivery.address)}
                          {item.delivery.zoneId && ` · Zona ${zoneName.get(item.delivery.zoneId) ?? ""}`}
                        </div>
                      </td>
                      <td className={`text-right whitespace-nowrap ${item.totalWeightKg === null ? "text-warning" : ""}`}>{formatKg(item.totalWeightKg)}</td>
                      {settings.allowGroupingChange && (
                        <td>
                          <select
                            className="select select-xs w-44"
                            disabled={!checked}
                            value={selected.get(key) ?? ""}
                            onChange={(event) =>
                              setSelected((current) => {
                                const next = new Map(current);
                                next.set(key, event.target.value);
                                return next;
                              })
                            }
                          >
                            <option value="">Según la agrupación</option>
                            {Array.from({ length: Math.max(chosen.length, 1) }, (_, i) => (
                              <option key={i} value={`custom:${i + 1}`}>
                                Carta Porte {i + 1}
                              </option>
                            ))}
                          </select>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <MapPin className="size-4" aria-hidden="true" /> Paradas
        </h2>
        {!stops.length ? (
          <p className="text-base-content/60 text-sm">Las paradas salen de la carga elegida: dónde se recoge y a quién se entrega.</p>
        ) : (
          <div className="overflow-x-auto rounded border">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th className="w-20">Orden</th>
                  <th>Parada</th>
                  <th>Llegada planeada</th>
                  <th>Distancia desde la anterior (km)</th>
                </tr>
              </thead>
              <tbody>
                {stops.map((stop, index) => (
                  <tr key={stop.id}>
                    <td className="whitespace-nowrap">
                      <span className="mr-1 font-mono">{index + 1}</span>
                      <button type="button" className="btn btn-ghost btn-xs" aria-label="Subir" disabled={index === 0} onClick={() => move(index, -1)}>
                        <ArrowUp className="size-3" />
                      </button>
                      <button type="button" className="btn btn-ghost btn-xs" aria-label="Bajar" disabled={index === stops.length - 1} onClick={() => move(index, 1)}>
                        <ArrowDown className="size-3" />
                      </button>
                    </td>
                    <td>
                      <span className={`badge badge-soft badge-xs mr-1 ${stop.kind === "pickup" ? "badge-info" : "badge-success"}`}>
                        {stop.kind === "pickup" ? "Recolección" : "Entrega"}
                      </span>
                      {stop.name}
                    </td>
                    <td>
                      <input
                        type="datetime-local"
                        className="input input-xs"
                        value={stop.plannedAt}
                        onChange={(event) => editStop(stop.id, "plannedAt", event.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        step="0.1"
                        className="input input-xs w-28 text-right"
                        value={stop.distanceKm}
                        onChange={(event) => editStop(stop.id, "distanceKm", event.target.value)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium"><IconLabel>Notas</IconLabel></span>
        <textarea className="textarea textarea-sm" maxLength={1000} rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
      </label>

      <div className="flex items-center justify-end gap-3">
        {error && <span className="text-error text-sm">{error}</span>}
        <button type="button" className="btn btn-sm" onClick={cancel}>
          Cancelar
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={save}>
          Guardar borrador
        </button>
      </div>
    </div>
  );
}
