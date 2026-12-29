"use client";

import { ArrowDownToLine, ArrowUpFromLine, Clock, Gauge, MapPin, Phone, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import toast from "react-hot-toast";
import { saveMyMileage, startMyVisit } from "@/app/actions/my-visits-actions";
import { modalConfirm, modalError, withLoading } from "@/components/ui/modal/modal";
import StateMessage from "@/components/ui/StateMessage";
import { formatDateTime, formatDay } from "@/lib/fleet/trips";
import {
  VISIT_PRIORITY_LABELS,
  VISIT_STATUS_BADGE,
  VISIT_STATUS_LABELS,
  VISIT_TYPE_LABELS,
  visitTime,
  type IMileage,
  type IVisit,
} from "@/lib/logistics/interface";
import { currentPoint } from "@/lib/logistics/photo";
import { todayMx } from "@/lib/logistics/routes";
import MileageDialog from "../MileageDialog";
import ProductsButton from "../ProductsButton";
import CloseVisitDialog, { type EvidenceRules } from "./CloseVisitDialog";

const REFRESH_MS = 60_000;
type TodayMileage = IMileage & { lastKm: number | null };
type Can = { start: boolean; finish: boolean; fail: boolean };

/** Mis entregas: pantalla del chofer en su celular. */
export default function MyDeliveries({ visits, rules, can, mileage }: { visits: IVisit[]; rules: EvidenceRules; can: Can; mileage: TodayMileage[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [closing, setClosing] = useState<{ visit: IVisit; mode: "finish" | "fail" } | null>(null);
  const [measuring, setMeasuring] = useState<TodayMileage | null>(null);
  const busy = closing !== null || measuring !== null;
  useEffect(() => {
    if (busy) return;
    const timer = window.setInterval(() => document.visibilityState === "visible" && router.refresh(), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [busy, router]);

  const start = async (visit: IVisit) => {
    const shipment = visit.source?.kind === "shipment";
    const ok = await modalConfirm(shipment ? `${visit.destination.name}. Su mercancía sale del almacén.` : visit.destination.name, {
      title: "¿Sales a ruta?",
      confirmText: "Salir",
    });
    if (!ok) return;
    const res = await withLoading(
      currentPoint().then((location) => startMyVisit(visit.id, { location })),
      "Guardando...",
    );
    if (!res.success) return modalError(res.message);
    toast.success(res.message);
    router.refresh();
  };

  const today = todayMx();
  const groups: { title: string; items: IVisit[] }[] = [
    { title: "En ruta", items: visits.filter((visit) => visit.status === "on_route") },
    { title: "Para hoy", items: visits.filter((visit) => visit.status === "scheduled" && (visit.scheduledDate ?? "") <= today) },
    { title: "Próximas", items: visits.filter((visit) => visit.status === "scheduled" && (visit.scheduledDate ?? "") > today) },
    { title: "Cerradas hoy", items: visits.filter((visit) => visit.status === "done" || visit.status === "not_done") },
  ].filter((group) => group.items.length);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <button type="button" className="btn btn-ghost btn-sm self-end" disabled={pending} onClick={() => startTransition(() => router.refresh())}>
        <RefreshCw className={`size-4 ${pending ? "animate-spin" : ""}`} aria-hidden="true" />
        Actualizar
      </button>
      {/* Kilometraje de hoy: con algo que llevar o que ya llevó */}
      {can.start && visits.some((visit) => visit.status !== "scheduled" || (visit.scheduledDate ?? "") <= today) && (
        <section className="flex flex-col gap-2">
          <h2 className="font-semibold">Kilometraje de hoy</h2>
          {mileage.map((item) => (
            <button key={item.vehicle?.label ?? ""} type="button" className="btn h-auto justify-start gap-3 py-3 text-left" onClick={() => setMeasuring(item)}>
              <Gauge className="size-5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block break-words">{item.vehicle?.label ?? "Sin vehículo asignado"}</span>
                <span className="text-base-content/70 block text-sm font-normal">
                  {item.startKm === null
                    ? "Captura el odómetro al salir"
                    : item.endKm === null
                      ? `Salió con ${item.startKm.toLocaleString("es-MX")}: falta el final`
                      : `${(item.endKm - item.startKm).toLocaleString("es-MX")} km recorridos`}
                </span>
              </span>
            </button>
          ))}
        </section>
      )}
      {!groups.length && <StateMessage message="No tienes entregas ni recolecciones asignadas." />}
      {groups.map((group) => (
        <section key={group.title} className="flex flex-col gap-3">
          <h2 className="font-semibold">
            {group.title} <span className="text-base-content/60 font-normal">({group.items.length})</span>
          </h2>
          {group.items.map((visit) => (
            <DeliveryCard key={visit.id} visit={visit} can={can} onStart={() => void start(visit)} onClose={(mode) => setClosing({ visit, mode })} />
          ))}
        </section>
      ))}
      {measuring && (
        <MileageDialog
          title="Kilometraje de hoy"
          mileage={measuring}
          lastKm={measuring.lastKm}
          onSave={async (body) => {
            const res = await saveMyMileage(body);
            if (res.success) {
              setMeasuring(null);
              toast.success(res.message);
              router.refresh();
            }
            return res;
          }}
          onClose={() => setMeasuring(null)}
        />
      )}
      {closing && (
        <CloseVisitDialog
          key={`${closing.visit.id}-${closing.mode}`}
          visit={closing.visit}
          mode={closing.mode}
          rules={rules}
          onDone={(message) => {
            setClosing(null);
            toast.success(message);
            router.refresh();
          }}
          onClose={() => setClosing(null)}
        />
      )}
    </div>
  );
}

function DeliveryCard({ visit, can, onStart, onClose }: { visit: IVisit; can: Can; onStart: () => void; onClose: (mode: "finish" | "fail") => void }) {
  const { destination } = visit;
  const pickup = visit.channel === "pickup";
  const Channel = pickup ? ArrowDownToLine : ArrowUpFromLine;
  const closed = visit.status === "done" || visit.status === "not_done";
  const onRoute = visit.status === "on_route" && !visit.blocker;
  const time = visitTime(visit);
  const phone = destination.phone?.replace(/[^\d+]/g, "");
  return (
    <article className={`card card-border bg-base-100 ${closed ? "opacity-75" : ""}`}>
      <div className="card-body gap-2 p-4">
        <div className="text-base-content/70 flex flex-wrap items-center gap-2 text-xs">
          <Channel className="size-4" aria-hidden="true" />
          {pickup ? "Recoger" : "Entregar"} · {VISIT_TYPE_LABELS[visit.type]} · {visit.source?.reference ?? visit.source?.folio ?? visit.folio}
          {visit.priority !== "normal" && (
            <span className={`badge badge-soft badge-sm ${visit.priority === "urgent" ? "badge-error" : "badge-warning"}`}>{VISIT_PRIORITY_LABELS[visit.priority]}</span>
          )}
          {closed && <span className={`badge badge-soft badge-sm ${VISIT_STATUS_BADGE[visit.status]}`}>{VISIT_STATUS_LABELS[visit.status]}</span>}
        </div>
        <h3 className="text-lg leading-tight font-semibold break-words">{destination.name}</h3>
        {!closed && (
          <>
            {visit.status === "scheduled" && (
              <p className={`flex items-center gap-1.5 text-sm ${visit.overdue ? "text-error" : ""}`}>
                <Clock className="size-4 shrink-0" aria-hidden="true" />
                {[formatDay(visit.scheduledDate), time].filter(Boolean).join(" · ")}
              </p>
            )}
            {destination.address && (
              <p className="flex gap-1.5 text-sm">
                <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {destination.address}
              </p>
            )}
            {visit.description && <p className="text-sm whitespace-pre-wrap">{visit.description}</p>}
            <ProductsButton visit={visit} size="sm" />
            {visit.notes && <p className="text-sm italic">{visit.notes}</p>}
            {visit.vehicle && <p className="text-base-content/70 text-sm">Vehículo: {visit.vehicle.label}</p>}
            {(destination.address || phone) && (
              <div className="flex gap-2">
                {destination.address && (
                  <a
                    className="btn btn-sm flex-1"
                    href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination.address)}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MapPin className="size-4" aria-hidden="true" /> Cómo llegar
                  </a>
                )}
                {phone && (
                  <a className="btn btn-sm flex-1" href={`tel:${phone}`}>
                    <Phone className="size-4" aria-hidden="true" /> Llamar{destination.contact ? ` a ${destination.contact.split(" ")[0]}` : ""}
                  </a>
                )}
              </div>
            )}
          </>
        )}
        {visit.status === "done" && (
          <p className="text-base-content/70 text-sm">
            {[formatDateTime(visit.doneAt), visit.receivedByName && `${pickup ? "entregó" : "recibió"} ${visit.receivedByName}`].filter(Boolean).join(" · ")}
          </p>
        )}
        {visit.status === "not_done" && <p className="text-error text-sm">{visit.notDoneReason}</p>}
        {visit.blocker && !closed && <p className="text-base-content/70 text-sm">{visit.blocker}.</p>}
        {visit.status === "scheduled" && !visit.blocker && can.start && (
          <button type="button" className="btn btn-primary" onClick={onStart}>
            Salir a ruta
          </button>
        )}
        {onRoute && (
          <div className="flex gap-2">
            {can.fail && (
              <button type="button" className="btn btn-outline btn-error flex-1" onClick={() => onClose("fail")}>
                No se pudo
              </button>
            )}
            {can.finish && (
              <button type="button" className="btn btn-primary flex-1" onClick={() => onClose("finish")}>
                {pickup ? "Ya se recogió" : "Entregado"}
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
