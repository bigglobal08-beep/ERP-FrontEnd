"use client";

import { useState } from "react";

type SelectionState = { key: string; ids: Set<string>; allMatching: boolean };

// Selección de registros de una lista con checks. Se limpia sola al cambiar de página o de filtros (resetKey),
// como en Odoo. allMatching = "todos los que cumplen el filtro", no solo los de la página.
export default function useListSelection(pageIds: string[], total: number, resetKey: string) {
  const [state, setState] = useState<SelectionState>({ key: resetKey, ids: new Set(), allMatching: false });
  // Otra página u otros filtros: se empieza sin selección (sin efecto, derivado en el render)
  const current = state.key === resetKey ? state : { key: resetKey, ids: new Set<string>(), allMatching: false };

  const selectedOnPage = pageIds.filter((id) => current.ids.has(id)).length;
  const allOnPage = pageIds.length > 0 && selectedOnPage === pageIds.length;

  const set = (ids: Set<string>, allMatching = false) => setState({ key: resetKey, ids, allMatching });

  return {
    ids: [...current.ids],
    allMatching: current.allMatching,
    count: current.allMatching ? total : current.ids.size,
    total,
    allOnPage,
    someOnPage: selectedOnPage > 0 && !allOnPage,
    isSelected: (id: string) => current.ids.has(id),
    toggle: (id: string) => {
      const ids = new Set(current.ids);
      if (ids.has(id)) ids.delete(id);
      else ids.add(id);
      set(ids);
    },
    togglePage: () => set(allOnPage ? new Set() : new Set(pageIds)),
    selectAllMatching: () => set(new Set(pageIds), true),
    clear: () => set(new Set()),
    // Saca algunos de la selección (ej. los que bloquean una acción)
    deselect: (ids: string[]) => set(new Set([...current.ids].filter((id) => !ids.includes(id)))),
  };
}

export type ListSelection = ReturnType<typeof useListSelection>;
