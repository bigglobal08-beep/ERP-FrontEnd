"use client";

import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { usePendingNavigation } from "@/components/ui/navigation/PendingNavigation";
import { INCIDENCE_STATUS_OPTIONS, PERMIT_MODE_OPTIONS } from "@/lib/adminEmployees/permits";

/** Cambia los parámetros de la URL y regresa a la página 1 (la vista server vuelve a pedir la lista). */
export function usePermitFilterUpdate() {
  const { navigate } = usePendingNavigation();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return (changes: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.delete("page");
    params.delete("open");
    navigate(`${pathname}?${params.toString()}`);
  };
}

/** Quita ?open de la URL sin volver a pedir la página (al cerrar el permiso que se abrió desde la campana). */
export function dropOpenParam() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has("open")) return;
  url.searchParams.delete("open");
  window.history.replaceState(null, "", url);
}

/**
 * Rango de fechas (permisos que tocan el rango), tipo, modo y estado. leading: filtros que van primero (el buscador
 * de empleado); children: filtros extra después de las fechas (departamento).
 */
export default function PermitFilters({
  types,
  leading,
  children,
}: {
  types: { id: string; name: string }[];
  leading?: ReactNode;
  children?: ReactNode;
}) {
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
      {types.length > 0 && (
        <select
          aria-label="Filtrar por tipo"
          className="select select-sm w-44"
          value={searchParams.get("typeId") ?? ""}
          onChange={(event) => update({ typeId: event.target.value })}
        >
          <option value="">Tipo: todos</option>
          {types.map((type) => (
            <option key={type.id} value={type.id}>
              {type.name}
            </option>
          ))}
        </select>
      )}
      <select
        aria-label="Filtrar por modo"
        className="select select-sm w-36"
        value={searchParams.get("mode") ?? ""}
        onChange={(event) => update({ mode: event.target.value })}
      >
        <option value="">Modo: todos</option>
        {PERMIT_MODE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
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
