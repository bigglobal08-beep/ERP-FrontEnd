"use client";

import { Check, ChevronDown, Plus, X } from "lucide-react";
import { useId, useState, type KeyboardEvent } from "react";
import {
  useController,
  type FieldPath,
  type FieldValues,
  type RegisterOptions,
} from "react-hook-form";
import FieldWrapper, { type FieldDirection } from "./FieldWrapper";
import { useFormEditing } from "./formEditing";
import { normalizeText, sameText } from "./useCombobox";
import useFieldChange, { type FieldChangeHandler } from "./useFieldChange";

// Registro elegible: value es el id que se guarda; label lo que se ve; hint texto secundario (ej. abreviatura)
export type Many2oneOption = {
  value: string;
  label: string;
  hint?: string;
  // Agrupa en la lista (ej. la categoría de la unidad)
  group?: string;
};

type FieldMany2oneProps<TFieldValues extends FieldValues> = {
  name: FieldPath<TFieldValues>;
  options: Many2oneOption[];
  label?: string;
  direction?: FieldDirection;
  hint?: string;
  placeholder?: string;
  // Muestra la X para dejar el campo vacío (null; "" con allowCreate)
  allowClear?: boolean;
  // Modo texto (marca, categoría): el valor es el texto y se puede escribir uno nuevo ("Crear ...").
  // Si lo escrito coincide con una opción sin importar mayúsculas ni acentos, se usa la opción
  allowCreate?: boolean;
  maxLength?: number;
  // Se ejecuta cuando el usuario elige otro registro (como @api.onchange de Odoo)
  onChange?: FieldChangeHandler<string | null, TFieldValues>;
  rules?: RegisterOptions<TFieldValues>;
  maxItems?: number;
};

/**
 * Selector many2one: guarda el id (string | null) de un registro y muestra su nombre. Al entrar despliega
 * las opciones, filtra mientras escribes (sin acentos) y se navega con flechas, Enter y Escape.
 * Con allowCreate el valor es el texto y se puede crear uno nuevo (marca, categoría).
 * Las opciones las trae la página (catálogos chicos como unidades); para catálogos grandes se agregará
 * búsqueda contra el back.
 */
export default function FieldMany2one<TFieldValues extends FieldValues = FieldValues>({
  name,
  options,
  label,
  direction,
  hint,
  placeholder = "Selecciona...",
  allowClear = false,
  allowCreate = false,
  maxLength,
  onChange: onChangeProp,
  rules,
  maxItems = 100,
}: FieldMany2oneProps<TFieldValues>) {
  const listId = useId();
  const { editing } = useFormEditing();
  const {
    field: { value, onChange: rhfOnChange, onBlur, ref },
    fieldState: { error },
  } = useController<TFieldValues>({ name, rules });
  const onChange = useFieldChange<string | null, TFieldValues>(rhfOnChange, onChangeProp);

  const [typing, setTyping] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);

  const selected = options.find((option) => option.value === value) ?? null;
  // Vacío: null en modo id, "" en modo texto (allowCreate)
  const empty = allowCreate ? "" : null;
  const text = (typing ?? "").replace(/\s+/g, " ").trim();
  const search = normalizeText(text);
  const matches = options
    .filter((option) => normalizeText(`${option.label} ${option.hint ?? ""}`).includes(search))
    .slice(0, maxItems);
  const canCreate = allowCreate && !!text && !options.some((option) => sameText(option.label, text));
  const items: (Many2oneOption & { create?: boolean })[] = canCreate
    ? [...matches, { value: text, label: text, create: true }]
    : matches;
  const active = Math.min(highlighted, Math.max(items.length - 1, 0));

  const choose = (option: Many2oneOption | undefined) => {
    if (!option) return;
    if (option.value !== value) onChange(option.value);
    setTyping(null);
    setOpen(false);
  };

  // Modo texto: al salir, lo escrito se queda (igualado a la opción existente); vacío limpia el campo
  const commitTyped = () => {
    if (!allowCreate || typing === null) return;
    if (!text) {
      if (value) onChange(empty);
      return;
    }
    const next = options.find((option) => sameText(option.label, text))?.value ?? text;
    if (next !== value) onChange(next);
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
      setTyping(null);
      setOpen(false);
    }
  };

  return (
    <FieldWrapper label={label} hint={hint} error={error?.message} direction={direction}>
      <div className="relative">
        <label className={`input w-full ${error ? "input-error" : ""}`}>
          <input
            ref={ref}
            name={name}
            type="text"
            autoComplete="off"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={open && items.length ? `${listId}-${active}` : undefined}
            aria-invalid={!!error}
            placeholder={editing ? (selected ? selected.label : placeholder) : ""}
            // Mientras escribes se ve lo escrito; si no, el nombre del registro elegido
            maxLength={maxLength}
            value={typing ?? (selected ? selected.label : value ? (allowCreate ? String(value) : "(registro no disponible)") : "")}
            onFocus={(event) => {
              event.target.select();
              setHighlighted(Math.max(items.findIndex((item) => item.value === value), 0));
              setOpen(true);
            }}
            onChange={(event) => {
              setTyping(event.target.value);
              setHighlighted(0);
              setOpen(true);
            }}
            onKeyDown={onKeyDown}
            onBlur={() => {
              commitTyped();
              setTyping(null);
              setOpen(false);
              onBlur();
            }}
          />
          {selected?.hint && typing === null && <span className="text-base-content/50 text-xs">{selected.hint}</span>}
          {editing && allowClear && value && typing === null && (
            <button
              type="button"
              aria-label="Quitar valor"
              className="cursor-pointer opacity-50 hover:opacity-100"
              onClick={() => onChange(empty)}
            >
              <X className="size-4" />
            </button>
          )}
          {editing && <ChevronDown className="size-4 opacity-50" aria-hidden="true" />}
        </label>

        {open && (
          <ul
            id={listId}
            role="listbox"
            className="bg-base-100 border-base-300 rounded-box absolute top-full z-30 mt-1 max-h-64 w-full overflow-y-auto border p-1 shadow-lg"
          >
            {!items.length && <li className="text-base-content/50 px-3 py-2 text-sm">Sin resultados</li>}
            {items.map((option, index) => (
              <li key={`${option.create ? "nuevo" : "opcion"}-${option.value}`} role="presentation">
                {option.group && option.group !== items[index - 1]?.group && (
                  <div className="text-base-content/50 px-3 pt-2 pb-1 text-xs font-semibold tracking-wide uppercase">
                    {option.group}
                  </div>
                )}
                <div
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={index === active}
                  // mousedown: elige antes de que el input pierda el foco y cierre la lista
                  onMouseDown={(event) => {
                    event.preventDefault();
                    choose(option);
                  }}
                  onMouseEnter={() => setHighlighted(index)}
                  className={`rounded-field flex cursor-pointer items-center gap-2 px-3 py-2 text-sm ${index === active ? "bg-base-200" : ""}`}
                >
                  {option.create ? (
                    <>
                      <Plus className="size-4 shrink-0 opacity-60" />
                      <span className="min-w-0 flex-1 break-words">
                        Crear <strong>&quot;{option.label}&quot;</strong>
                      </span>
                    </>
                  ) : (
                    <span className="min-w-0 flex-1 break-words">{option.label}</span>
                  )}
                  {option.hint && <span className="text-base-content/50 text-xs">{option.hint}</span>}
                  {option.value === value && <Check className="size-4 shrink-0" />}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </FieldWrapper>
  );
}
