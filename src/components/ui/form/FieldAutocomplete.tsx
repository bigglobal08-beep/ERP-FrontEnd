"use client";

import { ChevronDown, X } from "lucide-react";
import { useState } from "react";
import {
  useController,
  type FieldPath,
  type FieldValues,
  type RegisterOptions,
} from "react-hook-form";
import FieldWrapper, { type FieldDirection } from "./FieldWrapper";
import { useFormEditing } from "./formEditing";
import useCombobox, { sameText } from "./useCombobox";

type FieldAutocompleteProps<TFieldValues extends FieldValues> = {
  name: FieldPath<TFieldValues>;
  // Valores que ya existen: se listan para elegir; también se puede escribir uno nuevo
  options: string[];
  label?: string;
  direction?: FieldDirection;
  hint?: string;
  // Explicación del campo: ícono de ayuda junto al label
  info?: string;
  placeholder?: string;
  maxLength?: number;
  // false: solo se puede elegir de la lista
  allowCreate?: boolean;
  // Palabra para usar lo escrito cuando no está en la lista (por defecto "Crear")
  createLabel?: string;
  rules?: RegisterOptions<TFieldValues>;
};

/**
 * Selector tipo many2one sobre una lista de textos (marca, categoría...): despliega los valores existentes,
 * filtra mientras escribes y ofrece "Crear" si no existe. Si lo escrito coincide con uno existente
 * (sin importar mayúsculas ni acentos) se guarda el existente.
 */
export default function FieldAutocomplete<TFieldValues extends FieldValues = FieldValues>({
  name,
  options,
  label,
  direction,
  hint,
  info,
  placeholder = "Selecciona o escribe...",
  maxLength,
  allowCreate = true,
  createLabel,
  rules,
}: FieldAutocompleteProps<TFieldValues>) {
  const { editing } = useFormEditing();
  const {
    field: { value, onChange, onBlur, ref },
    fieldState: { error },
  } = useController<TFieldValues>({ name, rules });
  const current: string = value ?? "";
  // Lo que se escribe; null = no se ha escrito nada y se muestra el valor elegido
  const [typing, setTyping] = useState<string | null>(null);

  const combobox = useCombobox({
    options,
    query: typing ?? "",
    selected: current,
    allowCreate,
    createLabel,
    onSelect: (selected) => {
      onChange(selected);
      setTyping(null);
    },
  });

  // Al salir: lo escrito se queda (igualado al existente si coincide); vacío limpia el campo
  const commit = () => {
    if (typing !== null) {
      const text = typing.replace(/\s+/g, " ").trim();
      if (!text) onChange("");
      else if (allowCreate || options.some((option) => sameText(option, text))) {
        onChange(options.find((option) => sameText(option, text)) ?? text);
      }
    }
    setTyping(null);
    combobox.setOpen(false);
    onBlur();
  };

  return (
    <FieldWrapper name={name} label={label} hint={hint} info={info} error={error?.message} direction={direction}>
      <div className="relative">
        <label className={`input w-full ${error ? "input-error" : ""}`}>
          <input
            ref={ref}
            name={name}
            type="text"
            autoComplete="off"
            maxLength={maxLength}
            placeholder={editing ? placeholder : ""}
            aria-invalid={!!error}
            value={typing ?? current}
            {...combobox.inputProps}
            // Al entrar se selecciona el texto: escribir lo reemplaza y la lista muestra todos los valores
            onFocus={(event) => {
              event.target.select();
              combobox.setHighlighted(0);
              combobox.setOpen(true);
            }}
            onChange={(event) => {
              setTyping(event.target.value);
              combobox.setHighlighted(0);
              combobox.setOpen(true);
            }}
            onBlur={commit}
          />
          {editing && current && typing === null && (
            <button
              type="button"
              aria-label="Quitar valor"
              className="cursor-pointer opacity-50 hover:opacity-100"
              onClick={() => onChange("")}
            >
              <X className="size-4" />
            </button>
          )}
          {editing && <ChevronDown className="size-4 opacity-50" aria-hidden="true" />}
        </label>
        {combobox.list}
      </div>
    </FieldWrapper>
  );
}
