import Link from "next/link";
import SortableHeader from "@/components/ui/list/SortableHeader";
import StateMessage from "@/components/ui/StateMessage";
import { formatDay } from "@/lib/fleet/trips";
import { VISIT_PRIORITY_LABELS, VISIT_STATUS_BADGE, VISIT_STATUS_LABELS, VISIT_TYPE_LABELS, visitContent, visitTime, type IVisit } from "@/lib/logistics/interface";
import { visitHref } from "@/lib/logistics/routes";

/** Todas las visitas, para buscar y revisar el historial. */
export default function VisitsList({ visits }: { visits: IVisit[] }) {
  if (!visits.length) return <StateMessage message="Sin visitas." />;
  return (
    <div className="overflow-x-auto">
      <table className="table table-sm">
        <thead>
          <tr>
            <SortableHeader field="folio" label="Visita" />
            <th>Tipo</th>
            <SortableHeader field="destination" label="Destino" />
            <th>Qué</th>
            <SortableHeader field="dueDate" label="Para el" />
            <SortableHeader field="scheduledDate" label="Programada" />
            <SortableHeader field="driver" label="Chofer" />
            <SortableHeader field="attempts" label="Salidas" align="right" />
            <th>Estado</th>
          </tr>
        </thead>
        <tbody>
          {visits.map((visit) => (
            <tr key={visit.id} className="hover:bg-base-200">
              <td className="whitespace-nowrap">
                <Link href={visitHref(visit.id)} className="link link-hover font-mono text-sm">
                  {visit.folio}
                </Link>
              </td>
              <td className="text-sm">
                {VISIT_TYPE_LABELS[visit.type]}
                {visit.source && <span className="text-base-content/60 block font-mono text-xs">{visit.source.reference ?? visit.source.folio}</span>}
              </td>
              <td className="font-medium">{visit.destination.name}</td>
              <td className="max-w-64 truncate text-sm" title={visitContent(visit)}>
                {visitContent(visit)}
              </td>
              <td className="text-sm whitespace-nowrap">{formatDay(visit.dueDate)}</td>
              <td className={`text-sm whitespace-nowrap ${visit.overdue ? "text-error" : ""}`}>
                {formatDay(visit.scheduledDate)}
                {visitTime(visit) && <span className="text-base-content/60 block text-xs">{visitTime(visit)}</span>}
              </td>
              <td className="text-sm">{visit.driver?.name ?? "-"}</td>
              <td className="text-right tabular-nums">{visit.attempts || "-"}</td>
              <td>
                <div className="flex flex-wrap items-center gap-1">
                  <span className={`badge badge-soft badge-sm ${VISIT_STATUS_BADGE[visit.status]}`}>{VISIT_STATUS_LABELS[visit.status]}</span>
                  {visit.priority !== "normal" && <span className={`badge badge-soft badge-sm ${visit.priority === "urgent" ? "badge-error" : "badge-warning"}`}>{VISIT_PRIORITY_LABELS[visit.priority]}</span>}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
