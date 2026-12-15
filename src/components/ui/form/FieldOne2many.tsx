"use client";

import InfoTip from "./InfoTip";
import FieldRestricted from "./FieldRestricted";
import { Columns3, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { fetchHiddenColumns, saveHiddenColumns } from "@/app/actions/preferences-actions";
import { useFieldArray, useFormContext, useFormState, type ArrayPath, type FieldArray, type FieldValues } from "react-hook-form";
import { useFormEditing } from "./formEditing";

export type One2manyColumn = {
  key: string;
  label: string;
  // Explicación de la columna: ícono de ayuda junto al encabezado
  info?: string;
  // Clases de la celda (ancho, alineación)
  className?: string;
  // Campo de la celda; path es "<name>.<índice>" (ej. "packagings.0"): el campo va en `${path}.<campo>`
  render: (path: string, index: number) => ReactNode;
  // Con columnsKey: el usuario la puede ocultar o mostrar (botón Columnas); defaultHidden = oculta de fábrica
  optional?: boolean;
  defaultHidden?: boolean;
};

type FieldOne2manyProps<TFieldValues extends FieldValues> = {
  name: ArrayPath<TFieldValues>;
  label?: string;
  hint?: string;
  // Explicación del campo: ícono de ayuda junto al label
  info?: string;
  columns: One2manyColumn[];
  // Valores del renglón nuevo
  newRow: () => FieldArray<TFieldValues, ArrayPath<TFieldValues>>;
  addLabel?: string;
  emptyText?: string;
  max?: number;
  // grid: captura tipo hoja de cálculo (campos al ras de la celda; Enter avanza a la siguiente celda y en la
  // última crea un renglón)
  variant?: "default" | "grid";
  // Clave de la tabla para guardar por usuario las columnas ocultas (ej. "purchase-lines"); sin ella, no hay botón
  columnsKey?: string;
  // Columna # (número de partida) al inicio. Por defecto en grid (documentos con renglones); false para quitarla
  numbered?: boolean;
  // Número de cada renglón: por defecto su posición (1, 2, 3...); un documento derivado muestra la partida de su
  // origen (ej. el envío muestra las partidas 1 y 3 del pedido)
  lineNumber?: (index: number) => number | string | null | undefined;
};

/**
 * Tabla editable one2many dentro de un formulario (useFieldArray): agregar y quitar renglones; cada celda
 * es un Field* normal. Los renglones se guardan con el formulario. En solo lectura (FormLayout readMode)
 * no se agregan ni quitan.
 * Ojo: usa keyName "_key" para no pisar el campo `id` de los renglones.
 */
function FieldOne2manyFields<TFieldValues extends FieldValues = FieldValues>({
  name,
  label,
  hint,
  info,
  columns,
  newRow,
  addLabel = "Agregar renglón",
  emptyText = "Sin renglones.",
  max = 50,
  variant = "default",
  columnsKey,
  numbered,
  lineNumber,
}: FieldOne2manyProps<TFieldValues>) {
  const { editing } = useFormEditing();
  const { control } = useFormContext<TFieldValues>();
  const { fields, append, remove } = useFieldArray<TFieldValues, ArrayPath<TFieldValues>, "_key">({ control, name, keyName: "_key" });
  const { errors } = useFormState({ control, name: name as never });
  // Error del arreglo completo (ej. "máximo 20"), no de un renglón
  const arrayError = (errors as Record<string, { message?: string; root?: { message?: string } } | undefined>)[name];
  const arrayMessage = arrayError?.message ?? arrayError?.root?.message;
  const grid = variant === "grid";
  // Número de partida: en los documentos (grid) salvo que se quite
  const showNumber = numbered ?? grid;
  const tableRef = useRef<HTMLTableElement>(null);

  // Columnas ocultas: las que eligió el usuario (guardadas en su cuenta) o las de fábrica
  const defaults = columns.filter((column) => column.optional && column.defaultHidden).map((column) => column.key);
  const [hidden, setHidden] = useState<string[]>(defaults);
  const [chooser, setChooser] = useState(false);
  useEffect(() => {
    if (!columnsKey) return;
    let alive = true;
    fetchHiddenColumns(columnsKey).then((res) => {
      if (alive && res.success && Array.isArray(res.data)) setHidden(res.data);
    });
    return () => {
      alive = false;
    };
  }, [columnsKey]);
  const toggleColumn = (key: string) => {
    const next = hidden.includes(key) ? hidden.filter((item) => item !== key) : [...hidden, key];
    setHidden(next);
    if (columnsKey) void saveHiddenColumns(columnsKey, next);
  };
  const visible = columns.filter((column) => !(column.optional && hidden.includes(column.key)));
  const optionalColumns = columns.filter((column) => column.optional);

  // Hoja de cálculo: Enter pasa a la siguiente celda; en la última, crea un renglón y va a su primera celda
  const FOCUSABLE = "input:not([type=hidden]):not(:disabled):not([type=checkbox]), select:not(:disabled)";
  const onGridKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
    if (event.key !== "Enter" || event.defaultPrevented || event.shiftKey || !editing) return;
    const target = event.target as HTMLElement;
    if (!target.matches(FOCUSABLE)) return;
    event.preventDefault();
    const cells = [...(tableRef.current?.querySelectorAll<HTMLElement>(`tbody ${FOCUSABLE.split(", ").join(", tbody ")}`) ?? [])];
    const next = cells[cells.indexOf(target) + 1];
    if (next) return next.focus();
    if (fields.length >= max) return;
    append(newRow());
    setTimeout(() => {
      const rows = tableRef.current?.querySelectorAll("tbody tr");
      rows?.[rows.length - 1]?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    }, 0);
  };

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {(label || (columnsKey && optionalColumns.length > 0)) && (
        <div className="flex items-center justify-between gap-2">
          {label ? (
            <div className="fieldset-legend">
              <span className="inline-flex items-center gap-1">
                {label}
                {info && <InfoTip text={info} />}
              </span>
            </div>
          ) : (
            <span />
          )}
          {columnsKey && optionalColumns.length > 0 && (
            <div className="relative">
              <button type="button" className="btn btn-ghost btn-xs" onClick={() => setChooser((open) => !open)} aria-expanded={chooser}>
                <Columns3 className="size-3.5" /> Columnas
              </button>
              {chooser && (
                <div className="bg-base-100 border-base-300 rounded-box absolute right-0 z-20 mt-1 flex min-w-44 flex-col gap-1 border p-2 shadow-md">
                  {optionalColumns.map((column) => (
                    <label key={column.key} className="flex cursor-pointer items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="checkbox checkbox-xs"
                        checked={!hidden.includes(column.key)}
                        onChange={() => toggleColumn(column.key)}
                      />
                      {column.label}
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* En pantallas medianas en adelante sin overflow: las listas desplegables de las celdas no se recortan */}
      <div className="border-base-300 rounded-box overflow-x-auto border md:overflow-visible">
        <table ref={tableRef} className={`table table-sm ${grid ? "one2many-grid" : ""}`} onKeyDown={grid ? onGridKeyDown : undefined}>
          <thead>
            <tr>
              {showNumber && (
                <th className="w-10 text-right" title="Número de partida">
                  #
                </th>
              )}
              {visible.map((column) => (
                <th key={column.key} className={column.className}>
                  {column.info ? (
                    <span className="inline-flex items-center gap-1">
                      {column.label}
                      <InfoTip text={column.info} />
                    </span>
                  ) : (
                    column.label
                  )}
                </th>
              ))}
              {editing && <th className="w-10" aria-label="Acciones" />}
            </tr>
          </thead>
          <tbody>
            {!fields.length && (
              <tr>
                <td colSpan={visible.length + 1 + (showNumber ? 1 : 0)} className="text-base-content/50 py-4 text-center text-sm">
                  {emptyText}
                </td>
              </tr>
            )}
            {fields.map((field, index) => (
              <tr key={field._key} className={grid ? "align-middle" : "align-top"}>
                {showNumber && <td className="text-base-content/60 cell-text w-10 text-right tabular-nums">{lineNumber?.(index) ?? index + 1}</td>}
                {visible.map((column) => (
                  <td key={column.key} className={column.className}>
                    {column.render(`${name}.${index}`, index)}
                  </td>
                ))}
                {editing && (
                  <td className={grid ? "text-center" : "pt-4"}>
                    <button
                      type="button"
                      tabIndex={grid ? -1 : undefined}
                      aria-label={`Quitar renglón ${index + 1}`}
                      className={`btn btn-ghost btn-square text-error ${grid ? "btn-xs" : "btn-sm"}`}
                      onClick={() => remove(index)}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {arrayMessage && <p className="text-error text-sm">{arrayMessage}</p>}
      {hint && !arrayMessage && <p className="text-base-content/60 text-xs">{hint}</p>}

      {editing && fields.length < max && (
        <button type="button" className="btn btn-outline btn-sm self-start" onClick={() => append(newRow())}>
          <Plus className="size-4" /> {addLabel}
        </button>
      )}
    </div>
  );
}

export default function FieldOne2many<TFieldValues extends FieldValues = FieldValues>(props: Parameters<typeof FieldOne2manyFields<TFieldValues>>[0]) {
  return (
    <FieldRestricted name={props.name}>
      <FieldOne2manyFields<TFieldValues> {...props} />
    </FieldRestricted>
  );
}
