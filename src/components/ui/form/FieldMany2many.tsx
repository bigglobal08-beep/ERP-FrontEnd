"use client";

import { X } from "lucide-react";
import { useId, useState, type KeyboardEvent } from "react";
import {
  useController,
  type FieldPath,
  type FieldValues,
  type RegisterOptions,
} from "react-hook-form";
import type { Many2oneOption } from "./FieldMany2one";
import FieldWrapper, { type FieldDirection } from "./FieldWrapper";
import { useFormEditing } from "./formEditing";
import { normalizeText } from "./useCombobox";

type FieldMany2manyProps<TFieldValues extends FieldValues> = {
  name: FieldPath<TFieldValues>;
  // Registros elegibles (value = id). Los ya elegidos que no estén aquí se muestran con su id
  options: Many2oneOption[];
  label?: string;
  direction?: FieldDirection;
  hint?: string;
  placeholder?: string;
  max?: number;
  emptyText?: string;
  rules?: RegisterOptions<TFieldValues>;
};

/**
 * Selector many2many: guarda una lista de ids (string[]). Cada registro elegido es un chip con X; se agregan
 * desde una lista desplegable que filtra mientras escribes (sin acentos) y se maneja con flechas, Enter y Escape.
 * Retroceso con el texto vacío quita el último. En solo lectura (FormLayout readMode) solo muestra los chips.
 */
export default function FieldMany2many<TFieldValues extends FieldValues = FieldValues>({
  name,
  options,
  label,
  direction,
  hint,
  placeholder = "Agregar...",
  max = 50,
  emptyText = "Ninguno",
  rules,
}: FieldMany2manyProps<TFieldValues>) {
  const listId = useId();
  const { editing } = useFormEditing();
  const {
    field: { value, onChange, onBlur, ref },
    fieldState: { error },
  } = useController<TFieldValues>({ name, rules });
  const ids: string[] = Array.isArray(value) ? value : [];

  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);

  const byId = new Map(options.map((option) => [option.value, option]));
  const search = normalizeText(text);
  const items = options.filter(
    (option) => !ids.includes(option.value) && normalizeText(`${option.label} ${option.hint ?? ""}`).includes(search),
  );
  const active = Math.min(highlighted, Math.max(items.length - 1, 0));

  const add = (option: Many2oneOption | undefined) => {
    if (!option || ids.length >= max) return;
    onChange([...ids, option.value]);
    setText("");
    setHighlighted(0);
  };
  const remove = (id: string) => onChange(ids.filter((item) => item !== id));

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) return setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      setHighlighted((active + step + items.length) % Math.max(items.length, 1));
    } else if (event.key === "Enter") {
      // Enter nunca envía el formulario desde este input
      event.preventDefault();
      if (open) add(items[active]);
      else setOpen(true);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
    } else if (event.key === "Backspace" && !text && ids.length) {
      remove(ids[ids.length - 1]);
    }
  };

  return (
    <FieldWrapper name={name} label={label} hint={hint} error={error?.message} direction={direction}>
      <div className="relative">
        <div className={`input h-auto min-h-10 w-full flex-wrap gap-1 py-1.5 ${error ? "input-error" : ""}`} aria-invalid={!!error}>
          {ids.map((id) => {
            const option = byId.get(id);
            return (
              <span key={id} className="badge badge-soft gap-1" title={option?.hint}>
                {option?.label ?? id}
                {editing && (
                  <button
                    type="button"
                    aria-label={`Quitar ${option?.label ?? id}`}
                    className="cursor-pointer opacity-60 hover:opacity-100"
                    onClick={() => remove(id)}
                  >
                    <X className="size-3" />
                  </button>
                )}
              </span>
            );
          })}
          {editing && ids.length < max && (
            <input
              ref={ref}
              name={name}
              value={text}
              autoComplete="off"
              role="combobox"
              aria-expanded={open}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={open && items.length ? `${listId}-${active}` : undefined}
              placeholder={ids.length ? "" : placeholder}
              className="min-w-24 flex-1"
              onFocus={() => {
                setHighlighted(0);
                setOpen(true);
              }}
              onChange={(event) => {
                setText(event.target.value);
                setHighlighted(0);
                setOpen(true);
              }}
              onKeyDown={onKeyDown}
              onBlur={() => {
                setText("");
                setOpen(false);
                onBlur();
              }}
            />
          )}
          {!editing && !ids.length && <span className="text-base-content/50 text-sm">{emptyText}</span>}
        </div>

        {open && editing && (
          <ul
            id={listId}
            role="listbox"
            className="bg-base-100 border-base-300 rounded-box absolute top-full z-30 mt-1 max-h-64 w-full overflow-y-auto border p-1 shadow-lg"
          >
            {!items.length && (
              <li className="text-base-content/50 px-3 py-2 text-sm">{options.length && !text ? "Ya están todos" : "Sin resultados"}</li>
            )}
            {items.map((option, index) => (
              <li key={option.value} role="presentation">
                {option.group && option.group !== items[index - 1]?.group && (
                  <div className="text-base-content/50 px-3 pt-2 pb-1 text-xs font-semibold tracking-wide uppercase">{option.group}</div>
                )}
                <div
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={index === active}
                  // mousedown: elige antes de que el input pierda el foco y cierre la lista
                  onMouseDown={(event) => {
                    event.preventDefault();
                    add(option);
                  }}
                  onMouseEnter={() => setHighlighted(index)}
                  className={`rounded-field flex cursor-pointer items-center gap-2 px-3 py-2 text-sm ${index === active ? "bg-base-200" : ""}`}
                >
                  <span className="min-w-0 flex-1 break-words">{option.label}</span>
                  {option.hint && <span className="text-base-content/50 text-xs">{option.hint}</span>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </FieldWrapper>
  );
}
