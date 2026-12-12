"use client";

import { Check, ListFilter, Search } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { usePendingNavigation } from "@/components/ui/navigation/PendingNavigation";
import type { FilterGroup } from "@/lib/listSearch";

/** Espera desde la última tecla antes de buscar. */
const DEBOUNCE_MS = 400;
/** Letras mínimas para buscar (con menos no se consulta; borrar todo sí regresa la lista completa). */
const MIN_SEARCH = 3;

// Buscador de las listas en tiempo real: filtra mientras se escribe (?search=, sin Enter), desde 3 letras y
// 400 ms después de la última tecla, para no consultar con cada letra. En qué campos busca
// lo decide el back de cada módulo (productos: SKU, nombre, marca, categoría y etiquetas); cada palabra debe
// aparecer en alguno. Con filterGroups muestra además el menú Filtros (Estatus, Tipo...).
export default function ListSearch({ filterGroups = [], placeholder = "BUSCAR..." }: { filterGroups?: FilterGroup[]; placeholder?: string }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // Mientras llega el resultado, la lista muestra su skeleton (PendingSwap) y la lupa un indicador
  const { pending, navigate: go } = usePendingNavigation();
  const urlSearch = searchParams.get("search") ?? "";
  const [text, setText] = useState(urlSearch);
  // El texto solo se iguala a la URL cuando ésta cambia POR FUERA (atrás/adelante, un enlace). Cuando cambia
  // porque este buscador lo pidió (requested), no se toca: el usuario pudo seguir escribiendo mientras llegaba
  // el resultado, y la URL se actualiza hasta que termina la navegación.
  const [lastUrl, setLastUrl] = useState(urlSearch);
  const [requested, setRequested] = useState<string | null>(null);
  if (urlSearch !== lastUrl) {
    setLastUrl(urlSearch);
    if (urlSearch !== requested) setText(urlSearch);
  }
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cualquier búsqueda o filtro nuevo regresa a la primera página. replace: no llena el historial con cada tecla
  const navigate = (params: URLSearchParams) => {
    params.delete("page");
    go(`${pathname}?${params.toString()}`, { replace: true });
  };

  const search = (value: string) => {
    const trimmed = value.trim().slice(0, 100);
    if (trimmed.length > 0 && trimmed.length < MIN_SEARCH) return;
    if (trimmed === urlSearch) return;
    const params = new URLSearchParams(searchParams.toString());
    if (trimmed) params.set("search", trimmed);
    else params.delete("search");
    setRequested(trimmed);
    navigate(params);
  };

  const onChange = (value: string) => {
    setText(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => search(value), DEBOUNCE_MS);
  };

  // Valor vigente del grupo: el de la URL o, sin él, el de por defecto
  const valueOf = (group: FilterGroup) => searchParams.get(group.key) ?? group.defaultValue ?? null;
  const toggleFilter = (group: FilterGroup, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    // Con valor por defecto, quitarlo deja "all" (si no, volvería el de por defecto)
    if (valueOf(group) === value) {
      if (group.defaultValue) params.set(group.key, "all");
      else params.delete(group.key);
    } else params.set(group.key, value);
    navigate(params);
    (document.activeElement as HTMLElement | null)?.blur();
  };
  const short = text.trim().length > 0 && text.trim().length < MIN_SEARCH;
  const activeFilters = filterGroups.filter((group) => valueOf(group) !== "all" && group.options.some((option) => option.value === valueOf(group)));

  return (
    <div className="flex min-w-48 flex-1 items-center gap-2">
      {filterGroups.length > 0 && (
        <div className="dropdown">
          <button
            type="button"
            tabIndex={0}
            className={`btn btn-sm ${activeFilters.length ? "btn-neutral" : "btn-ghost border-base-300"}`}
            aria-label="Filtros"
          >
            <ListFilter className="size-4" />
            <span className="hidden sm:inline">Filtros</span>
            {activeFilters.length > 0 && <span className="badge badge-xs">{activeFilters.length}</span>}
          </button>
          <div tabIndex={0} className="dropdown-content bg-base-100 rounded-box border-base-300 z-20 mt-1 w-52 border p-2 shadow">
            {filterGroups.map((group) => (
              <div key={group.key} className="mb-1 last:mb-0">
                <p className="text-base-content/60 px-2 py-1 text-xs font-semibold uppercase">{group.label}</p>
                <ul className="menu menu-sm w-full p-0">
                  {group.options.map((option) => {
                    const selected = valueOf(group) === option.value;
                    return (
                      <li key={option.value}>
                        <button type="button" onClick={() => toggleFilter(group, option.value)}>
                          <Check className={`size-4 ${selected ? "" : "invisible"}`} />
                          {option.label}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      <label className="input input-sm relative w-full flex-1 rounded-full" role="search">
        {pending ? (
          <span className="loading loading-spinner loading-xs opacity-60" aria-label="Buscando" />
        ) : (
          <Search className="size-4 opacity-60" aria-hidden="true" />
        )}
        <input
          name="search"
          type="search"
          // Sin el historial de búsquedas del navegador: sus sugerencias tapan los resultados en tiempo real
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          maxLength={100}
          placeholder={placeholder}
          value={text}
          onChange={(event) => onChange(event.target.value)}
          aria-describedby={short ? "list-search-hint" : undefined}
          onKeyDown={(event) => {
            // Enter busca de inmediato, sin esperar
            if (event.key === "Enter") {
              event.preventDefault();
              if (timer.current) clearTimeout(timer.current);
              search(text);
            }
          }}
        />
        {short && (
          <span id="list-search-hint" className="text-base-content/50 shrink-0 text-xs whitespace-nowrap">
            Escribe al menos {MIN_SEARCH} letras
          </span>
        )}
      </label>
    </div>
  );
}
