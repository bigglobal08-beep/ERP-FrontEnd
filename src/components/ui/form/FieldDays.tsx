"use client";

import { X } from "lucide-react";
import { DayPicker, type Matcher } from "react-day-picker";
import { es } from "react-day-picker/locale";
import { useController, type FieldPath, type FieldValues } from "react-hook-form";
import FieldWrapper, { type FieldDirection } from "./FieldWrapper";

const pad = (n: number) => String(n).padStart(2, "0");
// Fechas locales para no desfasar el día por la zona horaria
const toISODate = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const fromISODate = (value: string) => {
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
};
const short = (value: string) => `${value.slice(8, 10)}/${value.slice(5, 7)}/${value.slice(0, 4)}`;

/**
 * Varios días sueltos en un calendario (ej. días de castigo). Guarda string[] "YYYY-MM-DD" ordenados. max: cuántos se
 * pueden elegir (al llegar al tope, los demás días se deshabilitan); min: primer día que se puede elegir.
 */
export default function FieldDays<TFieldValues extends FieldValues = FieldValues>({
  name,
  label,
  hint,
  info,
  direction,
  min,
  max,
  disabledDays = [],
}: {
  name: FieldPath<TFieldValues>;
  label?: string;
  hint?: string;
  info?: string;
  direction?: FieldDirection;
  min?: string;
  max?: number;
  // Días que no se pueden elegir además de los anteriores a min (ej. fines de semana)
  disabledDays?: Matcher[];
}) {
  const {
    field: { value, onChange, onBlur },
    fieldState: { error },
  } = useController<TFieldValues>({ name });
  const selected: string[] = Array.isArray(value) ? value : [];
  const full = max != null && selected.length >= max;

  const set = (list: string[]) => {
    onChange([...new Set(list)].sort());
    onBlur();
  };

  const disabled: Matcher[] = [
    ...(min ? [{ before: fromISODate(min) }] : []),
    ...disabledDays,
    // Con el tope lleno solo se pueden quitar los ya elegidos
    ...(full ? [(date: Date) => !selected.includes(toISODate(date))] : []),
  ];

  return (
    <FieldWrapper name={name} label={label} hint={hint} info={info} error={error?.message} direction={direction}>
      <div className="flex flex-col gap-2">
        <DayPicker
          className="react-day-picker rounded-box border-base-300 w-fit border p-2"
          locale={es}
          mode="multiple"
          selected={selected.map(fromISODate)}
          onSelect={(dates) => set((dates ?? []).map(toISODate))}
          disabled={disabled}
          defaultMonth={selected[0] ? fromISODate(selected[0]) : min ? fromISODate(min) : undefined}
        />
        <div className="flex flex-wrap items-center gap-1 text-sm">
          {selected.length ? (
            selected.map((day) => (
              <span key={day} className="badge badge-soft badge-primary gap-1">
                {short(day)}
                <button type="button" aria-label={`Quitar ${short(day)}`} onClick={() => set(selected.filter((item) => item !== day))}>
                  <X className="size-3" aria-hidden="true" />
                </button>
              </span>
            ))
          ) : (
            <span className="text-base-content/60">Ningún día elegido</span>
          )}
          {max != null && <span className="text-base-content/60 ml-1 text-xs">{`${selected.length} de ${max}`}</span>}
        </div>
      </div>
    </FieldWrapper>
  );
}
