"use client";

import { Pencil, Plus, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  useFieldArray,
  useFormContext,
  useFormState,
  useWatch,
  type ArrayPath,
  type FieldArray,
  type FieldPath,
  type FieldValues,
} from "react-hook-form";
import { ErrorModeContext } from "./errorMode";
import FieldRestricted from "./FieldRestricted";
import { useFormEditing } from "./formEditing";

type FieldRecordListProps<TFieldValues extends FieldValues> = {
  name: ArrayPath<TFieldValues>;
  label?: string;
  hint?: string;
  // Valores del renglón nuevo
  newRow: () => FieldArray<TFieldValues, ArrayPath<TFieldValues>>;
  // Resumen del renglón en su tarjeta
  renderCard: (row: Record<string, unknown>, index: number) => ReactNode;
  // Campos del renglón en el diálogo; path es "<name>.<índice>": cada campo va en `${path}.<campo>`
  renderForm: (path: string, index: number) => ReactNode;
  // Título del diálogo (ej. "Domicilio de entrega")
  itemLabel: string;
  addLabel?: string;
  emptyText?: string;
  max?: number;
};

/**
 * Renglones con muchos campos dentro de un formulario (ej. domicilios de entrega): cada renglón se ve como tarjeta y
 * se edita en un diálogo. Los campos del diálogo son Field* normales del mismo formulario; Cancelar regresa el
 * renglón como estaba (o quita el nuevo) y Aceptar solo cierra si el renglón es válido. Se guarda con el formulario.
 * Para tablas sencillas (pocas columnas) usa FieldOne2many.
 */
function FieldRecordListFields<TFieldValues extends FieldValues = FieldValues>({
  name,
  label,
  hint,
  newRow,
  renderCard,
  renderForm,
  itemLabel,
  addLabel = "Agregar",
  emptyText = "Sin renglones.",
  max = 50,
}: FieldRecordListProps<TFieldValues>) {
  const { editing } = useFormEditing();
  const { control, getValues, setValue, trigger } = useFormContext<TFieldValues>();
  const { fields, append, remove } = useFieldArray<TFieldValues, ArrayPath<TFieldValues>, "_key">({ control, name, keyName: "_key" });
  const rows = (useWatch({ control, name: name as unknown as FieldPath<TFieldValues> }) ?? []) as Record<string, unknown>[];
  const { errors } = useFormState({ control, name: name as never });
  const rowErrors = (errors as Record<string, unknown[] | undefined>)[name];
  // Renglón abierto en el diálogo, si es nuevo y cómo estaba al abrirlo (para Cancelar)
  const [open, setOpen] = useState<{ index: number; isNew: boolean; snapshot: unknown } | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) dialog.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open]);

  const path = (index: number) => `${name}.${index}` as FieldPath<TFieldValues>;

  const add = () => {
    append(newRow());
    setOpen({ index: fields.length, isNew: true, snapshot: null });
  };

  const edit = (index: number) => setOpen({ index, isNew: false, snapshot: structuredClone(getValues(path(index))) });

  const cancel = () => {
    if (!open) return;
    if (open.isNew) remove(open.index);
    else setValue(path(open.index), open.snapshot as never, { shouldDirty: true });
    setOpen(null);
  };

  const accept = async () => {
    if (!open) return;
    if (await trigger(path(open.index))) setOpen(null);
  };

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {label && <div className="fieldset-legend">{label}</div>}
      {!fields.length && <p className="text-base-content/60 border-base-300 rounded-box border border-dashed py-4 text-center text-sm">{emptyText}</p>}
      <div className="grid gap-3 md:grid-cols-2">
        {fields.map((field, index) => (
          <div
            key={field._key}
            className={`rounded-box flex items-start justify-between gap-2 border p-3 ${rowErrors?.[index] ? "border-error" : "border-base-300"}`}
          >
            <div className="min-w-0 flex-1 text-sm">{renderCard(rows[index] ?? {}, index)}</div>
            {editing && (
              <div className="flex shrink-0 gap-1">
                <button type="button" aria-label={`Editar ${itemLabel.toLowerCase()} ${index + 1}`} className="btn btn-ghost btn-sm btn-square" onClick={() => edit(index)}>
                  <Pencil className="size-4" />
                </button>
                <button type="button" aria-label={`Quitar ${itemLabel.toLowerCase()} ${index + 1}`} className="btn btn-ghost btn-sm btn-square text-error" onClick={() => remove(index)}>
                  <Trash2 className="size-4" />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
      {editing && fields.length < max && (
        <button type="button" className="btn btn-ghost btn-sm self-start" onClick={add}>
          <Plus className="size-4" /> {addLabel}
        </button>
      )}
      {hint && <p className="label">{hint}</p>}

      {/* Escape = Cancelar. Los errores van debajo de cada campo: un toast quedaría detrás del diálogo */}
      <dialog
        ref={dialogRef}
        className="modal"
        aria-label={itemLabel}
        onCancel={(event) => {
          event.preventDefault();
          cancel();
        }}
      >
        <div
          className="modal-box max-w-3xl"
          // Enter en un campo del diálogo acepta el renglón en lugar de guardar todo el formulario
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.target as HTMLElement).tagName === "INPUT") {
              event.preventDefault();
              void accept();
            }
          }}
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-lg font-semibold">{open?.isNew ? `Nuevo: ${itemLabel.toLowerCase()}` : itemLabel}</h3>
            <button type="button" aria-label="Cerrar" className="btn btn-ghost btn-sm btn-circle" onClick={cancel}>
              <X className="size-4" />
            </button>
          </div>
          <ErrorModeContext value="inline">{open && renderForm(path(open.index), open.index)}</ErrorModeContext>
          <div className="modal-action">
            <button type="button" className="btn btn-sm btn-outline min-w-28" onClick={cancel}>
              Cancelar
            </button>
            <button type="button" className="btn btn-sm btn-neutral min-w-28" onClick={accept}>
              Aceptar
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}

export default function FieldRecordList<TFieldValues extends FieldValues = FieldValues>(props: FieldRecordListProps<TFieldValues>) {
  return (
    <FieldRestricted name={props.name}>
      <FieldRecordListFields<TFieldValues> {...props} />
    </FieldRestricted>
  );
}
