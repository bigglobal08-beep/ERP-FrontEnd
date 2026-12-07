"use client";

import type { ListSelection } from "./useListSelection";

// Aviso sobre la tabla cuando hay registros seleccionados. Si está marcada toda la página y hay más resultados,
// ofrece seleccionar todos los que cumplen el filtro (las acciones se aplican a todos, no solo a la página).
export default function SelectionBar({ selection, noun = "registros" }: { selection: ListSelection; noun?: string }) {
  if (!selection.count) return null;
  const morePages = selection.total > selection.ids.length;

  return (
    <div className="bg-base-200 rounded-box mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
      <span className="font-medium">
        {selection.allMatching ? `Los ${selection.total} ${noun} que cumplen el filtro están seleccionados` : `${selection.count} seleccionados`}
      </span>
      {selection.allOnPage && morePages && !selection.allMatching && (
        <button type="button" className="link link-primary" onClick={selection.selectAllMatching}>
          Seleccionar los {selection.total} que cumplen el filtro
        </button>
      )}
      <button type="button" className="link" onClick={selection.clear}>
        Quitar selección
      </button>
    </div>
  );
}
