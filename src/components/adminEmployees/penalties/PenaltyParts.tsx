"use client";

import { Gavel } from "lucide-react";
import { Item } from "@/components/portal/PermitDetail";
import { PendingLink } from "@/components/ui/navigation/PendingNavigation";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import { datesText, PENALTY_STATUS, PENALTY_TYPE_LABELS, periodText, type IPenalty, type PenaltyStatus } from "@/lib/adminEmployees/penalties";
import { ABSENCES_PATH, penaltyHref } from "@/lib/adminEmployees/routes";

export function PenaltyStatusBadge({ status }: { status: PenaltyStatus }) {
  const { label, badge } = PENALTY_STATUS[status] ?? { label: status, badge: "badge-ghost" };
  return <span className={`badge badge-soft badge-sm whitespace-nowrap ${badge}`}>{label}</span>;
}

/** Faltas del día en la pantalla de Faltas (todas, para que también se vea si ya no está activa). */
const absenceDayHref = (employeeId: string, date: string) =>
  `${ABSENCES_PATH}?${new URLSearchParams({ employeeId, from: date, to: date, status: "all" }).toString()}`;

/**
 * Datos de la penalización: tipo, faltas (con enlace a Faltas si se puede ver) o retardos con su periodo, días de
 * castigo, motivo y notas.
 */
export function PenaltyFieldsView({ penalty, canOpenAbsences = false }: { penalty: IPenalty; canOpenAbsences?: boolean }) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Item label="Empleado">
        #{penalty.employee.employeeNumber} {penalty.employeeName}
        {penalty.employeePosition && <span className="text-base-content/60 block text-xs">{penalty.employeePosition}</span>}
      </Item>
      <Item label="Departamento">{penalty.department?.name ?? "—"}</Item>
      <Item label="Tipo">{PENALTY_TYPE_LABELS[penalty.type]}</Item>
      <Item label="Días de castigo">{datesText(penalty.days) || "—"}</Item>
      {penalty.type === "absences" ? (
        <Item label="Faltas" wide>
          <span className="flex flex-wrap gap-1">
            {penalty.absences.map((absence) =>
              canOpenAbsences ? (
                <PendingLink
                  key={absence.id}
                  href={absenceDayHref(penalty.employee.id, absence.date)}
                  className="badge badge-ghost badge-sm hover:underline"
                >
                  {formatShortDate(absence.date)}
                </PendingLink>
              ) : (
                <span key={absence.id} className="badge badge-ghost badge-sm">
                  {formatShortDate(absence.date)}
                </span>
              ),
            )}
          </span>
        </Item>
      ) : (
        <Item label="Retardos" wide>
          {datesText(penalty.lateDates)}
          {penalty.latePeriod && <span className="text-base-content/60 block text-xs">Periodo: {periodText(penalty.latePeriod)}</span>}
        </Item>
      )}
      <Item label="Motivo" wide>
        <span className="whitespace-pre-line">{penalty.reason || "—"}</span>
      </Item>
      {penalty.notes && (
        <Item label="Notas" wide>
          <span className="whitespace-pre-line">{penalty.notes}</span>
        </Item>
      )}
    </dl>
  );
}

/** "Penalizada" en Faltas. Con permiso de ver penalizaciones lleva a su detalle. */
export function PenaltyChip({ penalty, canOpen }: { penalty: { id: string; status: PenaltyStatus }; canOpen: boolean }) {
  const content = (
    <>
      <Gavel className="size-3" aria-hidden="true" />
      Penalizada
    </>
  );
  const className = "badge badge-soft badge-error badge-sm gap-1 whitespace-nowrap";
  return canOpen ? (
    <PendingLink href={penaltyHref(penalty.id)} className={`${className} hover:underline`} onClick={(event) => event.stopPropagation()}>
      {content}
    </PendingLink>
  ) : (
    <span className={className}>{content}</span>
  );
}
