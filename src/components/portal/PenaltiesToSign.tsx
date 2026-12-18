"use client";

import { Eye, Inbox, PenLine } from "lucide-react";
import { useState } from "react";
import { PdfButton } from "@/components/adminEmployees/absenceActs/ActParts";
import { PenaltyStatusBadge } from "@/components/adminEmployees/penalties/PenaltyParts";
import { modalSuccess } from "@/components/ui/modal/modal";
import { PendingLink } from "@/components/ui/navigation/PendingNavigation";
import { signaturesText } from "@/lib/adminEmployees/absenceActs";
import type { IPenaltyForPerson } from "@/lib/adminEmployees/penalties";
import { myPenaltyHref, myPenaltyPdfHref } from "@/lib/portal/interface";
import { penaltyToSignText, SignMyPenaltyDialog } from "./MyPenalty";

/** Pestaña Penalizaciones de Por firmar: las que me toca firmar ahora. Al firmar, sale de la bandeja. */
export default function PenaltiesToSign({ penalties, error }: { penalties: IPenaltyForPerson[]; error: string | null }) {
  const [done, setDone] = useState<string[]>([]);
  const [signing, setSigning] = useState<IPenaltyForPerson | null>(null);
  const rows = penalties.filter((penalty) => !done.includes(penalty.id));

  if (error) {
    return (
      <div role="alert" className="alert alert-error alert-soft text-sm">
        {error}
      </div>
    );
  }

  return (
    <>
      {!rows.length ? (
        <div className="text-base-content/60 flex flex-col items-center gap-2 py-10 text-sm">
          <Inbox className="size-8" aria-hidden="true" />
          No tienes penalizaciones por firmar.
        </div>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {rows.map((penalty) => (
            <li key={penalty.id} className="card card-border bg-base-100">
              <div className="card-body gap-2 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="min-w-0 font-semibold break-words">{penaltyToSignText(penalty)}</p>
                  <PenaltyStatusBadge status={penalty.status} />
                </div>
                <p className="text-base-content/60 text-xs">
                  {penalty.department?.name ?? "Sin departamento"} · Firmas: {signaturesText(penalty)}
                </p>
                <div className="card-actions mt-1 flex-wrap justify-end">
                  <PdfButton href={myPenaltyPdfHref(penalty.id)} label="Leer penalización" />
                  <PendingLink href={myPenaltyHref(penalty.id)} className="btn btn-ghost btn-sm">
                    <Eye className="size-4" aria-hidden="true" />
                    Ver
                  </PendingLink>
                  {penalty.canSign && (
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => setSigning(penalty)}>
                      <PenLine className="size-4" aria-hidden="true" />
                      Firmar
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {signing && (
        <SignMyPenaltyDialog
          penalty={signing}
          onSigned={(signed, message) => {
            setDone((list) => [...list, signed.id]);
            void modalSuccess(message);
          }}
          onClose={() => setSigning(null)}
        />
      )}
    </>
  );
}
