"use client";

import { FileCode2, FileText, ShieldAlert, Stamp, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { cancelWaybill, checkWaybill, stampWaybill } from "@/app/actions/fleet-actions";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, modalWarning, withLoading } from "@/components/ui/modal/modal";
import { CANCEL_MOTIVES, formatDateTime, WAYBILL_STATUS_BADGE, WAYBILL_STATUS_LABELS, waybillPdfHref, waybillXmlHref, type IWaybill, type TripStatus } from "@/lib/fleet/trips";
import WaybillEmailButton from "./WaybillEmailButton";

/** Cancelación ante el SAT: motivo y, con 01, el UUID que la sustituye. */
function CancelDialog({ waybill, onClose, onDone }: { waybill: IWaybill; onClose: () => void; onDone: (message: string) => void }) {
  const [motive, setMotive] = useState<"01" | "02" | "03">("02");
  const [substitution, setSubstitution] = useState("");
  const [error, setError] = useState("");
  const submit = async () => {
    setError("");
    if (motive === "01" && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(substitution.trim()))
      return setError("Escribe el UUID de la Carta Porte que la sustituye.");
    const res = await withLoading(cancelWaybill(waybill.id, motive, motive === "01" ? substitution.trim() : null), "Cancelando ante el SAT...");
    if (!res.success) return setError(res.message);
    onDone(res.message);
  };
  return (
    <FormDialog title={`Cancelar la Carta Porte ${waybill.folio}`} onClose={onClose}>
      <label className="mb-3 flex flex-col gap-1 text-sm">
        <span className="font-medium">Motivo</span>
        <select className="select select-sm w-full" value={motive} onChange={(event) => setMotive(event.target.value as "01" | "02" | "03")}>
          {(Object.keys(CANCEL_MOTIVES) as ("01" | "02" | "03")[]).map((value) => (
            <option key={value} value={value}>
              {CANCEL_MOTIVES[value]}
            </option>
          ))}
        </select>
      </label>
      {motive === "01" && (
        <label className="mb-3 flex flex-col gap-1 text-sm">
          <span className="font-medium">UUID de la Carta Porte que la sustituye</span>
          <input className="input input-sm w-full font-mono" value={substitution} onChange={(event) => setSubstitution(event.target.value)} />
        </label>
      )}
      {error && <p className="text-error mb-2 text-sm">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-sm" onClick={onClose}>
          Cerrar
        </button>
        <button type="button" className="btn btn-error btn-sm" onClick={submit}>
          Cancelar Carta Porte
        </button>
      </div>
    </FormDialog>
  );
}

/** Encabezado de un grupo de carga: su Carta Porte (estado, UUID, XML) y las acciones para revisar, timbrar o cancelar. */
export default function WaybillGroupHeader({
  tripId,
  tripStatus,
  group,
  can,
}: {
  tripId: string;
  tripStatus: TripStatus;
  group: { id: string; label: string; waybill: IWaybill | null };
  can: { read: boolean; stamp: boolean; cancel: boolean; email: boolean };
}) {
  const router = useRouter();
  const [cancelling, setCancelling] = useState(false);
  const [problems, setProblems] = useState<string[] | null>(null);
  const waybill = group.waybill;
  const live = waybill && (waybill.status === "stamped" || waybill.status === "stamping");
  const canStamp = can.stamp && (tripStatus === "confirmed" || tripStatus === "in_route") && !live;

  const review = async () => {
    const res = await withLoading(checkWaybill(tripId, group.id), "Revisando...");
    if (!res.success || !res.data) return modalError(res.message);
    if (res.data.ready) {
      setProblems([]);
      toast.success(res.data.warnings.length ? `Lista para timbrar, con avisos: ${res.data.warnings.join("; ")}` : "Lista para timbrar");
    } else setProblems(res.data.problems);
  };
  const stamp = async () => {
    let force = false;
    if (waybill?.status === "failed" && waybill.uncertain) {
      const ok = await modalConfirm(
        "El intento anterior quedó sin respuesta de SW y pudo haberse timbrado. ¿Ya revisaste en el portal de SW que no existe? Si existe, no la vuelvas a timbrar.",
        { title: "Reintentar timbrado" },
      );
      if (!ok) return;
      force = true;
    } else if (!(await modalConfirm(`¿Timbrar la Carta Porte de «${group.label}»? Se usa un timbre y ya no se puede editar el viaje sin cancelarla.`))) return;
    const res = await withLoading(stampWaybill(tripId, group.id, force), "Timbrando...");
    if (!res.success) {
      const details = res.fieldErrors?.map((item) => item.message);
      if (details?.length) setProblems(details);
      return modalError(res.message);
    }
    setProblems(null);
    if (res.data?.provider === "simulated") await modalWarning(res.message);
    else toast.success(res.message);
    router.refresh();
  };

  return (
    <div className="bg-base-200 flex flex-col gap-2 px-3 py-2 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">{group.label}</span>
        <div className="flex flex-wrap items-center gap-2">
          {waybill ? (
            <>
              <span className={`badge badge-soft badge-sm ${WAYBILL_STATUS_BADGE[waybill.status]}`}>
                {WAYBILL_STATUS_LABELS[waybill.status]} · {waybill.folio}
              </span>
              {waybill.provider === "simulated" && <span className="badge badge-warning badge-soft badge-sm">Simulada</span>}
              {waybill.uuid && (
                <span className="text-base-content/60 font-mono text-xs" title={`Timbrada ${formatDateTime(waybill.stampedAt)}`}>
                  {waybill.uuid}
                </span>
              )}
              {waybill.uuid && can.read && (
                <>
                  <a href={waybillPdfHref(waybill.id)} target="_blank" rel="noreferrer" className="btn btn-ghost btn-xs">
                    <FileText className="size-3" aria-hidden="true" /> PDF
                  </a>
                  <a href={waybillXmlHref(waybill.id)} className="btn btn-ghost btn-xs">
                    <FileCode2 className="size-3" aria-hidden="true" /> XML
                  </a>
                </>
              )}
              {waybill.uuid && can.email && <WaybillEmailButton waybill={waybill} />}
              {waybill.status === "stamped" && can.cancel && (
                <button type="button" className="btn btn-ghost btn-xs text-error" onClick={() => setCancelling(true)}>
                  <XCircle className="size-3" aria-hidden="true" /> Cancelar
                </button>
              )}
            </>
          ) : (
            <span className="badge badge-ghost badge-sm">Sin timbrar</span>
          )}
          {canStamp && (
            <>
              <button type="button" className="btn btn-ghost btn-xs" onClick={review}>
                <ShieldAlert className="size-3" aria-hidden="true" /> Revisar
              </button>
              <button type="button" className="btn btn-primary btn-xs" onClick={stamp}>
                <Stamp className="size-3" aria-hidden="true" /> {waybill?.status === "failed" ? "Reintentar" : "Timbrar"}
              </button>
            </>
          )}
        </div>
      </div>
      {waybill?.status === "failed" && waybill.lastError && <p className="text-error text-xs">Último intento: {waybill.lastError}</p>}
      {waybill?.status === "cancelled" && waybill.cancellation && (
        <p className="text-base-content/60 text-xs">
          Cancelada {formatDateTime(waybill.cancellation.at)} · motivo {waybill.cancellation.motive}
          {waybill.cancellation.satCode && ` · SAT ${waybill.cancellation.satCode}`}
        </p>
      )}
      {problems && problems.length > 0 && (
        <ul className="text-error list-disc pl-5 text-xs">
          {problems.map((problem, index) => (
            <li key={index}>{problem}</li>
          ))}
        </ul>
      )}
      {cancelling && waybill && (
        <CancelDialog
          waybill={waybill}
          onClose={() => setCancelling(false)}
          onDone={(message) => {
            setCancelling(false);
            toast.success(message);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
