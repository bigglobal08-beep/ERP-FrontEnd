"use client";

import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { INCIDENCE_STATUS_OPTIONS } from "@/lib/adminEmployees/permits";
import { usePermitFilterUpdate } from "./PermitFilters";

/**
 * Rango de fechas (vacaciones que tocan el rango) y estado. leading: filtros que van primero (el buscador de empleado);
 * children: filtros extra después de las fechas (departamento). Mismo comportamiento que los filtros de Permisos.
 */
export default function VacationFilters({ leading, children }: { leading?: ReactNode; children?: ReactNode }) {
  const searchParams = useSearchParams();
  const update = usePermitFilterUpdate();
  const from = searchParams.get("from") ?? "";
  const to = searchParams.get("to") ?? "";

  return (
    <div className="mb-3 flex flex-wrap items-end gap-2">
      {leading}
      <label className="flex flex-col gap-1 text-xs">
        Desde
        <input
          type="date"
          className="input input-sm w-40"
          value={from}
          max={to || undefined}
          onChange={(event) => update({ from: event.target.value })}
        />
      </label>
      <label className="flex flex-col gap-1 text-xs">
        Hasta
        <input
          type="date"
          className="input input-sm w-40"
          value={to}
          min={from || undefined}
          onChange={(event) => update({ to: event.target.value })}
        />
      </label>
      {children}
      <select
        aria-label="Filtrar por estado"
        className="select select-sm w-40"
        value={searchParams.get("status") ?? ""}
        onChange={(event) => update({ status: event.target.value })}
      >
        <option value="">Estado: todos</option>
        {INCIDENCE_STATUS_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
