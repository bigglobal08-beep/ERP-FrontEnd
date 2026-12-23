"use client";

import { Plus, Trash2 } from "lucide-react";
import { FIELD_KINDS, variableKey, type FieldKind, type IDocumentField } from "@/lib/documentDesigner/interface";

export type FieldRow = IDocumentField & { rowId: number };

/** Datos que se piden al generar el documento porque el ERP no los tiene. */
export default function FieldsEditor({ fields, taken, nextId, onChange }: { fields: FieldRow[]; taken: string[]; nextId: () => number; onChange: (fields: FieldRow[]) => void }) {
  const set = (rowId: number, change: Partial<IDocumentField>) => onChange(fields.map((field) => (field.rowId === rowId ? { ...field, ...change } : field)));
  const uniqueKey = (label: string, rowId: number) => {
    const base = variableKey(label) || "dato";
    const used = [...taken, ...fields.filter((field) => field.rowId !== rowId).map((field) => field.key)];
    let key = base;
    for (let number = 2; used.includes(key); number += 1) key = `${base.slice(0, 36)}_${number}`;
    return key;
  };

  return (
    <div className="flex flex-col gap-2">
      <p className="text-base-content/70 text-xs">
        Lo que el ERP no tiene, como los meses de garantía o el nombre del aval. Se escribe al generar el documento y se usa como variable. Un importe también se puede poner en
        letra.
      </p>
      {fields.map((field) => (
        <div key={field.rowId} className="border-base-300 rounded-box flex flex-wrap items-end gap-2 border p-2">
          <label className="flex min-w-40 flex-1 flex-col gap-1 text-xs">
            Nombre
            <input
              className="input input-sm w-full"
              maxLength={80}
              value={field.label}
              onChange={(event) => {
                const label = event.target.value;
                // Mientras la variable siga al nombre se actualiza sola; si se cambió a mano, se respeta
                const follows = !field.key || field.key === uniqueKey(field.label, field.rowId);
                set(field.rowId, { label, ...(follows ? { key: uniqueKey(label, field.rowId) } : {}) });
              }}
            />
          </label>
          <label className="flex w-36 flex-col gap-1 text-xs">
            Variable
            <input
              className="input input-sm w-full font-mono"
              maxLength={40}
              value={field.key}
              onChange={(event) => set(field.rowId, { key: event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "") })}
            />
          </label>
          <label className="flex w-28 flex-col gap-1 text-xs">
            Tipo
            <select className="select select-sm w-full" value={field.kind} onChange={(event) => set(field.rowId, { kind: event.target.value as FieldKind, value: "" })}>
              {FIELD_KINDS.map((kind) => (
                <option key={kind.value} value={kind.value}>
                  {kind.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex w-36 flex-col gap-1 text-xs">
            Valor propuesto
            <FieldInput field={field} value={field.value} onChange={(value) => set(field.rowId, { value })} />
          </label>
          <label className="flex h-8 items-center gap-2 text-xs">
            <input type="checkbox" className="checkbox checkbox-sm" checked={field.required} onChange={(event) => set(field.rowId, { required: event.target.checked })} />
            Obligatorio
          </label>
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-square text-error"
            aria-label={`Quitar ${field.label || "dato"}`}
            onClick={() => onChange(fields.filter((item) => item.rowId !== field.rowId))}
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </button>
        </div>
      ))}
      <button
        type="button"
        className="btn btn-outline btn-xs self-start"
        disabled={fields.length >= 30}
        onClick={() => onChange([...fields, { rowId: nextId(), key: "", label: "", kind: "text", required: false, value: "" }])}
      >
        <Plus className="size-3" aria-hidden="true" /> Agregar dato
      </button>
    </div>
  );
}

/** Captura de un dato según su tipo; la usan el diseñador y el diálogo para generar. */
export function FieldInput({ field, value, onChange }: { field: Pick<IDocumentField, "kind" | "required">; value: string; onChange: (value: string) => void }) {
  if (field.kind === "multiline") return <textarea className="textarea textarea-sm w-full" rows={2} maxLength={2000} value={value} onChange={(event) => onChange(event.target.value)} />;
  const numeric = field.kind === "money" || field.kind === "number";
  return (
    <input
      className="input input-sm w-full"
      type={field.kind === "date" ? "date" : numeric ? "number" : "text"}
      min={numeric ? 0 : undefined}
      step={field.kind === "money" ? "0.01" : numeric ? "any" : undefined}
      maxLength={numeric ? undefined : 2000}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
