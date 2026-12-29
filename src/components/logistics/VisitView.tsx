"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { formatDateTime, formatDay, FLEET_TRIPS_PATH } from "@/lib/fleet/trips";
import { VISIT_STATUS_LABELS, VISIT_TYPE_LABELS, visitActions, visitTime, type ILogisticsOptions, type IVisitDetail, type VisitOperations } from "@/lib/logistics/interface";
import { visitSourceHref } from "@/lib/logistics/routes";
import Evidence from "./Evidence";
import VisitDialogs, { type VisitDialog } from "./VisitDialogs";

/** Ficha de la visita: datos, qué se lleva, lo que sigue e historial. */
export default function VisitView({ visit, can, options, branches }: { visit: IVisitDetail; can: VisitOperations; options: ILogisticsOptions; branches: { id: string; name: string }[] }) {
  const [dialog, setDialog] = useState<VisitDialog>(null);
  const actions = visitActions(visit, can);
  const { destination } = visit;
  const rows: [string, ReactNode][] = [
    ["Tipo", `${visit.channel === "pickup" ? "Recolección" : "Entrega"} · ${VISIT_TYPE_LABELS[visit.type]}`],
    [
      "Documento",
      visit.source && (
        <Link href={visitSourceHref(visit.source)} className="link font-mono">
          {[visit.source.folio, visit.source.reference].filter(Boolean).join(" · ")}
        </Link>
      ),
    ],
    [
      "Viaje",
      visit.trip && (
        <Link href={`${FLEET_TRIPS_PATH}?id=${encodeURIComponent(visit.trip.id)}`} className="link font-mono">
          {visit.trip.folio}
        </Link>
      ),
    ],
    [
      "Domicilio",
      destination.address && (
        <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(destination.address)}`} target="_blank" rel="noreferrer" className="link">
          {destination.address}
        </a>
      ),
    ],
    ["Contacto", destination.contact],
    [
      "Teléfono",
      destination.phone && (
        <a href={`tel:${destination.phone.replace(/[^\d+]/g, "")}`} className="link">
          {destination.phone}
        </a>
      ),
    ],
    ["Para el", visit.dueDate && formatDay(visit.dueDate)],
    ["Programada", visit.scheduledDate && [formatDay(visit.scheduledDate), visitTime(visit)].filter(Boolean).join(" · ")],
    ["Chofer", visit.driver?.name],
    ["Vehículo", visit.vehicle?.label],
    ["Salidas", visit.attempts || null],
    ["Recogida", visit.collectedAt && formatDateTime(visit.collectedAt)],
    [visit.channel === "pickup" ? "Entregó" : "Recibió", visit.receivedByName],
    ["Comentarios", visit.doneNotes],
    ["Notas", visit.notes],
    ["Sucursal", visit.branchName],
    ["Solicitó", visit.requestedBy ?? "Apareció sola con su documento"],
  ];
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {visit.blocker && <p className="text-base-content/70 text-sm">{visit.blocker}.</p>}
        <div className="ml-auto flex flex-wrap gap-2">
          {actions.cancel && (
            <button type="button" className="btn btn-ghost btn-sm text-error" onClick={() => setDialog({ action: "cancel", visit })}>
              Cancelar visita
            </button>
          )}
          {actions.edit && (
            <button type="button" className="btn btn-sm" onClick={() => setDialog({ action: "edit", visit })}>
              Editar
            </button>
          )}
          {actions.fail && (
            <button type="button" className="btn btn-ghost btn-sm text-error" onClick={() => setDialog({ action: "fail", visit })}>
              No realizada
            </button>
          )}
          {actions.schedule && (
            <button type="button" className={`btn btn-sm ${actions.start ? "" : "btn-primary"}`} onClick={() => setDialog({ action: "schedule", visit })}>
              {visit.status === "pending" ? "Programar" : "Reprogramar"}
            </button>
          )}
          {actions.start && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setDialog({ action: "start", visit })}>
              Salir a ruta
            </button>
          )}
          {actions.finish && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setDialog({ action: "finish", visit })}>
              {visit.source && visit.channel === "pickup" ? "Ya se recogió" : "Realizada"}
            </button>
          )}
        </div>
      </div>
      {visit.status === "not_done" && (
        <div role="alert" className="alert alert-warning alert-soft mb-3 text-sm">
          No realizada: {visit.notDoneReason}
        </div>
      )}
      {visit.status === "cancelled" && (
        <div role="alert" className="alert alert-error alert-soft mb-3 text-sm">
          Cancelada: {visit.cancelReason ?? "-"}
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <dl className="grid grid-cols-[7rem_1fr] content-start gap-x-3 gap-y-1 text-sm">
          {rows
            .filter(([, value]) => value)
            .map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-base-content/60">{label}</dt>
                <dd className="break-words">{value}</dd>
              </div>
            ))}
        </dl>
        <section>
          <h2 className="mb-2 font-semibold">{visit.channel === "pickup" ? "Qué se recoge" : "Qué se lleva"}</h2>
          {visit.description ? (
            <p className="text-sm whitespace-pre-wrap">{visit.description}</p>
          ) : (
            <ul className="divide-base-300 divide-y text-sm">
              {visit.items.map((item, index) => (
                <li key={index} className="flex justify-between gap-3 py-1">
                  <span>{item.description}</span>
                  <span className="tabular-nums">{item.quantity}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <Evidence visit={visit} />
      <h2 className="mt-6 mb-2 font-semibold">Historial</h2>
      <ul className="flex flex-col gap-1 text-sm">
        {[...visit.history].reverse().map((item, index) => (
          <li key={index}>
            <span className="text-base-content/60">{formatDateTime(item.at)}</span> · <strong>{VISIT_STATUS_LABELS[item.status]}</strong>
            {item.note && ` · ${item.note}`}
            {item.by && <span className="text-base-content/60"> · {item.by}</span>}
          </li>
        ))}
      </ul>
      <VisitDialogs dialog={dialog} options={options} branches={branches} branchId={visit.branchId} onClose={() => setDialog(null)} />
    </>
  );
}
