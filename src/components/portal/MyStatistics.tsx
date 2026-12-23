"use client";

import { useState } from "react";
import StatTile from "@/components/adminEmployees/statistics/StatTile";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import {
  formatMinutes,
  formatNumber,
  INCIDENCE_KEYS,
  INCIDENCE_LABELS,
  type IMyStatistics,
} from "@/lib/adminEmployees/statistics";

const GRID = "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5";

export function MyStatisticsSkeleton() {
  return (
    <div role="status" aria-label="Cargando tus estadísticas" className={GRID}>
      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((tile) => (
        <div key={tile} className="skeleton h-20" />
      ))}
    </div>
  );
}

/** Mis estadísticas en el inicio del portal: mis totales del año y del periodo de nómina de hoy. */
export default function MyStatistics({ data }: { data: IMyStatistics }) {
  const [tab, setTab] = useState<"year" | "period">("year");
  const { period } = data;
  const inPeriod = tab === "period" && !!period;
  const totals = inPeriod ? period : data.yearTotals;
  const { attendance, incidences } = totals;
  const tabs = [
    { id: "year" as const, label: "Este año" },
    ...(period ? [{ id: "period" as const, label: "Este periodo" }] : []),
  ];

  return (
    <>
      {!data.counted && (
        <div role="status" className="alert alert-info alert-soft mb-3 text-sm">
          Por ahora tus registros no se incluyen en los reportes de la empresa, por eso algunos números pueden ir en cero.
        </div>
      )}
      <div role="tablist" className="tabs tabs-border mb-3">
        {tabs.map(({ id, label }) => {
          const selected = id === (inPeriod ? "period" : "year");
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={selected}
              className={`tab ${selected ? "tab-active" : ""}`}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          );
        })}
      </div>
      <p className="text-base-content/70 mb-3 text-sm">
        Del {formatShortDate(totals.from)} al {formatShortDate(inPeriod ? period.endDate : totals.to)}
      </p>
      <dl className={GRID}>
        <StatTile label="Días trabajados" value={formatNumber(attendance.daysWorked)} />
        <StatTile label="Retardos" value={formatNumber(attendance.lates)} detail={formatMinutes(attendance.lateMinutes)} />
        <StatTile label="Exceso de comida" value={formatMinutes(attendance.lunchExcessMinutes)} />
        {INCIDENCE_KEYS.map((key) => (
          <StatTile
            key={key}
            // Las vacaciones se cuentan en días; las demás, en número de incidencias
            label={key === "vacations" ? "Vacaciones (días)" : INCIDENCE_LABELS[key]}
            value={formatNumber(key === "vacations" ? incidences.vacations.days : incidences[key].count)}
          />
        ))}
      </dl>
    </>
  );
}
