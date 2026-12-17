"use client";

import type { ReactNode } from "react";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FormDialog from "@/components/ui/modal/FormDialog";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import {
  hoursText,
  moneyText,
  OVER_DAILY_TEXT,
  OVER_WEEKLY_TEXT,
  type IOvertime,
} from "@/lib/adminEmployees/overtime";
import { IncidenceHistory, IncidenceStatusBadge, Item } from "./PermitDetail";
import SignatureSlots from "./SignatureSlots";

/** "Yo" / "Mi líder" para quien las hizo; para los demás, "El empleado" / "Su líder". */
export const capturedByText = (overtime: Pick<IOvertime, "capturedBy">, own: boolean) =>
  overtime.capturedBy === "leader" ? (own ? "Mi líder" : "Su líder") : own ? "Yo" : "El empleado";

/** Periodo en que se pagan: "#3", con el badge "Extemporánea" si el de la fecha ya estaba cerrado. */
export function OvertimePeriod({ overtime }: { overtime: Pick<IOvertime, "payPeriod"> }) {
  if (!overtime.payPeriod) return <span className="text-base-content/60">Sin periodo</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-1 whitespace-nowrap">
      #{overtime.payPeriod.number}
      {overtime.payPeriod.extemporaneous && <span className="badge badge-soft badge-warning badge-xs">Extemporánea</span>}
    </span>
  );
}

/** Avisos de la LFT (no bloquean). */
export function OvertimeWarnings({ overtime }: { overtime: Pick<IOvertime, "warnings"> }) {
  const texts = [overtime.warnings.overDailyLimit && OVER_DAILY_TEXT, overtime.warnings.overWeeklyTimes && OVER_WEEKLY_TEXT].filter(
    (text): text is string => !!text,
  );
  if (!texts.length) return null;
  return (
    <div role="alert" className="alert alert-warning alert-soft flex flex-col items-start gap-0.5 py-2 text-sm">
      {texts.map((text) => (
        <span key={text}>{text}</span>
      ))}
    </div>
  );
}

/**
 * Datos de las horas extras, avisos de la LFT, lo validado por RH, las casillas de firma, las acciones y el historial.
 * Portal y vista de RH. own: quien mira es el empleado. showMoney: vista de RH con permiso de ver el salario (el
 * portal nunca muestra dinero; ahí el back lo manda en null).
 */
export default function OvertimeDetail({
  overtime,
  timeZone,
  own,
  showMoney = false,
  actions,
  onClose,
}: {
  overtime: IOvertime;
  timeZone: string;
  own: boolean;
  showMoney?: boolean;
  actions?: ReactNode;
  onClose: () => void;
}) {
  const { validation } = overtime;
  return (
    <FormDialog title={`Horas extras · #${overtime.employee.employeeNumber} ${overtime.employee.name}`} onClose={onClose} wide>
      <div className="flex flex-col gap-4">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Item label="Estado">
            <IncidenceStatusBadge status={overtime.status} />
          </Item>
          <Item label="Fecha">{formatShortDate(overtime.date)}</Item>
          <Item label="Horas">{hoursText(overtime.hours)}</Item>
          <Item label="Capturó">{capturedByText(overtime, own)}</Item>
          <Item label="Periodo">
            <OvertimePeriod overtime={overtime} />
          </Item>
          <Item label="Total de la semana">{hoursText(overtime.weekHours)}</Item>
          <Item label="Departamento">{overtime.department?.name ?? "—"}</Item>
          <Item label="Motivo" wide>
            {overtime.reason}
          </Item>
        </dl>

        <OvertimeWarnings overtime={overtime} />

        <ConditionalRender cond={!!validation}>
          {validation && (
            <section className="rounded-box border-base-300 border p-3 text-sm">
              <p>
                <span className="font-semibold">Dobles:</span> {hoursText(validation.doubleHours)} ·{" "}
                <span className="font-semibold">Triples:</span> {hoursText(validation.tripleHours)}
              </p>
              <p className="text-base-content/60 text-xs">
                Validó {validation.validatedBy.name} · El checador registró {hoursText(validation.checkerHours)} fuera del horario
              </p>
              <ConditionalRender cond={showMoney}>
                {validation.dailyWage == null ? (
                  <p className="text-warning mt-1">Sin salario capturado</p>
                ) : (
                  <p className="mt-1">
                    Salario diario {moneyText(validation.dailyWage)} · Hora {moneyText(validation.hourlyRate)} · Doble{" "}
                    {moneyText(validation.doubleRate)} · Triple {moneyText(validation.tripleRate)} ·{" "}
                    <span className="font-semibold">Total {moneyText(validation.amount)}</span>
                  </p>
                )}
              </ConditionalRender>
            </section>
          )}
        </ConditionalRender>

        <section>
          <h3 className="mb-1 text-sm font-semibold">Firmas</h3>
          <SignatureSlots signatures={overtime.signatures} timeZone={timeZone} />
        </section>

        <ConditionalRender cond={!!actions}>
          <div className="flex flex-wrap justify-end gap-2">{actions}</div>
        </ConditionalRender>

        <IncidenceHistory history={overtime.history} signatures={overtime.signatures} timeZone={timeZone} createdLabel="Capturó y firmó" />
      </div>
    </FormDialog>
  );
}
