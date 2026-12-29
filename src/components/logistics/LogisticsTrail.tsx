import { ChevronDown, Truck } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { fetchLogisticsTrail } from "@/app/actions/logistics-actions";
import { formatDateTime, formatDay } from "@/lib/fleet/trips";
import {
  VISIT_STATUS_BADGE,
  VISIT_STATUS_LABELS,
  VISIT_TYPE_LABELS,
  visitTime,
  type IVisitDetail,
  type TrailKind,
  type VisitStatus,
} from "@/lib/logistics/interface";
import { LOGISTICS_PERMISSION, visitHref } from "@/lib/logistics/routes";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";
import Evidence from "./Evidence";

/**
 * Recorrido de Logística dentro de un pedido, un envío o una orden de compra: en qué va cada entrega o recolección, quién
 * la lleva, su evidencia y todo su historial. Llega aparte, para no detener la ficha; sin visitas no ocupa lugar.
 */
export default function LogisticsTrail(props: { kind: TrailKind; id: string }) {
  return (
    <Suspense fallback={null}>
      <Trail {...props} />
    </Suspense>
  );
}

async function Trail({ kind, id }: { kind: TrailKind; id: string }) {
  const [res, { user }] = await Promise.all([fetchLogisticsTrail(kind, id), getCurrentTenantUser()]);
  // Un dato de apoyo: si falla no estorba en la ficha
  if (!res.success || !res.data?.length) return null;
  const canOpen = moduleAccess(user, LOGISTICS_PERMISSION).read;
  return (
    <section aria-label="Recorrido de Logística" className="mb-3 flex flex-col gap-2">
      {res.data.map((visit) => (
        <VisitTrail key={visit.id} visit={visit} canOpen={canOpen} />
      ))}
    </section>
  );
}

const STEPS: VisitStatus[] = ["pending", "scheduled", "on_route", "done"];

function VisitTrail({ visit, canOpen }: { visit: IVisitDetail; canOpen: boolean }) {
  const pickup = visit.channel === "pickup";
  // No realizada: regresa a programarse; cancelada: se queda sin pasos marcados
  const reached = visit.status === "not_done" ? 0 : STEPS.indexOf(visit.status);
  const headline = [
    visit.status === "scheduled" && [formatDay(visit.scheduledDate), visitTime(visit)].filter(Boolean).join(" · "),
    visit.status === "on_route" && `salió ${formatDateTime(visit.onRouteAt)}${visit.collectedAt ? ", ya se recogió" : ""}`,
    visit.status === "done" && [formatDateTime(visit.doneAt), visit.receivedByName && `${pickup ? "entregó" : "recibió"} ${visit.receivedByName}`].filter(Boolean).join(" · "),
    visit.status === "not_done" && visit.notDoneReason,
    visit.status === "cancelled" && visit.cancelReason,
    visit.status !== "done" && visit.driver?.name,
  ].filter(Boolean);
  return (
    <details className="group rounded-box border-base-300 bg-base-100 border text-sm">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-4 py-2.5">
        <Truck className="text-base-content/60 size-4 shrink-0" aria-hidden="true" />
        <span className="font-medium">{pickup ? "Recolección" : "Entrega"}</span>
        <span className={`badge badge-soft badge-sm ${VISIT_STATUS_BADGE[visit.status]}`}>{VISIT_STATUS_LABELS[visit.status]}</span>
        <span className="text-base-content/70 min-w-0 break-words">{headline.join(" · ")}</span>
        <span className="text-base-content/60 ml-auto flex items-center gap-1 text-xs">
          {visit.folio}
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
        </span>
      </summary>
      <div className="border-base-300 border-t px-4 py-3">
        <ul className="steps steps-horizontal mb-3 w-full max-w-xl text-xs">
          {STEPS.map((step, index) => (
            <li key={step} className={`step ${index <= reached ? "step-primary" : ""}`}>
              {VISIT_STATUS_LABELS[step]}
            </li>
          ))}
        </ul>
        <p className="text-base-content/70">
          {[
            VISIT_TYPE_LABELS[visit.type],
            visit.source?.folio,
            visit.vehicle?.label,
            visit.attempts > 0 && `${visit.attempts} ${visit.attempts === 1 ? "salida" : "salidas"}`,
            visit.rescheduleCount > 0 && `${visit.rescheduleCount} ${visit.rescheduleCount === 1 ? "reprogramación" : "reprogramaciones"}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {visit.destination.address && <p className="text-base-content/70">{visit.destination.address}</p>}
        <ol className="mt-3 flex flex-col gap-1">
          {visit.history.map((item, index) => (
            <li key={index}>
              <span className="text-base-content/60">{formatDateTime(item.at)}</span> · <strong>{VISIT_STATUS_LABELS[item.status]}</strong>
              {item.note && ` · ${item.note}`}
              {item.by && <span className="text-base-content/60"> · {item.by}</span>}
            </li>
          ))}
        </ol>
        <Evidence visit={visit} />
        {canOpen && (
          <Link href={visitHref(visit.id)} className="btn btn-sm mt-3">
            Abrir en Logística
          </Link>
        )}
      </div>
    </details>
  );
}
