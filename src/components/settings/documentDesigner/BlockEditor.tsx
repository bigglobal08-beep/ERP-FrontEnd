"use client";

import { ChevronDown, ChevronUp, Copy, Plus, Trash2, X } from "lucide-react";
import type { FocusEvent } from "react";
import { BLOCK_LABELS, type DocumentBlock, type IDocumentGroup, type TextAlign } from "@/lib/documentDesigner/interface";

type Editable = HTMLInputElement | HTMLTextAreaElement;
/** Recuerda el campo con el cursor: ahí se insertan las variables. */
export type FocusHandler = (element: Editable, apply: (value: string) => void) => void;

const ALIGNS: { value: TextAlign; label: string }[] = [
  { value: "left", label: "Izquierda" },
  { value: "center", label: "Centro" },
  { value: "right", label: "Derecha" },
  { value: "justify", label: "Justificado" },
];

/** Un bloque del documento: su contenido y los botones para moverlo, duplicarlo o quitarlo. */
export default function BlockEditor({
  block,
  group,
  first,
  last,
  onChange,
  onMove,
  onDuplicate,
  onRemove,
  onFocusField,
}: {
  block: DocumentBlock;
  group: IDocumentGroup;
  first: boolean;
  last: boolean;
  onChange: (block: DocumentBlock) => void;
  onMove: (step: -1 | 1) => void;
  onDuplicate: () => void;
  onRemove: () => void;
  onFocusField: FocusHandler;
}) {
  const focus = (apply: (value: string) => void) => (event: FocusEvent<Editable>) => onFocusField(event.currentTarget, apply);
  const align = (value: TextAlign, apply: (value: TextAlign) => void) => (
    <select className="select select-xs w-28" aria-label="Alineación" value={value} onChange={(event) => apply(event.target.value as TextAlign)}>
      {ALIGNS.map((item) => (
        <option key={item.value} value={item.value}>
          {item.label}
        </option>
      ))}
    </select>
  );

  return (
    <div className="border-base-300 bg-base-100 rounded-box border p-3">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold">{BLOCK_LABELS[block.type]}</span>
        {block.type === "heading" && align(block.align, (value) => onChange({ ...block, align: value }))}
        {block.type === "text" && (
          <>
            {align(block.align, (value) => onChange({ ...block, align: value }))}
            <select className="select select-xs w-20" aria-label="Tamaño de letra" value={block.size} onChange={(event) => onChange({ ...block, size: Number(event.target.value) })}>
              {[7, 8, 9, 10, 11, 12, 14, 16].map((size) => (
                <option key={size} value={size}>
                  {size} pt
                </option>
              ))}
            </select>
          </>
        )}
        {block.type === "clauses" && (
          <select
            className="select select-xs w-36"
            aria-label="Numeración"
            value={block.numbering}
            onChange={(event) => onChange({ ...block, numbering: event.target.value as "number" | "ordinal" })}
          >
            <option value="number">1, 2, 3</option>
            <option value="ordinal">PRIMERA, SEGUNDA</option>
          </select>
        )}
        <div className="ml-auto flex">
          <button type="button" className="btn btn-ghost btn-xs btn-square" aria-label="Subir" title="Subir" disabled={first} onClick={() => onMove(-1)}>
            <ChevronUp className="size-4" aria-hidden="true" />
          </button>
          <button type="button" className="btn btn-ghost btn-xs btn-square" aria-label="Bajar" title="Bajar" disabled={last} onClick={() => onMove(1)}>
            <ChevronDown className="size-4" aria-hidden="true" />
          </button>
          <button type="button" className="btn btn-ghost btn-xs btn-square" aria-label="Duplicar" title="Duplicar" onClick={onDuplicate}>
            <Copy className="size-3.5" aria-hidden="true" />
          </button>
          <button type="button" className="btn btn-ghost btn-xs btn-square text-error" aria-label="Quitar" title="Quitar" onClick={onRemove}>
            <Trash2 className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {block.type === "heading" && (
        <input
          className="input input-sm w-full"
          maxLength={300}
          aria-label="Título"
          value={block.text}
          onFocus={focus((text) => onChange({ ...block, text }))}
          onChange={(event) => onChange({ ...block, text: event.target.value })}
        />
      )}
      {(block.type === "text" || block.type === "clauses") && (
        <>
          <textarea
            className="textarea w-full"
            rows={block.type === "clauses" ? 8 : 4}
            maxLength={block.type === "clauses" ? 30000 : 10000}
            aria-label={BLOCK_LABELS[block.type]}
            value={block.text}
            onFocus={focus((text) => onChange({ ...block, text }))}
            onChange={(event) => onChange({ ...block, text: event.target.value })}
          />
          <p className="text-base-content/60 mt-1 text-xs">
            {block.type === "clauses" ? "Deja un renglón en blanco entre cláusulas; se numeran solas. " : ""}
            Negritas: **texto**
          </p>
        </>
      )}
      {block.type === "data" && (
        <div className="flex flex-col gap-1">
          {block.rows.map((row, index) => {
            const set = (change: Partial<typeof row>) => onChange({ ...block, rows: block.rows.map((item, position) => (position === index ? { ...item, ...change } : item)) });
            return (
              <div key={index} className="flex gap-1">
                <input
                  className="input input-sm w-2/5"
                  maxLength={200}
                  placeholder="Concepto"
                  aria-label={`Concepto ${index + 1}`}
                  value={row.label}
                  onFocus={focus((label) => set({ label }))}
                  onChange={(event) => set({ label: event.target.value })}
                />
                <input
                  className="input input-sm min-w-0 flex-1"
                  maxLength={1000}
                  placeholder="Valor o {variable}"
                  aria-label={`Valor ${index + 1}`}
                  value={row.value}
                  onFocus={focus((value) => set({ value }))}
                  onChange={(event) => set({ value: event.target.value })}
                />
                <button
                  type="button"
                  className="btn btn-ghost btn-sm btn-square"
                  aria-label={`Quitar renglón ${index + 1}`}
                  disabled={block.rows.length === 1}
                  onClick={() => onChange({ ...block, rows: block.rows.filter((_item, position) => position !== index) })}
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            );
          })}
          <button type="button" className="btn btn-ghost btn-xs self-start" disabled={block.rows.length >= 40} onClick={() => onChange({ ...block, rows: [...block.rows, { label: "", value: "" }] })}>
            <Plus className="size-3" aria-hidden="true" /> Renglón
          </button>
        </div>
      )}
      {block.type === "lines" && (
        <div className="flex flex-wrap gap-4 text-sm">
          <span className="text-base-content/70">SKU, descripción, cantidad y unidad.</span>
          {group.hasPrices && (
            <label className="flex items-center gap-2">
              <input type="checkbox" className="checkbox checkbox-sm" checked={block.prices} onChange={(event) => onChange({ ...block, prices: event.target.checked })} />
              Precios
            </label>
          )}
          {group.hasSerials && (
            <label className="flex items-center gap-2">
              <input type="checkbox" className="checkbox checkbox-sm" checked={block.serials} onChange={(event) => onChange({ ...block, serials: event.target.checked })} />
              Series o lote
            </label>
          )}
        </div>
      )}
      {block.type === "totals" && <p className="text-base-content/70 text-sm">Subtotal, impuestos y total del documento.</p>}
      {block.type === "signatures" && (
        <div className="grid gap-2 sm:grid-cols-2">
          {block.items.map((item, index) => {
            const set = (value: string) => onChange({ ...block, items: block.items.map((current, position) => (position === index ? value : current)) });
            return (
              <div key={index} className="flex gap-1">
                <textarea
                  className="textarea textarea-sm min-w-0 flex-1"
                  rows={2}
                  maxLength={300}
                  placeholder={"Nombre\nCargo"}
                  aria-label={`Firma ${index + 1}`}
                  value={item}
                  onFocus={focus(set)}
                  onChange={(event) => set(event.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-ghost btn-xs btn-square"
                  aria-label={`Quitar firma ${index + 1}`}
                  disabled={block.items.length === 1}
                  onClick={() => onChange({ ...block, items: block.items.filter((_item, position) => position !== index) })}
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            );
          })}
          {block.items.length < 4 && (
            <button type="button" className="btn btn-ghost btn-xs self-center justify-self-start" onClick={() => onChange({ ...block, items: [...block.items, ""] })}>
              <Plus className="size-3" aria-hidden="true" /> Firma
            </button>
          )}
        </div>
      )}
      {block.type === "space" && (
        <select className="select select-sm w-40" aria-label="Tamaño del espacio" value={block.height} onChange={(event) => onChange({ ...block, height: Number(event.target.value) })}>
          {[...new Set([10, 20, 40, 80, 160, block.height])]
            .sort((a, b) => a - b)
            .map((height) => (
              <option key={height} value={height}>
                {height} puntos
              </option>
            ))}
        </select>
      )}
      {block.type === "pageBreak" && <p className="text-base-content/70 text-sm">Lo que sigue empieza en otra página.</p>}
    </div>
  );
}
