"use client";

import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { useState } from "react";
import StateMessage from "@/components/ui/StateMessage";
import { formatNumber, formatPercent, type IStatisticsDepartment } from "@/lib/adminEmployees/statistics";

type Column = {
  key: string;
  label: string;
  value: (row: IStatisticsDepartment) => number | string | null;
  text: (row: IStatisticsDepartment) => string;
};

const count = (key: string, label: string, value: (row: IStatisticsDepartment) => number): Column => ({
  key,
  label,
  value,
  text: (row) => formatNumber(value(row)),
});

const COLUMNS: Column[] = [
  { key: "name", label: "Departamento", value: (row) => row.name, text: (row) => row.name },
  count("headcount", "Empleados", (row) => row.headcount),
  {
    key: "attendanceRate",
    label: "Asistencia",
    value: (row) => row.attendance.attendanceRate,
    text: (row) => formatPercent(row.attendance.attendanceRate),
  },
  count("lates", "Retardos", (row) => row.attendance.lates),
  count("unjustifiedAbsences", "Faltas injustificadas", (row) => row.incidences.unjustifiedAbsences.count),
  count("lunchExcessMinutes", "Exceso de comida (min)", (row) => row.attendance.lunchExcessMinutes),
  count("terminations", "Bajas", (row) => row.terminations),
];

type Order = { key: string; direction: "asc" | "desc" };

function sortRows(rows: IStatisticsDepartment[], order: Order | null) {
  const column = COLUMNS.find((item) => item.key === order?.key);
  if (!order || !column) return rows;
  const sign = order.direction === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const [left, right] = [column.value(a), column.value(b)];
    // Sin dato, siempre al final
    if (left === null || right === null) return Number(left === null) - Number(right === null);
    if (typeof left === "string" || typeof right === "string") return sign * String(left).localeCompare(String(right), "es");
    return sign * (left - right);
  });
}

/** Totales por departamento. Vienen todos en la respuesta, así que se ordenan aquí: ascendente, descendente y como llegaron. */
export default function DepartmentsTable({ departments }: { departments: IStatisticsDepartment[] }) {
  const [order, setOrder] = useState<Order | null>(null);
  if (!departments.length) return <StateMessage message="Sin departamentos con datos en estas fechas." />;

  const cycle = (key: string) =>
    setOrder((current) =>
      current?.key !== key ? { key, direction: "asc" } : current.direction === "asc" ? { key, direction: "desc" } : null,
    );

  return (
    <div className="overflow-x-auto">
      <table className="table table-sm">
        <thead>
          <tr>
            {COLUMNS.map(({ key, label }, index) => {
              const direction = order?.key === key ? order.direction : null;
              const Icon = direction === "asc" ? ArrowUp : direction === "desc" ? ArrowDown : ArrowUpDown;
              return (
                <th key={key} aria-sort={direction === "asc" ? "ascending" : direction === "desc" ? "descending" : "none"}>
                  <button
                    type="button"
                    className={`hover:text-base-content inline-flex items-center gap-1 ${index ? "w-full justify-end" : ""} ${direction ? "text-base-content" : ""}`}
                    onClick={() => cycle(key)}
                    title={`Ordenar por ${label.toLowerCase()}`}
                  >
                    {label}
                    <Icon className={`size-3 ${direction ? "" : "opacity-30"}`} aria-hidden="true" />
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sortRows(departments, order).map((row) => (
            <tr key={row.id ?? "none"} className="hover:bg-base-200">
              {COLUMNS.map(({ key, text }, index) => (
                <td key={key} className={index ? "text-right tabular-nums" : "font-medium"}>
                  {text(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
