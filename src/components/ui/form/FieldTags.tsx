"use client";

import { X } from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import {
  useController,
  type FieldPath,
  type FieldValues,
  type RegisterOptions,
} from "react-hook-form";
import FieldWrapper, { type FieldDirection } from "./FieldWrapper";
import { useFormEditing } from "./formEditing";
import useCombobox, { sameText } from "./useCombobox";

type FieldTagsProps<TFieldValues extends FieldValues> = {
  name: FieldPath<TFieldValues>;
  // Etiquetas que ya existen: se listan para elegir
  options?: string[];
  label?: string;
  direction?: FieldDirection;
  hint?: string;
  // Explicación del campo: ícono de ayuda junto al label
  info?: string;
  placeholder?: string;
  maxTags?: number;
  maxLength?: number;
  rules?: RegisterOptions<TFieldValues>;
};

/**
 * Lista de textos (string[]) como chips, tipo many2many sobre textos: despliega las existentes y permite crear.
 * Enter o coma agrega, Retroceso con el input vacío quita la última. Si lo escrito coincide con una existente
 * (sin importar mayúsculas ni acentos) se usa la existente.
 */
export default function FieldTags<TFieldValues extends FieldValues = FieldValues>({
  name,
  options = [],
  label,
  direction,
  hint,
  info,
  placeholder = "Selecciona o escribe...",
  maxTags = 20,
  maxLength = 40,
  rules,
}: FieldTagsProps<TFieldValues>) {
  const { editing } = useFormEditing();
  const [text, setText] = useState("");
  const {
    field: { value, onChange, onBlur, ref },
    fieldState: { error },
  } = useController<TFieldValues>({ name, rules });
  const tags: string[] = Array.isArray(value) ? value : [];

  const add = (raw: string) => {
    const tag = raw.replace(/\s+/g, " ").trim().slice(0, maxLength);
    setText("");
    if (!tag || tags.length >= maxTags || tags.some((current) => sameText(current, tag))) return;
    onChange([...tags, options.find((option) => sameText(option, tag)) ?? tag]);
  };

  const remove = (index: number) => onChange(tags.filter((_, i) => i !== index));

  const combobox = useCombobox({
    // Las que ya tiene no se vuelven a ofrecer
    options: options.filter((option) => !tags.some((tag) => sameText(tag, option))),
    query: text,
    onSelect: add,
  });

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === ",") {
      event.preventDefault();
      add(text);
    } else if (event.key === "Backspace" && !text && tags.length) {
      remove(tags.length - 1);
    } else {
      combobox.inputProps.onKeyDown(event);
    }
  };

  return (
    <FieldWrapper name={name} label={label} hint={hint} info={info} error={error?.message} direction={direction}>
      <div className="relative">
        <div
          className={`input h-auto min-h-10 w-full flex-wrap gap-1 py-1.5 ${error ? "input-error" : ""}`}
          aria-invalid={!!error}
        >
          {tags.map((tag, index) => (
            <span key={tag} className="badge badge-soft gap-1">
              {tag}
              {editing && (
                <button
                  type="button"
                  aria-label={`Quitar ${tag}`}
                  className="cursor-pointer opacity-60 hover:opacity-100"
                  onClick={() => remove(index)}
                >
                  <X className="size-3" />
                </button>
              )}
            </span>
          ))}
          {editing && tags.length < maxTags && (
            <input
              ref={ref}
              name={name}
              value={text}
              maxLength={maxLength}
              autoComplete="off"
              placeholder={tags.length ? "" : placeholder}
              className="min-w-24 flex-1"
              {...combobox.inputProps}
              onKeyDown={onKeyDown}
              onFocus={() => combobox.setOpen(true)}
              onChange={(event) => {
                setText(event.target.value);
                combobox.setHighlighted(0);
                combobox.setOpen(true);
              }}
              onBlur={() => {
                add(text);
                combobox.setOpen(false);
                onBlur();
              }}
            />
          )}
          {!editing && !tags.length && <span className="text-base-content/50 text-sm">Sin etiquetas</span>}
        </div>
        {combobox.list}
      </div>
    </FieldWrapper>
  );
}
