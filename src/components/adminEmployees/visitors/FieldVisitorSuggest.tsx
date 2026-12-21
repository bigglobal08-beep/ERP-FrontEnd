"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useController, type FieldPath, type FieldValues } from "react-hook-form";
import { fetchVisitorSuggestions } from "@/app/actions/visitors-actions";
import FieldWrapper from "@/components/ui/form/FieldWrapper";
import type { IVisitorSuggestion } from "@/lib/adminEmployees/visitors";

// Espera a que se deje de escribir antes de pedir sugerencias
const SUGGEST_DELAY_MS = 250;

/**
 * Texto libre con sugerencias de visitas anteriores (nombres con su última empresa, o empresas; del back, sin
 * importar acentos). Elegir una copia el texto; onPick recibe la sugerencia completa (ej. para llenar la empresa).
 */
export default function FieldVisitorSuggest<TFieldValues extends FieldValues>({
  name,
  field,
  label,
  placeholder,
  maxLength,
  onPick,
}: {
  name: FieldPath<TFieldValues>;
  field: "name" | "company";
  label: string;
  placeholder?: string;
  maxLength?: number;
  onPick?: (suggestion: IVisitorSuggestion) => void;
}) {
  const listId = useId();
  const {
    field: { value, onChange, onBlur, ref },
    fieldState: { error },
  } = useController<TFieldValues>({ name });
  const [suggestions, setSuggestions] = useState<IVisitorSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  // Último texto pedido: si llega una respuesta vieja se ignora
  const lastQuery = useRef("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const textOf = (suggestion: IVisitorSuggestion) => (field === "name" ? (suggestion.name ?? "") : suggestion.company);
  const items = suggestions.filter((suggestion) => textOf(suggestion));
  const active = Math.min(highlighted, Math.max(items.length - 1, 0));

  const search = (text: string) => {
    clearTimeout(timer.current);
    const query = text.trim();
    lastQuery.current = query;
    if (!query) {
      setSuggestions([]);
      return;
    }
    timer.current = setTimeout(async () => {
      const res = await fetchVisitorSuggestions(field, query);
      // Sin sugerencias si falla: el campo sigue siendo texto libre
      if (lastQuery.current === query) setSuggestions(res.success ? (res.data ?? []) : []);
    }, SUGGEST_DELAY_MS);
  };

  const choose = (suggestion: IVisitorSuggestion | undefined) => {
    if (!suggestion) return;
    onChange(textOf(suggestion));
    onPick?.(suggestion);
    setOpen(false);
    setSuggestions([]);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!open || !items.length) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setHighlighted((active + step + items.length) % items.length);
    } else if (event.key === "Enter") {
      // Enter elige la sugerencia en lugar de enviar el formulario
      event.preventDefault();
      choose(items[active]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
    }
  };

  const showList = open && items.length > 0;

  return (
    <FieldWrapper name={name} label={label} error={error?.message}>
      <div className="relative">
        <input
          ref={ref}
          name={name}
          type="text"
          autoComplete="off"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList ? `${listId}-${active}` : undefined}
          maxLength={maxLength}
          placeholder={placeholder}
          aria-invalid={!!error}
          className={`input w-full ${error ? "input-error" : ""}`}
          value={value ?? ""}
          onKeyDown={onKeyDown}
          onChange={(event) => {
            onChange(event.target.value);
            search(event.target.value);
            setHighlighted(0);
            setOpen(true);
          }}
          onBlur={() => {
            setOpen(false);
            onBlur();
          }}
        />
        {showList && (
          <ul
            id={listId}
            role="listbox"
            className="bg-base-100 border-base-300 rounded-box absolute top-full z-30 mt-1 max-h-60 w-full overflow-y-auto border p-1 shadow-lg"
          >
            {items.map((suggestion, index) => (
              <li
                key={`${suggestion.name ?? ""}-${suggestion.company}-${index}`}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                // mousedown: elige antes de que el input pierda el foco y cierre la lista
                onMouseDown={(event) => {
                  event.preventDefault();
                  choose(suggestion);
                }}
                onMouseEnter={() => setHighlighted(index)}
                className={`rounded-field cursor-pointer px-3 py-2 text-sm ${index === active ? "bg-base-200" : ""}`}
              >
                <span className="block break-words">{textOf(suggestion)}</span>
                {field === "name" && <span className="text-base-content/60 block text-xs break-words">{suggestion.company}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </FieldWrapper>
  );
}
