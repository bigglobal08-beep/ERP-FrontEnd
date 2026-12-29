"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { pesos, quantityText } from "@/lib/adminEmployees/benefits";
import { businessWeekday, formatShortDate } from "@/lib/adminEmployees/interface";
import { PREPAYROLL_SOURCE_LABELS } from "@/lib/adminEmployees/prepayroll";
import type { IVoucherDay, IVoucherReport, IVoucherRow, IVouchersView, VoucherDayStatus } from "@/lib/adminEmployees/vouchers";

export const MissingUidBadge = () => <span className="badge badge-sm badge-warning whitespace-nowrap">Falta de registro</span>;

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section>
      <h4 className="font-semibold">{title}</h4>
      {note && <p className="text-base-content/60 text-xs">{note}</p>}
      <div className="mt-2">{children}</div>
    </section>
  );
}

/** Días con lo que vale cada uno. amount null = sin monto (vales por periodo). */
function DayList({ days, amount }: { days: IVoucherDay[]; amount: number | null }) {
  return (
    <ul className="grid gap-x-6 text-sm sm:grid-cols-2">
      {days.map((day) => (
        <li key={day.date} className="border-base-200 flex justify-between gap-3 border-b py-1">
          <span>
            {formatShortDate(day.date)} <span className="text-base-content/60">{businessWeekday(day.date)}</span>
          </span>
          {amount !== null && <span className="tabular-nums">{pesos(amount)}</span>}
        </li>
      ))}
    </ul>
  );
}

function Details({ row }: { row: IVoucherRow }) {
  if (!row.details.length) return <p className="text-base-content/60 text-sm">Sin descuentos en este periodo.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="table table-xs">
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Motivo</th>
            <th>Clave</th>
            <th className="text-right">Cantidad</th>
            <th className="text-right">Monto</th>
          </tr>
        </thead>
        <tbody>
          {row.details.map((detail) => (
            <tr key={detail.key}>
              <td className="whitespace-nowrap">{formatShortDate(detail.incidenceDate)}</td>
              <td>
                {PREPAYROLL_SOURCE_LABELS[detail.source] ?? detail.source}
                {detail.adjustment && <span className="badge badge-xs badge-secondary ml-2">Ajuste</span>}
              </td>
              <td className="font-mono">{detail.code}</td>
              <td className="text-right whitespace-nowrap tabular-nums">{quantityText(detail.unit, detail.quantity)}</td>
              <td className="text-right tabular-nums">−{pesos(detail.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Detalle de los vales de un empleado en un panel lateral (mismo patrón que el historial de salario). */
export default function VoucherPanel({
  row,
  report,
  period,
  onClose,
}: {
  row: IVoucherRow;
  report: IVoucherReport;
  period: IVouchersView["period"];
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const { employee } = row;
  const daysOf = (status: VoucherDayStatus) => row.days?.filter((day) => day.status === status) ?? [];
  const [paid, advance, notCounted] = [daysOf("paid"), daysOf("advance"), daysOf("notCounted")];
  // Con monto fijo por periodo, un día no tiene precio propio
  const dayAmount = report.basis === "day" ? row.dayAmount : null;
  const cards = [
    { label: "Monto bruto", value: pesos(row.base) },
    { label: "Descuentos", value: row.discountAmount ? `−${pesos(row.discountAmount)}` : pesos(0) },
    ...(row.notCountedDays ? [{ label: "Días sin participar", value: `−${pesos(row.notCountedAmount)}` }] : []),
    ...(row.adjustmentAmount ? [{ label: "Ajuste de periodos anteriores", value: `−${pesos(row.adjustmentAmount)}` }] : []),
  ];

  return (
    <dialog ref={ref} className="modal modal-end" aria-label={`Vales de ${employee.name}`} onClose={onClose}>
      <div className="modal-box flex h-full max-h-none w-full max-w-xl flex-col rounded-none p-0">
        <div className="border-base-200 flex items-start justify-between gap-2 border-b p-4">
          <div className="min-w-0">
            <h3 className="text-lg font-semibold break-words">
              #{employee.employeeNumber} {employee.name}
              {row.special && <span className="badge badge-sm badge-info ml-2 align-middle whitespace-nowrap">Monto especial</span>}
            </h3>
            <p className="text-base-content/70 text-sm">
              Periodo {period.number} de {period.year} · del {formatShortDate(period.startDate)} al {formatShortDate(period.endDate)}
            </p>
            {!report.uidHidden && (
              <p className="mt-1 text-sm">
                UID de vales: {row.voucherUid ? <span className="font-mono break-all">{row.voucherUid}</span> : <MissingUidBadge />}
              </p>
            )}
          </div>
          <button type="button" aria-label="Cerrar" className="btn btn-ghost btn-sm btn-circle" onClick={onClose}>
            <X className="size-4" />
          </button>
        </div>
        <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-4">
          <dl className="grid grid-cols-2 gap-2">
            {cards.map((card) => (
              <div key={card.label} className="border-base-300 rounded-box border p-3">
                <dt className="text-base-content/70 text-xs">{card.label}</dt>
                <dd className="font-semibold tabular-nums">{card.value}</dd>
              </div>
            ))}
            <div className="border-primary rounded-box col-span-2 border p-3">
              <dt className="text-base-content/70 text-xs">Total a pagar</dt>
              <dd className="text-xl font-bold tabular-nums">{pesos(row.total)}</dd>
            </div>
          </dl>
          <Section title="Detalle de descuentos">
            <Details row={row} />
          </Section>
          {!row.days ? (
            <p className="text-base-content/60 text-sm">Este periodo se cerró antes de que existiera el detalle por día.</p>
          ) : (
            <>
              {advance.length > 0 && (
                <Section title={`Días pagados por adelantado (${advance.length})`} note="Todavía no pasan. Si hay una falta, se descuenta en un periodo posterior.">
                  <DayList days={advance} amount={dayAmount} />
                </Section>
              )}
              {paid.length > 0 && (
                <Section title={`Días pagados (${paid.length})`}>
                  <DayList days={paid} amount={dayAmount} />
                </Section>
              )}
              {notCounted.length > 0 && (
                <Section title={`Días sin participar (${notCounted.length})`} note="No estaba dado de alta o no participaba en los cálculos.">
                  <DayList days={notCounted} amount={null} />
                </Section>
              )}
            </>
          )}
        </div>
      </div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">Cerrar</button>
      </form>
    </dialog>
  );
}
