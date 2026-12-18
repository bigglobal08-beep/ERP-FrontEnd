"use client";

import { Eye, Inbox, PenLine } from "lucide-react";
import { useState } from "react";
import { ActStatusBadge, PdfButton } from "@/components/adminEmployees/absenceActs/ActParts";
import { modalSuccess } from "@/components/ui/modal/modal";
import { PendingLink } from "@/components/ui/navigation/PendingNavigation";
import { signaturesText, type IAbsenceActForPerson } from "@/lib/adminEmployees/absenceActs";
import { myAbsenceActHref, myAbsenceActPdfHref } from "@/lib/portal/interface";
import { actToSignText, SignMyActDialog } from "./MyAbsenceAct";

/** Pestaña Actas de Por firmar: las actas que me toca firmar ahora. Al firmar, el acta sale de la bandeja. */
export default function AbsenceActsToSign({ acts, error }: { acts: IAbsenceActForPerson[]; error: string | null }) {
  const [done, setDone] = useState<string[]>([]);
  const [signing, setSigning] = useState<IAbsenceActForPerson | null>(null);
  const rows = acts.filter((act) => !done.includes(act.id));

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
          No tienes actas por firmar.
        </div>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {rows.map((act) => (
            <li key={act.id} className="card card-border bg-base-100">
              <div className="card-body gap-2 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="min-w-0 font-semibold break-words">{actToSignText(act)}</p>
                  <ActStatusBadge status={act.status} />
                </div>
                <p className="text-base-content/60 text-xs">
                  {act.department?.name ?? "Sin departamento"} · Firmas: {signaturesText(act)}
                </p>
                <div className="card-actions mt-1 flex-wrap justify-end">
                  <PdfButton href={myAbsenceActPdfHref(act.id)} label="Leer acta" />
                  <PendingLink href={myAbsenceActHref(act.id)} className="btn btn-ghost btn-sm">
                    <Eye className="size-4" aria-hidden="true" />
                    Ver
                  </PendingLink>
                  {act.canSign && (
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => setSigning(act)}>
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
        <SignMyActDialog
          act={signing}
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
