"use client";

import { Palmtree, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FormDialog from "@/components/ui/modal/FormDialog";
import { daysText, fullDate, type IVacationBalance, type IVacationMovement } from "@/lib/adminEmployees/vacations";

/** "Tienes N días disponibles", el siguiente aniversario y lo que debe adelantado. Portal y vista de RH. */
export function VacationBalanceSummary({ balance, own = true }: { balance: IVacationBalance; own?: boolean }) {
  const { next } = balance;
  return (
    <div className="flex flex-col gap-1">
      <p className="text-2xl font-semibold">
        {own ? "Tienes" : "Tiene"} {daysText(balance.available)} disponibles
      </p>
      <p className="text-base-content/70 text-sm">
        El {fullDate(next.earnedOn)} {own ? "cumples" : "cumple"} {next.number} {next.number === 1 ? "año" : "años"} y{" "}
        {own ? "ganas" : "gana"} {daysText(next.days)}
      </p>
      <ConditionalRender cond={balance.advanced > 0}>
        <p className="text-warning text-sm font-medium">
          {own ? "Debes" : "Debe"} {daysText(balance.advanced)} adelantados
        </p>
      </ConditionalRender>
    </div>
  );
}

/** Badges de un movimiento: Pendiente, Adelantados: N, Cortesía o Ajuste de RH. */
function MovementBadges({ movement }: { movement: IVacationMovement }) {
  return (
    <span className="inline-flex flex-wrap gap-1">
      {movement.kind === "vacation" && movement.status === "pending" && <span className="badge badge-soft badge-warning badge-xs">Pendiente</span>}
      {movement.advanceDays > 0 && <span className="badge badge-soft badge-info badge-xs whitespace-nowrap">Adelantados: {movement.advanceDays}</span>}
      {movement.courtesy && <span className="badge badge-soft badge-success badge-xs">Cortesía</span>}
      {movement.kind === "adjustment" && <span className="badge badge-soft badge-neutral badge-xs whitespace-nowrap">Ajuste de RH</span>}
    </span>
  );
}

/**
 * Pestañas Periodos y Movimientos del saldo. onDeleteAdjustment (vista de RH con permiso de eliminar) agrega el botón
 * "Eliminar" a los ajustes.
 */
export function VacationBalanceTabs({
  balance,
  onDeleteAdjustment,
}: {
  balance: IVacationBalance;
  onDeleteAdjustment?: (movement: IVacationMovement) => void;
}) {
  const [tab, setTab] = useState<"periods" | "movements">("periods");
  const movements = [...balance.movements].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="flex flex-col gap-2">
      <div role="tablist" className="tabs tabs-border tabs-sm">
        <button type="button" role="tab" className={`tab ${tab === "periods" ? "tab-active" : ""}`} onClick={() => setTab("periods")}>
          Periodos
        </button>
        <button type="button" role="tab" className={`tab ${tab === "movements" ? "tab-active" : ""}`} onClick={() => setTab("movements")}>
          Movimientos ({balance.movements.length})
        </button>
      </div>

      {tab === "periods" ? (
        !balance.periods.length ? (
          <p className="text-base-content/60 py-4 text-center text-sm">Todavía no hay periodos.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th className="text-right">Aniversario</th>
                  <th>Desde</th>
                  <th>Hasta</th>
                  <th className="text-right">Días</th>
                  <th className="text-right">Tomados</th>
                  <th className="text-right">Quedan</th>
                </tr>
              </thead>
              <tbody>
                {balance.periods.map((period) => (
                  <tr key={period.number} className={period.earned ? "" : "opacity-60"}>
                    <td className="text-right tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        {!period.earned && <span className="badge badge-ghost badge-xs whitespace-nowrap">Por ganar</span>}
                        {period.number}
                      </span>
                    </td>
                    <td className="whitespace-nowrap">{fullDate(period.earnedOn)}</td>
                    <td className="whitespace-nowrap">{fullDate(period.until)}</td>
                    <td className="text-right tabular-nums">{period.days}</td>
                    <td className="text-right tabular-nums">{period.taken}</td>
                    <td className="text-right font-medium tabular-nums">{period.remaining}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : !movements.length ? (
        <div className="text-base-content/60 flex flex-col items-center gap-2 py-6 text-sm">
          <Palmtree className="size-6" aria-hidden="true" />
          Sin movimientos.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Concepto</th>
                <th className="text-right">Días</th>
                {onDeleteAdjustment && <th className="w-10" />}
              </tr>
            </thead>
            <tbody>
              {movements.map((movement) => (
                <tr key={`${movement.kind}-${movement.refId}-${movement.date}`}>
                  <td className="whitespace-nowrap">{fullDate(movement.date)}</td>
                  <td>
                    <span className="block break-words">{movement.label}</span>
                    <MovementBadges movement={movement} />
                  </td>
                  <td className="text-right tabular-nums">{movement.days}</td>
                  {onDeleteAdjustment && (
                    <td>
                      {movement.kind === "adjustment" && (
                        <button
                          type="button"
                          aria-label="Eliminar ajuste"
                          title="Eliminar ajuste"
                          className="btn btn-ghost btn-xs btn-square text-error"
                          onClick={() => onDeleteAdjustment(movement)}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** Tarjeta de saldo del portal: el resumen y "Ver detalle" con los periodos y los movimientos. */
export default function VacationBalanceCard({ balance, error, children }: { balance: IVacationBalance | null; error: string | null; children?: ReactNode }) {
  const [detail, setDetail] = useState(false);

  return (
    <section className="card card-border bg-base-100 mb-4">
      <div className="card-body flex-row flex-wrap items-center justify-between gap-3 p-4">
        {error || !balance ? (
          <p className="text-error text-sm">{error ?? "No se pudo obtener tu saldo."}</p>
        ) : (
          <>
            <VacationBalanceSummary balance={balance} />
            <div className="flex flex-wrap gap-2">
              {children}
              <button type="button" className="btn btn-sm" onClick={() => setDetail(true)}>
                Ver detalle
              </button>
            </div>
          </>
        )}
      </div>
      {detail && balance && (
        <FormDialog title="Mi saldo de vacaciones" onClose={() => setDetail(false)} wide>
          <VacationBalanceTabs balance={balance} />
        </FormDialog>
      )}
    </section>
  );
}
