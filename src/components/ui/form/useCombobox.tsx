"use client";

import { Check, Plus } from "lucide-react";
import { useId, useState, type KeyboardEvent } from "react";

// Sin mayúsculas ni acentos: "electricas" encuentra "Eléctricas"
export const normalizeText = (text: string) =>
  text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export const sameText = (a: string, b: string) => normalizeText(a) === normalizeText(b);

type Item = { value: string; create: boolean };

type UseComboboxOptions = {
  options: string[];
  // Texto que se está escribiendo (filtra la lista)
  query: string;
  // Valor elegido (se marca con palomita)
  selected?: string | null;
  // Permite crear lo escrito cuando no existe
  allowCreate?: boolean;
  // Palabra antes de lo escrito cuando no está en la lista: Crear "X"
  createLabel?: string;
  onSelect: (value: string) => void;
  maxItems?: number;
};

/**
 * Lógica de una lista desplegable con búsqueda (base de FieldAutocomplete, FieldTags y, después, FieldMany2one):
 * filtra sin acentos, se navega con flechas, Enter elige, Escape cierra.
 */
export default function useCombobox({
  options,
  query,
  selected,
  allowCreate = true,
  createLabel = "Crear",
  onSelect,
  maxItems = 50,
}: UseComboboxOptions) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);

  const text = query.replace(/\s+/g, " ").trim();
  const search = normalizeText(text);
  const matches = options.filter((option) => normalizeText(option).includes(search)).slice(0, maxItems);
  const exists = options.some((option) => sameText(option, text));
  const items: Item[] = [
    ...matches.map((value) => ({ value, create: false })),
    ...(allowCreate && text && !exists ? [{ value: text, create: true }] : []),
  ];
  const active = Math.min(highlighted, Math.max(items.length - 1, 0));

  const choose = (item: Item | undefined) => {
    if (!item) return;
    onSelect(item.value);
    setOpen(false);
    setHighlighted(0);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) return setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      setHighlighted((active + step + items.length) % Math.max(items.length, 1));
    } else if (event.key === "Enter") {
      // Enter nunca envía el formulario desde este input
      event.preventDefault();
      if (open) choose(items[active]);
      else setOpen(true);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
    }
  };

  const inputProps = {
    role: "combobox" as const,
    "aria-expanded": open,
    "aria-controls": listId,
    "aria-autocomplete": "list" as const,
    "aria-activedescendant": open && items.length ? `${listId}-${active}` : undefined,
    onKeyDown,
  };

  const list =
    open && items.length > 0 ? (
      <ul
        id={listId}
        role="listbox"
        className="bg-base-100 border-base-300 rounded-box absolute top-full z-30 mt-1 max-h-60 w-full overflow-y-auto border p-1 shadow-lg"
      >
        {items.map((item, index) => (
          <li
            key={`${item.create}-${item.value}`}
            id={`${listId}-${index}`}
            role="option"
            aria-selected={index === active}
            // mousedown: elige antes de que el input pierda el foco y cierre la lista
            onMouseDown={(event) => {
              event.preventDefault();
              choose(item);
            }}
            onMouseEnter={() => setHighlighted(index)}
            className={`flex cursor-pointer items-center gap-2 rounded-field px-3 py-2 text-sm ${index === active ? "bg-base-200" : ""}`}
          >
            {item.create ? (
              <>
                <Plus className="size-4 shrink-0 opacity-60" />
                <span>
                  {createLabel} <strong>&quot;{item.value}&quot;</strong>
                </span>
              </>
            ) : (
              <>
                <span className="min-w-0 flex-1 break-words">{item.value}</span>
                {selected && sameText(selected, item.value) && <Check className="size-4 shrink-0" />}
              </>
            )}
          </li>
        ))}
      </ul>
    ) : null;

  return { open, setOpen, setHighlighted, inputProps, list };
}
