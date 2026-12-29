"use client";

import type { ReactNode } from "react";
import { usePermitFilterUpdate } from "@/components/portal/PermitFilters";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import { periodLabel, type IPrepayrollPeriod } from "@/lib/adminEmployees/prepayroll";

/**
 * Año y periodo de nómina en la URL (?year, ?periodId). Lo usan Prenómina, Bonos y Vales de despensa; children: los badges
 * de cada pantalla junto al selector.
 */
export default function PeriodPicker({
  periods,
  year,
  period,
  children,
}: {
  periods: IPrepayrollPeriod[];
  year: number;
  period: IPrepayrollPeriod | null;
  children?: ReactNode;
}) {
  const update = usePermitFilterUpdate();
  const years = [year - 1, year, year + 1];
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <select
        aria-label="Año"
        className="select select-sm w-24"
        value={year}
        // Otro año: el periodo elegido ya no aplica (se abre el actual o el primero abierto)
        onChange={(event) => update({ year: event.target.value, periodId: "" })}
      >
        {years.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      {periods.length > 0 && (
        <select
          aria-label="Periodo de nómina"
          className="select select-sm w-full sm:w-96"
          value={period?.id ?? ""}
          onChange={(event) => update({ periodId: event.target.value })}
        >
          {periods.map((option) => (
            <option key={option.id} value={option.id}>
              {periodLabel(option, formatShortDate)} · {option.status === "closed" ? "Cerrada" : "Abierta"}
              {option.isCurrent ? " · Actual" : ""}
            </option>
          ))}
        </select>
      )}
      {children}
    </div>
  );
}
