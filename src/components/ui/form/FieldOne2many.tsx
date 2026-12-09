"use client";

import InfoTip from "./InfoTip";
import FieldRestricted from "./FieldRestricted";
import { Plus, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import {
  useFieldArray,
  useFormContext,
  useFormState,
  type ArrayPath,
  type FieldArray,
  type FieldValues,
} from "react-hook-form";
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
}: FieldOne2manyProps<TFieldValues>) {
  const { editing } = useFormEditing();
  const { control } = useFormContext<TFieldValues>();
  const { fields, append, remove } = useFieldArray<TFieldValues, ArrayPath<TFieldValues>, "_key">({ control, name, keyName: "_key" });
  const { errors } = useFormState({ control, name: name as never });
  // Error del arreglo completo (ej. "máximo 20"), no de un renglón
  const arrayError = (errors as Record<string, { message?: string; root?: { message?: string } } | undefined>)[name];
  const arrayMessage = arrayError?.message ?? arrayError?.root?.message;

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {label && (
        <div className="fieldset-legend">
          <span className="inline-flex items-center gap-1">
            {label}
            {info && <InfoTip text={info} />}
          </span>
        </div>
      )}

      {/* En pantallas medianas en adelante sin overflow: las listas desplegables de las celdas no se recortan */}
      <div className="border-base-300 rounded-box overflow-x-auto border md:overflow-visible">
        <table className="table table-sm">
          <thead>
            <tr>
              {columns.map((column) => (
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
                <td colSpan={columns.length + 1} className="text-base-content/50 py-4 text-center text-sm">
                  {emptyText}
                </td>
              </tr>
            )}
            {fields.map((field, index) => (
              <tr key={field._key} className="align-top">
                {columns.map((column) => (
                  <td key={column.key} className={column.className}>
                    {column.render(`${name}.${index}`, index)}
                  </td>
                ))}
                {editing && (
                  <td className="pt-4">
                    <button
                      type="button"
                      aria-label={`Quitar renglón ${index + 1}`}
                      className="btn btn-ghost btn-sm btn-square text-error"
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
