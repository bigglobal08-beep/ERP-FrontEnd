"use client";

import { ArrowDown, ArrowUp, Bold, BringToFront, Copy, SendToBack, Trash2 } from "lucide-react";
import { useRef } from "react";
import {
  CANVAS_ZONES,
  COLUMN_LABELS,
  ELEMENT_LABELS,
  ZONE_INFO,
  type CanvasColumn,
  type CanvasElement,
  type CanvasLayout,
  type CanvasSelection,
  type CanvasTable,
  type CanvasZone,
  isLabelType,
  type ICanvasGroup,
} from "@/lib/documentCanvas/interface";
import type { CanvasDesigner } from "@/lib/documentCanvas/designer";
import { barcodeCapacity, keepInside, LABEL_SIZES, minSizeOf, PAPERS, paperOf, resizeLabel, resizePage, setElements, setZoneHeight, toggleColumn, toMm, tooManySignatures, updateElement } from "@/lib/documentCanvas/layout";
import { AlignInput, ColorInput, Field, MmInput, NumberInput } from "./controls";

type Change = (update: (layout: CanvasLayout) => CanvasLayout, tag?: string | null) => void;

/** Panel de la derecha: propiedades de lo seleccionado, o de la hoja si no hay nada. */
export default function CanvasInspector({
  layout,
  selection,
  group,
  designer,
  brandColor,
  onChange,
  onSelect,
  onDuplicate,
  onRemove,
}: {
  layout: CanvasLayout;
  selection: CanvasSelection;
  group: ICanvasGroup;
  designer: CanvasDesigner;
  brandColor: string;
  onChange: Change;
  onSelect: (selection: CanvasSelection) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  if (selection?.kind === "table") return <TablePanel layout={layout} group={group} brandColor={brandColor} onChange={onChange} />;
  const element = selection && layout.zones[selection.zone].elements[selection.index];
  if (!selection || !element) return isLabelType(group.type) ? <LabelPanel layout={layout} onChange={onChange} /> : <PagePanel layout={layout} hints={designer.zoneHints} onChange={onChange} />;
  return (
    <ElementPanel
      // Al cambiar de elemento, los campos a medio escribir no pasan al siguiente
      key={`${selection.zone}-${selection.index}`}
      layout={layout}
      zone={selection.zone}
      index={selection.index}
      element={element}
      group={group}
      designer={designer}
      brandColor={brandColor}
      onChange={onChange}
      onSelect={onSelect}
      onDuplicate={onDuplicate}
      onRemove={onRemove}
    />
  );
}

function LabelPanel({ layout, onChange }: { layout: CanvasLayout; onChange: Change }) {
  const { width, height } = layout.page;
  const size = LABEL_SIZES.find((item) => Math.abs(item.width - width) < 1 && Math.abs(item.height - height) < 1);
  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-semibold">Etiqueta</h3>
      <Field label="Medida (ancho × alto)">
        <select
          className="select select-sm w-full"
          value={size?.key ?? "custom"}
          onChange={(event) => {
            const next = LABEL_SIZES.find((item) => item.key === event.target.value);
            if (next) onChange((current) => resizeLabel(current, next.width, next.height));
          }}
        >
          {LABEL_SIZES.map((item) => (
            <option key={item.key} value={item.key}>
              {item.label}
            </option>
          ))}
          <option value="custom" disabled={!!size}>
            A la medida
          </option>
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <MmInput label="Ancho" value={width} min={36} max={1224} onChange={(value) => onChange((current) => resizeLabel(current, value, current.page.height))} />
        <MmInput label="Alto" value={height} min={36} max={1224} onChange={(value) => onChange((current) => resizeLabel(current, current.page.width, value))} />
      </div>
      <p className="text-base-content/60 text-xs">
        Debe ser la medida del rollo. En la impresora elige ese mismo tamaño de papel e imprime al 100 %, sin ajustar a la página. Al cambiarla, el contenido se acomoda solo.
      </p>
    </div>
  );
}

function PagePanel({ layout, hints, onChange }: { layout: CanvasLayout; hints: CanvasDesigner["zoneHints"]; onChange: Change }) {
  const { page } = layout;
  const { key, landscape } = paperOf(page);
  const setPaper = (paperKey: string, turned: boolean) => {
    const paper = PAPERS.find((item) => item.key === paperKey);
    if (paper) onChange((current) => resizePage(current, turned ? paper.height : paper.width, turned ? paper.width : paper.height));
    else if (turned !== landscape) onChange((current) => resizePage(current, page.height, page.width));
  };
  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-semibold">Hoja</h3>
      <Field label="Papel">
        <select className="select select-sm w-full" value={key} onChange={(event) => setPaper(event.target.value, landscape)}>
          {PAPERS.map((paper) => (
            <option key={paper.key} value={paper.key}>
              {paper.label}
            </option>
          ))}
          <option value="custom" disabled={key !== "custom"}>
            A la medida
          </option>
        </select>
      </Field>
      <Field label="Orientación">
        <select className="select select-sm w-full" value={landscape ? "landscape" : "portrait"} onChange={(event) => setPaper(key, event.target.value === "landscape")}>
          <option value="portrait">Vertical</option>
          <option value="landscape">Horizontal</option>
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <MmInput label="Ancho" value={page.width} min={144} max={1224} onChange={(width) => onChange((current) => resizePage(current, width, current.page.height))} />
        <MmInput label="Alto" value={page.height} min={144} max={1224} onChange={(height) => onChange((current) => resizePage(current, current.page.width, height))} />
      </div>
      <p className="text-base-content/60 text-xs">Al cambiar el ancho, el contenido se acomoda solo.</p>
      <h3 className="mt-2 font-semibold">Alto de cada zona</h3>
      <div className="grid grid-cols-2 gap-2">
        {CANVAS_ZONES.map((zone) => (
          <MmInput key={zone} label={ZONE_INFO[zone].label} value={layout.zones[zone].height} max={page.height} onChange={(height) => onChange((current) => setZoneHeight(current, zone, height))} />
        ))}
      </div>
      <ul className="text-base-content/60 list-disc pl-4 text-xs">
        {CANVAS_ZONES.map((zone) => (
          <li key={zone}>
            <strong>{ZONE_INFO[zone].label}:</strong> {hints[zone].toLowerCase()}.
          </li>
        ))}
      </ul>
    </div>
  );
}

function ElementPanel({
  layout,
  zone,
  index,
  element,
  group,
  designer,
  brandColor,
  onChange,
  onSelect,
  onDuplicate,
  onRemove,
}: {
  layout: CanvasLayout;
  zone: CanvasZone;
  index: number;
  element: CanvasElement;
  group: ICanvasGroup;
  designer: CanvasDesigner;
  brandColor: string;
  onChange: Change;
  onSelect: (selection: CanvasSelection) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const area = useRef<HTMLTextAreaElement>(null);
  const { variables } = group;
  // Bloque obligatorio: siempre visible y solo en las zonas donde va
  const required = group.requiredElements.find((item) => item.type === element.type);
  const flowing = element.type === "data" || element.type === "signatures";
  const zones = required?.zones ?? (flowing ? (["intro", "closing"] as CanvasZone[]) : element.type === "totals" ? (["closing"] as CanvasZone[]) : CANVAS_ZONES);
  const label = isLabelType(group.type);
  const { elements, height: zoneHeight } = layout.zones[zone];
  const { width: pageWidth } = layout.page;
  const min = minSizeOf(element.type);
  const set = (next: CanvasElement, tag: string | null = null) => onChange((current) => updateElement(current, zone, index, next), tag && `${tag}-${zone}-${index}`);
  const setBox = (part: Partial<CanvasElement>) => set(keepInside({ ...element, ...part } as CanvasElement, pageWidth, zoneHeight, min));

  /** Cambia qué queda encima de qué. */
  const reorder = (to: number) => {
    const rest = elements.filter((_item, position) => position !== index);
    onChange((current) => setElements(current, zone, [...rest.slice(0, to), element, ...rest.slice(to)]));
    onSelect({ kind: "element", zone, index: to });
  };
  const moveToZone = (target: CanvasZone) => {
    const height = Math.max(layout.zones[target].height, element.y + element.height);
    onChange((current) => {
      const without = setElements(current, zone, elements.filter((_item, position) => position !== index));
      return { ...without, zones: { ...without.zones, [target]: { height, elements: [...without.zones[target].elements, element] } } };
    });
    onSelect({ kind: "element", zone: target, index: layout.zones[target].elements.length });
  };
  const insert = (key: string) => {
    if (element.type !== "text" || !key) return;
    const start = area.current?.selectionStart ?? element.text.length;
    const end = area.current?.selectionEnd ?? start;
    set({ ...element, text: `${element.text.slice(0, start)}{${key}}${element.text.slice(end)}` });
    requestAnimationFrame(() => {
      area.current?.focus();
      area.current?.setSelectionRange(start + key.length + 2, start + key.length + 2);
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-1">
        <h3 className="font-semibold">{ELEMENT_LABELS[element.type]}</h3>
        <div className="flex">
          <button type="button" title="Traer al frente" aria-label="Traer al frente" className="btn btn-ghost btn-xs px-1.5" disabled={index === elements.length - 1} onClick={() => reorder(elements.length - 1)}>
            <BringToFront className="size-4" />
          </button>
          <button type="button" title="Enviar atrás" aria-label="Enviar atrás" className="btn btn-ghost btn-xs px-1.5" disabled={index === 0} onClick={() => reorder(0)}>
            <SendToBack className="size-4" />
          </button>
          <button type="button" title="Duplicar (Ctrl + D)" aria-label="Duplicar" className="btn btn-ghost btn-xs px-1.5" onClick={onDuplicate}>
            <Copy className="size-4" />
          </button>
          <button type="button" title="Quitar (Supr)" aria-label="Quitar" className="btn btn-ghost btn-xs text-error px-1.5" onClick={onRemove}>
            <Trash2 className="size-4" />
          </button>
        </div>
      </div>

      {element.type === "text" && (
        <>
          <Field label="Texto">
            <textarea ref={area} className="textarea textarea-sm w-full" rows={4} maxLength={5000} value={element.text} onChange={(event) => set({ ...element, text: event.target.value }, "text")} />
          </Field>
          <Field label="Insertar un dato del documento">
            <select className="select select-sm w-full" value="" onChange={(event) => insert(event.target.value)}>
              <option value="">Elige el dato</option>
              {variables.map((variable) => (
                <option key={variable.key} value={variable.key}>
                  {variable.label}
                </option>
              ))}
            </select>
          </Field>
          <p className="text-base-content/60 text-xs">**Entre asteriscos** va en negritas. Un renglón cuyo dato viene vacío no sale.</p>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Tamaño de letra">
              <NumberInput value={element.size} min={5} max={72} step={0.5} onChange={(size) => set({ ...element, size })} />
            </Field>
            <AlignInput value={element.align} onChange={(align) => set({ ...element, align })} />
          </div>
          <button type="button" aria-pressed={element.bold} className={`btn btn-sm ${element.bold ? "btn-active" : ""}`} onClick={() => set({ ...element, bold: !element.bold })}>
            <Bold className="size-4" /> Todo en negritas
          </button>
          <ColorInput label="Color" value={element.color} brand={brandColor} onChange={(color) => set({ ...element, color: color ?? "brand" }, "color")} />
        </>
      )}
      {(element.type === "logo" || element.type === "image") && <AlignInput value={element.align} onChange={(align) => set({ ...element, align })} />}
      {element.type === "logo" && designer.employee && (
        <Field label="Cuál logo">
          <select className="select select-sm w-full" value={element.slot ?? "primary"} onChange={(event) => set({ ...element, slot: event.target.value === "secondary" ? "secondary" : "primary" })}>
            <option value="primary">Principal</option>
            <option value="secondary">Secundario</option>
          </select>
        </Field>
      )}
      {element.type === "text" && designer.employee && (zone === "intro" || zone === "closing") && /\{paginas?\}/.test(element.text) && (
        <p className="text-warning text-xs">El número y el total de páginas solo salen en Encabezado y Pie.</p>
      )}
      {element.type === "text" && (label || designer.employee) && (
        <label className="flex cursor-pointer items-center gap-2">
          <input type="checkbox" className="checkbox checkbox-sm" checked={!!element.shrink} onChange={(event) => set({ ...element, shrink: event.target.checked })} />
          Achicar la letra si no cabe
        </label>
      )}
      {(element.type === "barcode" || element.type === "qr") && (
        <Field label="Qué se lee al escanear">
          <select className="select select-sm w-full" value={element.value} onChange={(event) => set({ ...element, value: event.target.value })}>
            {!variables.some((variable) => `{${variable.key}}` === element.value) && <option value={element.value}>{element.value}</option>}
            {variables.map((variable) => (
              <option key={variable.key} value={`{${variable.key}}`}>
                {variable.label}
              </option>
            ))}
          </select>
        </Field>
      )}
      {element.type === "barcode" && (
        <>
          <label className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" className="checkbox checkbox-sm" checked={element.showText} onChange={(event) => set({ ...element, showText: event.target.checked })} />
            Escribir el código abajo
          </label>
          <p className={`text-xs ${barcodeCapacity(element.width) < 12 ? "text-warning" : "text-base-content/60"}`}>
            Con este ancho se lee bien un código de hasta {barcodeCapacity(element.width)} letras. Si los tuyos son más largos, ensánchalo o usa un QR.
          </p>
        </>
      )}
      {element.type === "qr" && Math.min(element.width, element.height) < 42 && <p className="text-warning text-xs">Muy chico: puede no leerse. Déjalo de al menos 15 mm.</p>}
      {element.type === "line" && <ColorInput label="Color" value={element.color} brand={brandColor} onChange={(color) => set({ ...element, color: color ?? "brand" }, "color")} />}
      {element.type === "rect" && (
        <>
          <ColorInput label="Relleno" optional value={element.fill} brand={brandColor} onChange={(fill) => set({ ...element, fill }, "fill")} />
          <ColorInput label="Borde" optional value={element.border} brand={brandColor} onChange={(border) => set({ ...element, border }, "border")} />
        </>
      )}
      {element.type === "fiscal" && (
        <>
          <p className="text-base-content/60 text-xs">El QR conserva la medida que pide el SAT. Los sellos crecen hacia abajo: dale todo el ancho que puedas.</p>
          <Field label="Tamaño de letra">
            <NumberInput value={element.size} min={5} max={9} step={0.5} onChange={(size) => set({ ...element, size })} />
          </Field>
        </>
      )}
      {element.type === "places" && (
        <>
          <Field label="Tamaño de letra">
            <NumberInput value={element.size} min={5} max={12} step={0.5} onChange={(size) => set({ ...element, size })} />
          </Field>
          <ColorInput label="Fondo de los títulos" optional value={element.fill} brand={brandColor} onChange={(fill) => set({ ...element, fill }, "fill")} />
        </>
      )}
      {element.type === "data" && (
        <>
          <p className="text-base-content/60 text-xs">Los datos los pone cada documento. Crece hacia abajo con ellos y empuja lo que siga.</p>
          <Field label="Tamaño de letra">
            <NumberInput value={element.size} min={5} max={16} step={0.5} onChange={(size) => set({ ...element, size })} />
          </Field>
          <ColorInput label="Fondo" optional value={element.fill} brand={brandColor} onChange={(fill) => set({ ...element, fill }, "fill")} />
        </>
      )}
      {element.type === "signatures" && (
        <>
          <p className="text-base-content/60 text-xs">Salen las firmas que lleve cada documento, con el nombre de quien firma.</p>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Firmas por renglón">
              <select className="select select-sm w-full" value={element.perRow} onChange={(event) => set({ ...element, perRow: Number(event.target.value) })}>
                {[1, 2, 3, 4].map((count) => (
                  <option key={count}>{count}</option>
                ))}
              </select>
            </Field>
            <Field label="Tamaño de letra">
              <NumberInput value={element.size} min={5} max={16} step={0.5} onChange={(size) => set({ ...element, size })} />
            </Field>
          </div>
          {tooManySignatures(element) && <p className="text-warning text-xs">Son demasiadas por renglón para este ancho: pon menos o hazlas más anchas.</p>}
        </>
      )}
      {required && element.width < required.minWidth && <p className="text-warning text-xs">Muy angosto para leerse: dale al menos {Math.ceil(toMm(required.minWidth))} mm.</p>}
      {element.type === "totals" && (
        <>
          <Field label="Tamaño de letra">
            <NumberInput value={element.size} min={6} max={16} step={0.5} onChange={(size) => set({ ...element, size })} />
          </Field>
          <ColorInput label="Fondo del total" optional value={element.fill} brand={brandColor} onChange={(fill) => set({ ...element, fill }, "fill")} />
        </>
      )}

      <div className="grid grid-cols-2 gap-2">
        <MmInput label="Izquierda" value={element.x} max={pageWidth} onChange={(x) => setBox({ x })} />
        <MmInput label="Arriba" value={element.y} max={zoneHeight} onChange={(y) => setBox({ y })} />
        <MmInput label="Ancho" value={element.width} min={min} max={pageWidth} onChange={(width) => setBox({ width })} />
        <MmInput label="Alto" value={element.height} min={min} max={zoneHeight} onChange={(height) => setBox({ height })} />
      </div>
      {!label && zones.length > 1 && (
        <Field label="Zona">
            <select className="select select-sm w-full" value={zone} onChange={(event) => moveToZone(event.target.value as CanvasZone)}>
              {zones.map((item) => (
                <option key={item} value={item}>
                  {ZONE_INFO[item].label}
                </option>
              ))}
            </select>
          </Field>
      )}
      {element.type !== "totals" && !required && (
          <Field label="Mostrar">
            <select className="select select-sm w-full" value={element.onlyIf ?? ""} onChange={(event) => set({ ...element, onlyIf: event.target.value || undefined })}>
              <option value="">Siempre</option>
              {variables.map((variable) => (
                <option key={variable.key} value={variable.key}>
                  Solo si hay: {variable.label}
                </option>
              ))}
            </select>
          </Field>
      )}
    </div>
  );
}

function TablePanel({ layout, group, brandColor, onChange }: { layout: CanvasLayout; group: ICanvasGroup; brandColor: string; onChange: Change }) {
  const { table, page } = layout;
  const set = (part: Partial<CanvasTable>, tag: string | null = null) => onChange((current) => ({ ...current, table: { ...current.table, ...part } }), tag);
  const setColumn = (key: CanvasColumn["key"], part: Partial<CanvasColumn>, tag: string | null = null) =>
    set({ columns: table.columns.map((column) => (column.key === key ? { ...column, ...part } : column)) }, tag);
  const move = (index: number, step: -1 | 1) => {
    const columns = [...table.columns];
    [columns[index], columns[index + step]] = [columns[index + step], columns[index]];
    set({ columns });
  };
  const used = table.columns.reduce((sum, column) => sum + column.width, 0);
  const free = page.width - table.x - used;
  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-semibold">Renglones</h3>
      <div className="flex flex-col gap-2">
        {table.columns.map((column, index) => (
          <div key={column.key} className="border-base-300 rounded-box flex flex-col gap-2 border p-2">
            <div className="flex items-center gap-1">
              <input
                aria-label={`Título de ${COLUMN_LABELS[column.key]}`}
                className="input input-sm min-w-0 flex-1"
                maxLength={40}
                value={column.label}
                placeholder={COLUMN_LABELS[column.key]}
                onChange={(event) => setColumn(column.key, { label: event.target.value }, `label-${column.key}`)}
              />
              <button type="button" title="Mover a la izquierda" aria-label="Mover a la izquierda" className="btn btn-ghost btn-xs px-1" disabled={!index} onClick={() => move(index, -1)}>
                <ArrowUp className="size-3.5" />
              </button>
              <button type="button" title="Mover a la derecha" aria-label="Mover a la derecha" className="btn btn-ghost btn-xs px-1" disabled={index === table.columns.length - 1} onClick={() => move(index, 1)}>
                <ArrowDown className="size-3.5" />
              </button>
              {!group.requiredColumns.includes(column.key) && (
                <button type="button" title="Quitar columna" aria-label="Quitar columna" className="btn btn-ghost btn-xs text-error px-1" onClick={() => onChange((current) => toggleColumn(current, column.key, COLUMN_LABELS[column.key]))}>
                  <Trash2 className="size-3.5" />
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <MmInput label="Ancho" value={column.width} min={16} max={column.width + Math.max(0, free)} onChange={(width) => setColumn(column.key, { width })} />
              <AlignInput value={column.align} onChange={(align) => setColumn(column.key, { align })} />
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-1">
        {group.columns.filter((key) => !table.columns.some((column) => column.key === key)).map((key) => (
          <button key={key} type="button" className="btn btn-outline btn-xs" onClick={() => onChange((current) => toggleColumn(current, key, COLUMN_LABELS[key]))}>
            + {COLUMN_LABELS[key]}
          </button>
        ))}
      </div>
      <p className="text-base-content/60 text-xs">Una columna nueva toma su ancho de la descripción. La de descuento solo sale si algún renglón lo tiene.</p>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Tamaño de letra">
          <NumberInput value={table.size} min={5} max={14} step={0.5} onChange={(size) => set({ size })} />
        </Field>
        <MmInput label="Izquierda" value={table.x} max={Math.max(0, page.width - used)} onChange={(x) => set({ x })} />
      </div>
      <ColorInput label="Fondo de los títulos" optional value={table.headerFill} brand={brandColor} onChange={(headerFill) => set({ headerFill }, "headerFill")} />
      <Field label="Líneas">
        <select className="select select-sm w-full" value={table.borders} onChange={(event) => set({ borders: event.target.value as CanvasTable["borders"] })}>
          <option value="rows">Entre renglones</option>
          <option value="grid">Cuadrícula</option>
          <option value="none">Sin líneas</option>
        </select>
      </Field>
      <label className="flex cursor-pointer items-center gap-2">
        <input type="checkbox" className="checkbox checkbox-sm" checked={table.striped} onChange={(event) => set({ striped: event.target.checked })} />
        Sombrear un renglón sí y uno no
      </label>
    </div>
  );
}
