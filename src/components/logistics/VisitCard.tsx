import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, Clock, MapPin, Truck } from "lucide-react";
import Link from "next/link";
import { VISIT_PRIORITY_LABELS, VISIT_TYPE_LABELS, visitActions, visitTime, type IVisit, type VisitAction, type VisitOperations } from "@/lib/logistics/interface";
import { todayMx, visitHref, visitSourceHref } from "@/lib/logistics/routes";
import { formatDateTime, formatDay } from "@/lib/fleet/trips";
import ProductsButton from "./ProductsButton";

/** Tarjeta del tablero: a dónde, qué, cuándo, quién va y el siguiente paso. */
export default function VisitCard({ visit, can, onAction }: { visit: IVisit; can: VisitOperations; onAction: (action: VisitAction) => void }) {
  const actions = visitActions(visit, can);
  const time = visitTime(visit);
  const Channel = visit.channel === "pickup" ? ArrowDownToLine : ArrowUpFromLine;
  const late = visit.status !== "done" && !!visit.dueDate && visit.dueDate < todayMx();
  return (
    <article className="card card-border bg-base-100 text-sm">
      <div className="card-body gap-1.5 p-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <Channel className="text-base-content/60 size-3.5" aria-label={visit.channel === "pickup" ? "Recolección" : "Entrega"} />
          <Link href={visitHref(visit.id)} className="link link-hover font-mono">
            {visit.folio}
          </Link>
          <span className="text-base-content/70">
            {visit.source ? (
              <Link href={visitSourceHref(visit.source)} className="link link-hover font-mono">
                {visit.source.reference ?? visit.source.folio}
              </Link>
            ) : (
              VISIT_TYPE_LABELS[visit.type]
            )}
          </span>
          {visit.priority !== "normal" && <span className={`badge badge-soft badge-xs ${visit.priority === "urgent" ? "badge-error" : "badge-warning"}`}>{VISIT_PRIORITY_LABELS[visit.priority]}</span>}
          {visit.attempts > 1 && <span className="badge badge-soft badge-xs">{visit.attempts} salidas</span>}
        </div>
        <h3 className="leading-tight font-semibold break-words">{visit.destination.name}</h3>
        {visit.description && (
          <p className="text-base-content/80 line-clamp-2" title={visit.description}>
            {visit.description}
          </p>
        )}
        <ProductsButton visit={visit} />
        {visit.destination.address && (
          <p className="text-base-content/70 flex gap-1 text-xs">
            <MapPin className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
            <span className="line-clamp-2">{visit.destination.address}</span>
          </p>
        )}
        {visit.status === "scheduled" && (visit.overdue || time) && (
          <p className={`flex items-center gap-1 text-xs ${visit.overdue ? "text-error" : ""}`}>
            <Clock className="size-3 shrink-0" aria-hidden="true" />
            {[visit.overdue && `Era para el ${formatDay(visit.scheduledDate)}`, time].filter(Boolean).join(" · ")}
          </p>
        )}
        {(visit.status === "pending" || visit.status === "not_done") && visit.dueDate && (
          <p className={`flex items-center gap-1 text-xs ${late ? "text-error" : ""}`}>
            <Clock className="size-3 shrink-0" aria-hidden="true" /> Para el {formatDay(visit.dueDate)}
          </p>
        )}
        {(visit.driver || visit.vehicle) && (
          <p className="flex items-center gap-1 text-xs">
            <Truck className="size-3 shrink-0" aria-hidden="true" />
            {[visit.driver?.name, visit.vehicle?.label].filter(Boolean).join(" · ")}
          </p>
        )}
        {visit.notes && visit.status !== "done" && (
          <p className="line-clamp-2 text-xs italic" title={visit.notes}>
            {visit.notes}
          </p>
        )}
        {visit.status === "on_route" && visit.onRouteAt && (
          <p className="text-base-content/70 text-xs">
            Salió {formatDateTime(visit.onRouteAt)}
            {visit.collectedAt && ` · ya se recogió ${formatDateTime(visit.collectedAt)}`}
          </p>
        )}
        {visit.status === "done" && <p className="text-base-content/70 text-xs">{[formatDateTime(visit.doneAt), visit.receivedByName && `${visit.channel === "pickup" ? "entregó" : "recibió"} ${visit.receivedByName}`].filter(Boolean).join(" · ")}</p>}
        {visit.status === "not_done" && (
          <p className="text-error flex gap-1 text-xs">
            <AlertTriangle className="mt-0.5 size-3 shrink-0" aria-hidden="true" /> No realizada: {visit.notDoneReason}
          </p>
        )}
        {visit.blocker && <p className="text-base-content/70 text-xs">{visit.blocker}.</p>}
        {(actions.schedule || actions.start || actions.finish || actions.fail) && (
          <div className="mt-1 flex flex-wrap gap-1">
            {actions.start && (
              <button type="button" className="btn btn-primary btn-xs" onClick={() => onAction("start")}>
                Salir a ruta
              </button>
            )}
            {actions.finish && (
              <button type="button" className="btn btn-primary btn-xs" onClick={() => onAction("finish")}>
                {visit.source && visit.channel === "pickup" ? "Ya se recogió" : "Realizada"}
              </button>
            )}
            {actions.fail && (
              <button type="button" className="btn btn-ghost btn-xs text-error" onClick={() => onAction("fail")}>
                No realizada
              </button>
            )}
            {actions.schedule && (
              <button type="button" className={`btn btn-xs ${visit.status === "scheduled" ? "btn-ghost" : "btn-primary"}`} onClick={() => onAction("schedule")}>
                {visit.status === "pending" ? "Programar" : "Reprogramar"}
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
