"use client";

import { FileText } from "lucide-react";
import { PendingLink } from "@/components/ui/navigation/PendingNavigation";
import { ABSENCE_ACT_STATUS, type AbsenceActStatus } from "@/lib/adminEmployees/absenceActs";
import type { IAbsence } from "@/lib/adminEmployees/absences";
import { absenceActHref } from "@/lib/adminEmployees/routes";

/** Se puede levantar acta: falta activa, injustificada, sin acta viva y con la prenómina abierta. */
export const canRaiseAct = (absence: IAbsence) =>
  absence.status === "active" && !absence.justified && !absence.act && !absence.periodClosed;

/** "Acta: <estado>" en Faltas. Con permiso de ver actas lleva a su detalle. */
export function AbsenceActChip({ act, canOpen }: { act: { id: string; status: AbsenceActStatus }; canOpen: boolean }) {
  const { label, badge } = ABSENCE_ACT_STATUS[act.status] ?? { label: act.status, badge: "badge-ghost" };
  const content = (
    <>
      <FileText className="size-3" aria-hidden="true" />
      Acta: {label}
    </>
  );
  const className = `badge badge-soft badge-sm gap-1 whitespace-nowrap ${badge}`;
  return canOpen ? (
    <PendingLink href={absenceActHref(act.id)} className={`${className} hover:underline`} onClick={(event) => event.stopPropagation()}>
      {content}
    </PendingLink>
  ) : (
    <span className={className}>{content}</span>
  );
}
