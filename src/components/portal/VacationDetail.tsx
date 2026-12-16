"use client";

import type { ReactNode } from "react";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FormDialog from "@/components/ui/modal/FormDialog";
import { formatDateTimeIn } from "@/lib/adminEmployees/attendance";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import { daysText, ENJOYMENT_PENDING_TEXT, vacationWhen, type IVacation } from "@/lib/adminEmployees/vacations";
import { IncidenceHistory, IncidenceStatusBadge, Item } from "./PermitDetail";
import SignatureSlots from "./SignatureSlots";

/**
 * Datos de las vacaciones, sus casillas de firma, la confirmación de disfrute, las acciones (actions) y el historial.
 * Portal y vista de RH. own: quien mira es quien las pidió (si no, se avisa que falta su confirmación de disfrute).
 */
export default function VacationDetail({
  vacation,
  timeZone,
  own,
  actions,
  onClose,
}: {
  vacation: IVacation;
  timeZone: string;
  own: boolean;
  actions?: ReactNode;
  onClose: () => void;
}) {
  return (
    <FormDialog title={`Vacaciones · #${vacation.employee.employeeNumber} ${vacation.employee.name}`} onClose={onClose} wide>
      <div className="flex flex-col gap-4">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Item label="Estado">
            <IncidenceStatusBadge status={vacation.status} />
          </Item>
          <Item label="Fechas">{vacationWhen(vacation)}</Item>
          <Item label="Días">{daysText(vacation.days)}</Item>
          <Item label="Regresa">{formatShortDate(vacation.returnDate)}</Item>
          <Item label="Departamento">{vacation.department?.name ?? "—"}</Item>
          <Item label="Motivo" wide>
            {vacation.reason || "—"}
          </Item>
        </dl>

        <ConditionalRender cond={vacation.advanceDays > 0}>
          <div role="alert" className="alert alert-warning alert-soft text-sm">
            Incluye {daysText(vacation.advanceDays)} adelantados.
          </div>
        </ConditionalRender>

        <section>
          <h3 className="mb-1 text-sm font-semibold">Firmas</h3>
          <SignatureSlots signatures={vacation.signatures} timeZone={timeZone} />
        </section>

        {vacation.enjoyment ? (
          <section className="flex flex-wrap items-center gap-3">
            <p className="text-sm">
              <span className="font-semibold">Confirmadas el {formatDateTimeIn(vacation.enjoyment.at, timeZone)}</span>
            </p>
            {vacation.enjoyment.signatureUrl && (
              // URL firmada de 1 hora: no pasa por next/image
              // eslint-disable-next-line @next/next/no-img-element
              <img src={vacation.enjoyment.signatureUrl} alt="Firma de disfrute" className="bg-base-200 h-12 rounded" />
            )}
          </section>
        ) : (
          <ConditionalRender cond={vacation.enjoymentPending && !own}>
            <p className="text-warning text-sm">{ENJOYMENT_PENDING_TEXT}.</p>
          </ConditionalRender>
        )}

        <ConditionalRender cond={!!actions}>
          <div className="flex flex-wrap justify-end gap-2">{actions}</div>
        </ConditionalRender>

        <IncidenceHistory history={vacation.history} signatures={vacation.signatures} timeZone={timeZone} />
      </div>
    </FormDialog>
  );
}
