"use client";

import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import ListSearch from "@/components/ui/list/ListSearch";
import { usePendingNavigation } from "@/components/ui/navigation/PendingNavigation";
import type { IEmployeeFormOptions } from "@/lib/adminEmployees/interface";

// Piezas de las pantallas que cambian algo a varios empleados a la vez (Salarios, Participación en reportes):
// filtros como los de Empleados, los filtros actuales para mandarlos como `filter` y la barra fija de la selección

/** Cambia parámetros de la URL; cualquiera regresa a la primera página. reset = empieza sin los demás. */
export function useUpdateParams() {
  const { navigate } = usePendingNavigation();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return (changes: Record<string, string>, reset = false) => {
    const params = new URLSearchParams(reset ? "" : searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.delete("page");
    navigate(`${pathname}?${params.toString()}`);
  };
}

/** Los filtros de la URL que se mandan como `filter` con "Seleccionar los N del filtro". */
export function useSelectionFilter<K extends string>(keys: readonly K[]): Partial<Record<K, string>> {
  const searchParams = useSearchParams();
  const filter: Partial<Record<K, string>> = {};
  for (const key of keys) {
    const value = searchParams.get(key);
    if (value) filter[key] = value;
  }
  return filter;
}

/**
 * Buscador (primero), departamento, puesto (del departamento) y sucursal (solo con el módulo), como en Empleados.
 * children: filtros propios de la pantalla, al final.
 */
export function EmployeeSelectionFilters({
  options,
  withBranches,
  children,
}: {
  options: IEmployeeFormOptions;
  withBranches: boolean;
  children?: ReactNode;
}) {
  const update = useUpdateParams();
  const searchParams = useSearchParams();
  const departmentId = searchParams.get("departmentId") ?? "";
  const positions = options.positions.filter((position) => !departmentId || position.departmentId === departmentId);
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <ListSearch placeholder="Buscar por nombre, número, CURP, RFC o correo..." />
      <select
        aria-label="Filtrar por departamento"
        className="select select-sm w-44"
        value={departmentId}
        // El puesto depende del departamento: se limpia al cambiarlo
        onChange={(event) => update({ departmentId: event.target.value, positionId: "" })}
      >
        <option value="">Departamento: todos</option>
        {options.departments.map((department) => (
          <option key={department.id} value={department.id}>
            {department.name}
          </option>
        ))}
      </select>
      <select
        aria-label="Filtrar por puesto"
        className="select select-sm w-40"
        value={searchParams.get("positionId") ?? ""}
        onChange={(event) => update({ positionId: event.target.value })}
      >
        <option value="">Puesto: todos</option>
        {positions.map((position) => (
          <option key={position.id} value={position.id}>
            {position.name}
          </option>
        ))}
      </select>
      {withBranches && options.branches.length > 0 && (
        <select
          aria-label="Filtrar por sucursal"
          className="select select-sm w-40"
          value={searchParams.get("branchId") ?? ""}
          onChange={(event) => update({ branchId: event.target.value })}
        >
          <option value="">Sucursal: todas</option>
          {options.branches.map((branch) => (
            <option key={branch.id} value={branch.id}>
              {branch.name}
            </option>
          ))}
        </select>
      )}
      {children}
    </div>
  );
}

/** Barra fija abajo mientras hay selección: "N seleccionados", quitar selección y las acciones (children). */
export function SelectionFooter({ count, onClear, children }: { count: number; onClear: () => void; children: ReactNode }) {
  if (!count) return null;
  return (
    <div className="border-base-300 bg-base-100 rounded-box sticky bottom-0 z-10 mt-3 flex flex-wrap items-center justify-between gap-2 border p-3 shadow-md">
      <span className="text-sm font-medium">{count === 1 ? "1 seleccionado" : `${count} seleccionados`}</span>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onClear}>
          Quitar selección
        </button>
        {children}
      </div>
    </div>
  );
}
