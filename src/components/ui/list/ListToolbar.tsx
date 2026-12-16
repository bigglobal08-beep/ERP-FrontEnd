"use client";

import { LayoutGrid, List, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { usePendingNavigation } from "@/components/ui/navigation/PendingNavigation";
import type { ReactNode } from "react";
import type { FilterGroup } from "@/lib/listSearch";
import ListSearch from "./ListSearch";
import ConditionalRender from "../ConditionalRender";

type ListToolbarProps = {
  createHref?: string;
  createLabel?: string;
  // Solo empresas tiene vista de tarjetas y de tabla
  showViewToggle?: boolean;
  // Botones extra antes de "Nuevo" (ej. el menú de acciones)
  actions?: ReactNode;
  // Menú Filtros (Estatus, Tipo...). Sin esto: selector simple de estatus
  filterGroups?: FilterGroup[];
  // Texto del buscador, ej. "Buscar por SKU, nombre, marca..."
  searchPlaceholder?: string;
};

export default function ListToolbar({
  createHref,
  createLabel = "Nueva",
  showViewToggle = false,
  actions,
  filterGroups,
  searchPlaceholder,
}: ListToolbarProps) {
  const { navigate } = usePendingNavigation();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const view = searchParams.get("view") === "table" ? "table" : "cards";

  // Cualquier filtro nuevo regresa a la primera página
  const update = (changes: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.delete("page");
    navigate(`${pathname}?${params.toString()}`);
  };

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      {/* El buscador de texto siempre va primero */}
      <ListSearch filterGroups={filterGroups} placeholder={searchPlaceholder} />

      <ConditionalRender cond={showViewToggle}>
        <div className="join">
          <button
            type="button"
            aria-label="Ver como tarjetas"
            aria-pressed={view === "cards"}
            className={`btn btn-sm btn-square join-item ${view === "cards" ? "btn-active" : ""}`}
            onClick={() => update({ view: "cards" })}
          >
            <LayoutGrid className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Ver como tabla"
            aria-pressed={view === "table"}
            className={`btn btn-sm btn-square join-item ${view === "table" ? "btn-active" : ""}`}
            onClick={() => update({ view: "table" })}
          >
            <List className="size-4" />
          </button>
        </div>
      </ConditionalRender>

      {filterGroups ? null : (
        <select
          aria-label="Filtrar por estatus"
          className="select select-sm w-32"
          value={searchParams.get("active") ?? ""}
          onChange={(e) => update({ active: e.target.value })}
        >
          <option value="">Todos</option>
          <option value="true">Activos</option>
          <option value="false">Inactivos</option>
        </select>
      )}

      {actions}

      <ConditionalRender cond={!!createHref}>
        <Link href={createHref ?? "#"} className="btn btn-neutral btn-sm" aria-label={createLabel}>
          <span className="hidden sm:inline">{createLabel}</span>
          <Plus className="size-4" />
        </Link>
      </ConditionalRender>
    </div>
  );
}
