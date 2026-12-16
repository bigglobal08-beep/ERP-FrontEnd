"use client";

import { History } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { fetchSaleOrderAudit } from "@/app/actions/sales-actions";
import FormDialog from "@/components/ui/modal/FormDialog";
import type { ISaleAuditEvent, SaleAuditKind } from "@/lib/sales/interface";
import { SALE_RETURNS_PATH, shipmentHref } from "@/lib/sales/routes";

const dateTime = (value: string) =>
  new Intl.DateTimeFormat("es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Mexico_City",
  }).format(new Date(value));

// Color del punto de la línea de tiempo por tipo de evento
const DOT: Record<SaleAuditKind, string> = {
  order: "text-primary",
  picking: "text-info",
  shipment: "text-primary",
  delivered: "text-success",
  failed: "text-warning",
  rejected: "text-error",
  return: "text-secondary",
};

/** Bitácora del pedido: estados, asignaciones del surtido, etapas de envíos, entregas fallidas y devoluciones. */
export default function SaleAuditButton({ orderId, orderFolio, iconOnly = false }: { orderId: string; orderFolio: string; iconOnly?: boolean }) {
  const [open, setOpen] = useState(false);
  const [events, setEvents] = useState<ISaleAuditEvent[] | null>(null);
  const [error, setError] = useState("");

  const show = async () => {
    setOpen(true);
    setError("");
    const res = await fetchSaleOrderAudit(orderId);
    if (!res.success) return setError(res.message);
    setEvents(res.data ?? []);
  };

  return (
    <>
      <button type="button" className={`btn btn-ghost ${iconOnly ? "btn-xs btn-square" : "btn-sm"}`} title="Bitácora del pedido" onClick={show}>
        <History className="size-4" />
        {!iconOnly && "Bitácora"}
      </button>
      {open && (
        <FormDialog title={`Bitácora · ${orderFolio}`} wide onClose={() => setOpen(false)}>
          {error ? (
            <p className="text-error text-sm">{error}</p>
          ) : !events ? (
            <p className="text-base-content/60 text-sm">Cargando...</p>
          ) : !events.length ? (
            <p className="text-base-content/60 text-sm">Sin movimientos.</p>
          ) : (
            <ul className="timeline timeline-vertical timeline-compact max-h-[60vh] overflow-y-auto text-sm">
              {events.map((event, index) => (
                <li key={`${event.at}-${index}`}>
                  {index > 0 && <hr />}
                  <div className={`timeline-middle ${DOT[event.kind]}`}>●</div>
                  <div className="timeline-end mb-3">
                    <div className="font-medium">
                      {event.title}
                      {event.documentId && event.kind === "return" && (
                        <Link href={`${SALE_RETURNS_PATH}?id=${encodeURIComponent(event.documentId)}`} className="link ml-2 text-xs font-normal">
                          ver
                        </Link>
                      )}
                      {event.shipmentId && event.kind !== "return" && (
                        <Link href={shipmentHref(event.shipmentId)} className="link ml-2 text-xs font-normal">
                          ver envío
                        </Link>
                      )}
                    </div>
                    {event.detail && <div className="text-base-content/80">{event.detail}</div>}
                    <div className="text-base-content/50 text-xs">
                      {dateTime(event.at)}
                      {event.byName ? ` · registró ${event.byName}` : ""}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </FormDialog>
      )}
    </>
  );
}
