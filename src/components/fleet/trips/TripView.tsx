"use client";

import { AlertTriangle, CircleX, Flag, MapPin, Pencil, PackageCheck, Play, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { changeTripStatus, saveTripStopTimes } from "@/app/actions/fleet-actions";
import IconLabel from "@/components/ui/IconLabel";
import DocumentStatusBar from "@/components/ui/DocumentStatusBar";
import WaybillGroupHeader from "./WaybillGroupHeader";
import { modalConfirm, modalError, modalPrompt, withLoading } from "@/components/ui/modal/modal";
import {
  editTripHref,
  formatAddress,
  formatDateTime,
  formatDay,
  formatKg,
  GROUPING_LABELS,
  SOURCE_LABELS,
  TRIP_STATUS_LABELS,
  TRIP_STEPS,
  type ITripDetail,
  type ITripStop,
  type TripAction,
} from "@/lib/fleet/trips";

const toLocalInput = (value: string | null) => {
  if (!value) return "";
  const date = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/** Horas reales de una parada mientras el viaje va en ruta. */
function StopTimes({ tripId, stop, canEdit }: { tripId: string; stop: ITripStop; canEdit: boolean }) {
  const router = useRouter();
  const [arrivedAt, setArrivedAt] = useState(toLocalInput(stop.arrivedAt));
  const [departedAt, setDepartedAt] = useState(toLocalInput(stop.departedAt));
  if (!canEdit) {
    return (
      <span className="text-xs">
        {formatDateTime(stop.arrivedAt)} → {formatDateTime(stop.departedAt)}
      </span>
    );
  }
  const changed = arrivedAt !== toLocalInput(stop.arrivedAt) || departedAt !== toLocalInput(stop.departedAt);
  const save = async () => {
    const res = await withLoading(
      saveTripStopTimes(tripId, stop.id, {
        arrivedAt: arrivedAt ? new Date(arrivedAt).toISOString() : null,
        departedAt: departedAt ? new Date(departedAt).toISOString() : null,
      }),
      "Guardando...",
    );
    if (!res.success) return modalError(res.message);
    toast.success(res.message);
    router.refresh();
  };
  return (
    <div className="flex flex-wrap items-center gap-1">
      <input type="datetime-local" className="input input-xs" aria-label="Llegada" value={arrivedAt} onChange={(event) => setArrivedAt(event.target.value)} />
      <input type="datetime-local" className="input input-xs" aria-label="Salida" value={departedAt} onChange={(event) => setDepartedAt(event.target.value)} />
      {changed && (
        <button type="button" className="btn btn-primary btn-xs" onClick={save}>
          Guardar
        </button>
      )}
    </div>
  );
}

/** Ficha del viaje: estado y acciones, avisos, recursos, paradas con peso a bordo y carga por Carta Porte. */
export default function TripView({
  trip,
  can,
  waybillCan,
}: {
  trip: ITripDetail;
  can: { update: boolean; confirm: boolean; operate: boolean; cancel: boolean };
  waybillCan: { read: boolean; stamp: boolean; cancel: boolean; email: boolean };
}) {
  const router = useRouter();
  const errors = trip.issues.filter((issue) => issue.level === "error");
  const warnings = trip.issues.filter((issue) => issue.level === "warning");
  const stopName = new Map(trip.stops.map((stop) => [stop.id, stop.name]));

  const act = async (action: TripAction) => {
    let reason: string | null = null;
    if (action === "cancel") {
      reason = await modalPrompt(`¿Por qué se cancela el viaje ${trip.folio}? Su carga queda libre para otro viaje.`, {
        title: "Cancelar viaje",
        label: "Motivo",
        minLength: 3,
        maxLength: 500,
      });
      if (reason === null) return;
    } else {
      const messages: Record<Exclude<TripAction, "cancel">, string> = {
        confirm: `¿Confirmar el viaje ${trip.folio}? Se revisan la carga, el vehículo, el chofer y la capacidad, y se guarda una copia de sus datos.`,
        reopen: `¿Regresar el viaje ${trip.folio} a borrador para editarlo?`,
        start: `¿Marcar que el viaje ${trip.folio} salió?`,
        finish: `¿Finalizar el viaje ${trip.folio}?`,
      };
      if (!(await modalConfirm(messages[action]))) return;
    }
    const res = await withLoading(changeTripStatus(trip.id, action, reason), "Guardando...");
    if (!res.success) return modalError(res.message);
    toast.success(res.message);
    router.refresh();
  };

  const buttons: { key: TripAction | "edit"; label: string; icon: typeof Play; show: boolean; primary?: boolean; danger?: boolean }[] = [
    { key: "edit", label: "Editar", icon: Pencil, show: trip.status === "draft" && can.update },
    { key: "confirm", label: "Confirmar", icon: ShieldCheck, show: trip.status === "draft" && can.confirm, primary: true },
    { key: "reopen", label: "Regresar a borrador", icon: RotateCcw, show: trip.status === "confirmed" && can.confirm },
    { key: "start", label: "Salió a ruta", icon: Play, show: trip.status === "confirmed" && can.operate, primary: true },
    { key: "finish", label: "Finalizar", icon: Flag, show: trip.status === "in_route" && can.operate, primary: true },
    { key: "cancel", label: "Cancelar", icon: CircleX, show: (trip.status === "draft" || trip.status === "confirmed") && can.cancel, danger: true },
  ];

  return (
    <div className="flex max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DocumentStatusBar steps={TRIP_STEPS} current={trip.status} offLabel={TRIP_STATUS_LABELS[trip.status]} />
        <div className="flex flex-wrap gap-2">
          {buttons
            .filter((button) => button.show)
            .map(({ key, label, icon: Icon, primary, danger }) =>
              key === "edit" ? (
                <Link key={key} href={editTripHref(trip.id)} className="btn btn-sm">
                  <Icon className="size-4" aria-hidden="true" /> {label}
                </Link>
              ) : (
                <button
                  key={key}
                  type="button"
                  className={`btn btn-sm ${primary ? "btn-primary" : ""} ${danger ? "btn-error btn-outline" : ""}`}
                  onClick={() => act(key)}
                >
                  <Icon className="size-4" aria-hidden="true" /> {label}
                </button>
              ),
            )}
        </div>
      </div>

      {trip.status === "cancelled" && trip.cancelReason && (
        <div role="alert" className="alert alert-soft text-sm">
          Cancelado: {trip.cancelReason}
        </div>
      )}
      {!!errors.length && (
        <div role="alert" className="alert alert-error alert-soft flex-col items-start gap-1 text-sm">
          <span className="font-semibold">Falta resolver antes de confirmar</span>
          <ul className="list-disc pl-5">
            {errors.map((issue, index) => (
              <li key={index}>{issue.message}</li>
            ))}
          </ul>
        </div>
      )}
      {!!warnings.length && (
        <div role="alert" className="alert alert-warning alert-soft flex-col items-start gap-1 text-sm">
          <span className="flex items-center gap-1 font-semibold">
            <AlertTriangle className="size-4" aria-hidden="true" /> Revisa
          </span>
          <ul className="list-disc pl-5">
            {warnings.map((issue, index) => (
              <li key={index}>{issue.message}</li>
            ))}
          </ul>
        </div>
      )}

      <section className="grid gap-4 md:grid-cols-4">
        <div className="text-sm">
          <div className="text-base-content/60 text-xs"><IconLabel>Sucursal</IconLabel></div>
          {trip.branchName ?? "-"}
        </div>
        <div className="text-sm">
          <div className="text-base-content/60 text-xs"><IconLabel>Salida planeada</IconLabel></div>
          {formatDay(trip.plannedDate)}
        </div>
        <div className="text-sm">
          <div className="text-base-content/60 text-xs"><IconLabel>Cartas Porte</IconLabel></div>
          {GROUPING_LABELS[trip.grouping]} ({trip.groups.length})
        </div>
        <div className="text-sm">
          <div className="text-base-content/60 text-xs"><IconLabel>Peso total</IconLabel></div>
          {formatKg(trip.totalWeightKg)}
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <Truck className="size-4" aria-hidden="true" /> Vehículo, chofer y remolques
          {trip.resources && <span className="badge badge-ghost badge-xs">copia al confirmar</span>}
        </h2>
        <div className="grid gap-3 text-sm md:grid-cols-3">
          <div>
            <div className="text-base-content/60 text-xs"><IconLabel>Vehículo</IconLabel></div>
            {trip.resources
              ? `${trip.resources.vehicle.code} · ${trip.resources.vehicle.plate} · ${trip.resources.vehicle.vehicleConfig ?? "sin configuración"}`
              : (trip.vehicleLabel ?? "Sin elegir")}
          </div>
          <div>
            <div className="text-base-content/60 text-xs"><IconLabel>Chofer</IconLabel></div>
            {trip.resources ? `${trip.resources.driver.name} · Lic. ${trip.resources.driver.licenseNumber ?? "-"}` : (trip.driverName ?? "Sin elegir")}
          </div>
          <div>
            <div className="text-base-content/60 text-xs"><IconLabel>Remolques</IconLabel></div>
            {trip.resources
              ? trip.resources.trailers.map((trailer) => `${trailer.code} · ${trailer.plate}`).join(", ") || "Sin remolque"
              : trip.trailerIds.length
                ? `${trip.trailerIds.length} elegido(s)`
                : "Sin remolque"}
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <MapPin className="size-4" aria-hidden="true" /> Paradas
        </h2>
        <div className="overflow-x-auto rounded border">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>#</th>
                <th>Parada</th>
                <th>Domicilio</th>
                <th>Planeada</th>
                <th className="text-right">Km</th>
                <th className="text-right">A bordo al salir</th>
                {(trip.status === "in_route" || trip.status === "finished") && <th>Llegada → salida reales</th>}
              </tr>
            </thead>
            <tbody>
              {trip.stops.map((stop) => (
                <tr key={stop.id}>
                  <td className="font-mono">{stop.sequence}</td>
                  <td>
                    <span className={`badge badge-soft badge-xs mr-1 ${stop.kind === "pickup" ? "badge-info" : "badge-success"}`}>
                      {stop.kind === "pickup" ? "Recolección" : "Entrega"}
                    </span>
                    {stop.name}
                    {stop.rfc && <span className="text-base-content/60 ml-1 font-mono text-xs">{stop.rfc}</span>}
                  </td>
                  <td className="text-xs">
                    {formatAddress(stop.address)}
                    {stop.zoneName && <span className="badge badge-ghost badge-xs ml-1">{stop.zoneName}</span>}
                  </td>
                  <td className="text-xs whitespace-nowrap">{formatDateTime(stop.plannedAt)}</td>
                  <td className="text-right">{stop.distanceKm ?? "-"}</td>
                  <td className={`text-right whitespace-nowrap ${stop.onBoardKg === null ? "text-warning" : ""}`}>{formatKg(stop.onBoardKg)}</td>
                  {(trip.status === "in_route" || trip.status === "finished") && (
                    <td>
                      <StopTimes tripId={trip.id} stop={stop} canEdit={trip.status === "in_route" && can.operate} />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 font-semibold">
          <PackageCheck className="size-4" aria-hidden="true" /> Carga por Carta Porte
        </h2>
        {trip.groups.map((group) => (
          <div key={group.id} className="rounded border">
            <WaybillGroupHeader tripId={trip.id} tripStatus={trip.status} group={group} can={waybillCan} />
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>Folio</th>
                  <th>Recoge en</th>
                  <th>Entrega a</th>
                  <th>Productos</th>
                  <th className="text-right">Peso</th>
                </tr>
              </thead>
              <tbody>
                {trip.cargo
                  .filter((item) => group.cargoIds.includes(item.id))
                  .map((item) => (
                    <tr key={item.id}>
                      <td className="whitespace-nowrap">
                        <span className="badge badge-ghost badge-xs mr-1">{SOURCE_LABELS[item.source]}</span>
                        <span className="font-mono text-xs">{item.folio}</span>
                      </td>
                      <td className="text-sm">{stopName.get(item.pickupStopId) ?? "-"}</td>
                      <td className="text-sm">{item.recipient}</td>
                      <td className="text-xs">
                        {item.lines.map((line, index) => (
                          <div key={index}>
                            {line.quantity} × {line.description}
                            {line.unitWeightKg === null && <span className="text-warning"> (sin peso)</span>}
                          </div>
                        ))}
                      </td>
                      <td className={`text-right whitespace-nowrap ${item.totalWeightKg === null ? "text-warning" : ""}`}>{formatKg(item.totalWeightKg)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ))}
      </section>

      {trip.notes && (
        <section className="text-sm">
          <div className="text-base-content/60 text-xs"><IconLabel>Notas</IconLabel></div>
          <p className="whitespace-pre-wrap">{trip.notes}</p>
        </section>
      )}

      <section className="text-xs">
        <div className="text-base-content/60 mb-1">Bitácora</div>
        <ul className="flex flex-col gap-1">
          {trip.statusHistory.map((item, index) => (
            <li key={index}>
              {formatDateTime(item.at)} · {TRIP_STATUS_LABELS[item.status]}
              {item.note && ` · ${item.note}`}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
