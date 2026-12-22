"use client";

import { CircleCheck, PenLine } from "lucide-react";
import { PdfButton } from "@/components/adminEmployees/absenceActs/ActParts";
import { formatDateTimeIn } from "@/lib/adminEmployees/attendance";
import {
  WAIVER_CHANNEL_LABELS,
  WAIVER_STATUS_BADGE,
  WAIVER_STATUS_LABELS,
  type IDeviceAssignment,
  type IWaiver,
  type IWaiverSignature,
  type WaiverStatus,
} from "@/lib/adminEmployees/devices";
import { deviceWaiverPdfHref } from "@/lib/adminEmployees/routes";

export function WaiverStatusBadge({ status }: { status: WaiverStatus }) {
  return <span className={`badge badge-sm badge-soft whitespace-nowrap ${WAIVER_STATUS_BADGE[status]}`}>{WAIVER_STATUS_LABELS[status]}</span>;
}

const STAGES = [
  { stage: "delivery", title: "Entrega" },
  { stage: "return", title: "Devolución" },
] as const;

/** Una casilla: quién debe firmar y, si ya firmó, quién, cuándo y por dónde. */
function SignatureBox({
  signature,
  timeZone,
  canSign,
  onSign,
}: {
  signature: IWaiverSignature;
  timeZone: string;
  canSign: boolean;
  onSign: () => void;
}) {
  const waiting = !signature.open && !signature.signedAt;
  return (
    <div className={`border-base-300 rounded-box flex flex-col gap-1 border p-3 text-sm ${waiting ? "opacity-60" : ""}`}>
      <p className="font-medium">{signature.label}</p>
      <p className="text-base-content/70 text-xs">
        {signature.expected ? `Firma: ${signature.expected.name}` : "Falta elegir quién firma por la empresa"}
      </p>
      {signature.signedAt ? (
        <p className="text-success flex items-start gap-1 text-xs">
          <CircleCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>
            Firmó {signature.signedBy?.name ?? "—"} · {formatDateTimeIn(signature.signedAt, timeZone)}
            {signature.channel && ` · ${WAIVER_CHANNEL_LABELS[signature.channel]}`}
          </span>
        </p>
      ) : waiting ? (
        <p className="text-base-content/60 text-xs">Se firma cuando se recoja el equipo</p>
      ) : (
        canSign && (
          <button type="button" className="btn btn-outline btn-xs mt-1 self-start" onClick={onSign}>
            <PenLine className="size-3.5" aria-hidden="true" />
            Firmar en persona
          </button>
        )
      )}
    </div>
  );
}

/** Responsiva de una asignación: estado, las 4 firmas (Entrega y Devolución) y su PDF. */
export function WaiverPanel({
  deviceId,
  assignment,
  waiver,
  timeZone,
  canUpdate,
  onSign,
}: {
  deviceId: string;
  assignment: IDeviceAssignment;
  waiver: IWaiver;
  timeZone: string;
  canUpdate: boolean;
  onSign: (signature: IWaiverSignature) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold">Responsiva</h3>
          <WaiverStatusBadge status={waiver.status} />
        </div>
        <PdfButton href={deviceWaiverPdfHref(deviceId, assignment.id)} />
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {STAGES.map(({ stage, title }) => (
          <section key={stage} className="flex flex-col gap-2">
            <h4 className="text-base-content/70 text-xs font-semibold tracking-wide uppercase">{title}</h4>
            <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2">
              {waiver.signatures
                .filter((signature) => signature.stage === stage)
                .map((signature) => (
                  <SignatureBox
                    key={signature.slot}
                    signature={signature}
                    timeZone={timeZone}
                    canSign={canUpdate && signature.open}
                    onSign={() => onSign(signature)}
                  />
                ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
