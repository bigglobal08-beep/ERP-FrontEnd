"use client";

import { Calculator, CheckCircle2, Image as ImageIcon, ImagePlus, Barcode, MapPin, Minus, PenLine, QrCode, ShieldCheck, Redo2, RefreshCw, Square, Table2, Type, Undo2, X } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";
import { modalConfirm, modalError, withLoading } from "@/components/ui/modal/modal";
import type { CanvasDesigner } from "@/lib/documentCanvas/designer";
import { ELEMENT_LABELS, type CanvasElementType, type CanvasLayout, type CanvasSelection, type CanvasZone, isLabelType, type ICanvasGroup } from "@/lib/documentCanvas/interface";
import { addElement, imageElement, imageKeys, keepInside, minSizeOf, missingRequired, narrowIssue, newElement, setElements, updateElement } from "@/lib/documentCanvas/layout";
import { requestPdf } from "@/lib/documentDesigner/requestPdf";
import CanvasInspector from "./CanvasInspector";
import CanvasSheet, { DRAG_TYPE, type SheetBrand } from "./CanvasSheet";
import useCanvasHistory from "./useCanvasHistory";

/** id null = nuevo. */
export type CanvasDraft = { id: string | null; name: string; layout: CanvasLayout };
/** Lo que se arrastra o se agrega desde la paleta. */
type NewItem = { type: Exclude<CanvasElementType, "image">; text?: string };

const PALETTE_ICONS: Record<NewItem["type"], typeof Type> = {
  text: Type,
  logo: ImageIcon,
  line: Minus,
  rect: Square,
  totals: Calculator,
  barcode: Barcode,
  qr: QrCode,
  places: MapPin,
  fiscal: ShieldCheck,
  data: Table2,
  signatures: PenLine,
};
/** RH: textos legales del formato; se editan aparte, en su sección. */
const TEXT_VARIABLES = ["titulo", "textoInicial", "textoFinal", "pie"];
const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3];
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** Editor de un formato a pantalla completa: paleta, hoja y propiedades. */
export default function CanvasEditor({
  group,
  draft,
  brand,
  designer,
  onClose,
  onSaved,
  onEditTexts,
}: {
  group: ICanvasGroup;
  draft: CanvasDraft;
  brand: SheetBrand;
  designer: CanvasDesigner;
  onClose: () => void;
  onSaved: () => void;
  /** RH: ir a los textos del formato. */
  onEditTexts?: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { layout, change, undo, redo, canUndo, canRedo } = useCanvasHistory(draft.layout);
  const [name, setName] = useState(draft.name);
  const [selection, setSelection] = useState<CanvasSelection>(null);
  // null = la hoja completa a lo ancho del espacio que haya
  const [zoom, setZoom] = useState<number | null>(null);
  const [room, setRoom] = useState(800);
  const pane = useRef<HTMLDivElement>(null);
  const [showValues, setShowValues] = useState(true);
  const [view, setView] = useState<"design" | "pdf">("design");
  const [lines, setLines] = useState(3);
  const [pdf, setPdf] = useState<{ url: string } | { error: string } | null>(null);
  const [error, setError] = useState("");
  const [images, setImages] = useState(group.images);
  // Subidas en esta sesión: las que no queden en el diseño guardado se borran del servidor
  const uploaded = useRef<string[]>([]);
  const filePicker = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [initial] = useState(() => JSON.stringify(draft.layout));
  const dirty = name !== draft.name || JSON.stringify(layout) !== initial;
  const { type } = group;
  const label = isLabelType(type);
  // En una etiqueta, el dato para escanear; en un documento, el folio
  const codeText = label ? "{codigo}" : designer.employee ? "{numeroEmpleado}" : "{folio}";
  const missing = missingRequired(layout, group);
  const strict = group.requiredElements.length > 0;
  // Totales, sellos y ubicaciones: solo donde aplican, y los del SAT van una vez
  const palette = designer.palette.filter((item) => {
    // Datos y firmas van una sola vez
    if (item === "data" || item === "signatures") return !Object.values(layout.zones).some((band) => band.elements.some((element) => element.type === item));
    if (item === "fiscal" || item === "places") return missing.some(({ key }) => key === item);
    if (item !== "totals") return true;
    return strict ? missing.some(({ key }) => key === item) : !label;
  });
  const scale = zoom ?? Math.min(label ? 3 : 1.5, Math.max(0.35, Math.floor((room / layout.page.width) * 100) / 100));

  useEffect(() => {
    // Sin cleanup: en StrictMode un close() dispararía onClose y cerraría el diálogo al abrir
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);
  useEffect(() => {
    if (!dirty) return;
    // Aviso del navegador al cerrar o recargar con cambios
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // Espacio para la hoja: cambia con la ventana. Los 120 px son los letreros de las zonas y los márgenes
  useEffect(() => {
    if (view !== "design" || !pane.current) return;
    const observer = new ResizeObserver(([entry]) => setRoom(entry.target.clientWidth - 120));
    observer.observe(pane.current);
    return () => observer.disconnect();
  }, [view]);

  // El PDF real se pide al abrir su pestaña y al cambiar los renglones de ejemplo
  useEffect(() => {
    if (view !== "pdf") return;
    const abort = new AbortController();
    let url = "";
    void (async () => {
      const result = await requestPdf(designer.previewPath, designer.employee ? { type, layout } : { type, layout, lines }, abort.signal);
      if (abort.signal.aborted) return;
      if ("error" in result) return setPdf(result);
      url = URL.createObjectURL(result.blob);
      setPdf({ url });
    })();
    return () => {
      abort.abort();
      if (url) URL.revokeObjectURL(url);
      setPdf(null);
    };
  }, [view, type, layout, lines, designer]);

  const activeZone: CanvasZone = selection?.kind === "element" ? selection.zone : "intro";
  const addImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/png", "image/jpeg"].includes(file.type)) return void modalError("La imagen debe ser PNG o JPG.");
    if (file.size > 2 * 1024 * 1024) return void modalError("La imagen pesa más de 2 MB.");
    const formData = new FormData();
    formData.set("image", file);
    const res = await withLoading(designer.uploadImage(formData), "Subiendo imagen...");
    if (!res.success || !res.data) return void modalError(res.message);
    const image = res.data;
    uploaded.current.push(image.key);
    setImages((value) => ({ ...value, [image.key]: image.url }));
    change((value) => addElement(value, activeZone, imageElement(image), label));
    setSelection({ kind: "element", zone: activeZone, index: layout.zones[activeZone].elements.length });
  };
  /** kept = imágenes del diseño que se guardó; sin guardar, ninguna. */
  const discardUploads = (kept: string[]) => {
    for (const key of uploaded.current) if (!kept.includes(key)) void designer.discardImage(key);
  };

  /** Zona donde sí puede ir lo que se agrega. */
  const targetOf = ({ type: kind, text }: NewItem, zone: CanvasZone): CanvasZone => {
    if (kind === "totals" || kind === "fiscal") return "closing";
    if (kind === "places") return zone === "closing" ? zone : "intro";
    if (kind === "data" && zone !== "closing") return "intro";
    // Al dar clic (sin arrastrar) las firmas van al final
    if (kind === "signatures" && zone !== "intro") return "closing";
    if (designer.employee && /^\{paginas?\}$/.test(text ?? "") && zone !== "header") return "footer";
    return zone;
  };
  const add = (item: NewItem, zone: CanvasZone, at?: { x: number; y: number }) => {
    // Los totales dependen de los renglones: solo van después de ellos
    const target = targetOf(item, zone);
    const created = newElement(item.type, item.text ?? (item.type === "barcode" || item.type === "qr" ? codeText : undefined));
    const element = created.type === "signatures" && group.samples ? { ...created, perRow: group.samples.signaturesPerRow } : created;
    change((current) => addElement(current, target, element, label, target === zone ? at : undefined));
    setSelection({ kind: "element", zone: target, index: layout.zones[target].elements.length });
    setError("");
  };
  const onDropElement = (zone: CanvasZone, payload: string, at: { x: number; y: number }) => {
    try {
      add(JSON.parse(payload) as NewItem, zone, at);
    } catch {
      // Se soltó algo que no es de la paleta
    }
  };

  const current = selection?.kind === "element" ? layout.zones[selection.zone].elements[selection.index] : undefined;
  const remove = () => {
    if (selection?.kind !== "element") return;
    const { zone, index } = selection;
    const next = setElements(layout, zone, layout.zones[zone].elements.filter((_item, position) => position !== index));
    if (missingRequired(next, group).length > missing.length) return setError(designer.required.keep);
    setError("");
    change(() => next);
    setSelection(null);
  };
  const duplicate = () => {
    if (selection?.kind !== "element" || !current || ["fiscal", "places", "data", "signatures"].includes(current.type) || (strict && current.type === "totals")) return;
    const { zone } = selection;
    const copy = keepInside({ ...current, x: current.x + 8, y: current.y + 8 }, layout.page.width, layout.zones[zone].height, minSizeOf(current.type));
    change((value) => setElements(value, zone, [...value.zones[zone].elements, copy]));
    setSelection({ kind: "element", zone, index: layout.zones[zone].elements.length });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement;
    if (view !== "design" || target.closest("input, textarea, select")) return;
    const control = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    const run = (action: () => void) => {
      event.preventDefault();
      action();
    };
    if (control && key === "z") return run(event.shiftKey ? redo : undo);
    if (control && key === "y") return run(redo);
    if (control && key === "d") return run(duplicate);
    if (selection?.kind !== "element" || !current) return;
    if (event.key === "Delete" || event.key === "Backspace") return run(remove);
    const arrow = ARROWS[event.key];
    if (!arrow) return;
    const { zone, index } = selection;
    const step = event.shiftKey ? 10 : 1;
    run(() =>
      change(
        (value) => updateElement(value, zone, index, keepInside({ ...current, x: current.x + arrow[0] * step, y: current.y + arrow[1] * step }, value.page.width, value.zones[zone].height, minSizeOf(current.type))),
        `arrow-${zone}-${index}`,
      ),
    );
  };

  /** false = se quedó en el editor. */
  const close = async () => {
    if (saving) return false;
    if (dirty && !(await modalConfirm("Tienes cambios sin guardar. ¿Cerrar y perderlos?"))) return false;
    discardUploads([]);
    onClose();
    return true;
  };
  const editTexts = async () => {
    if (await close()) onEditTexts?.();
  };
  const save = async () => {
    if (saving) return;
    setError("");
    if (!name.trim()) return setError("Escribe el nombre del formato.");
    if (missing.length) return setError(`${designer.required.missing}: ${missing.map((item) => item.label).join(", ")}.`);
    const narrow = designer.employee && narrowIssue(layout, group);
    if (narrow) return setError(narrow);
    setSaving(true);
    try {
      const body = { name: name.trim(), layout };
      const res = await withLoading(draft.id ? designer.update(draft.id, body) : designer.create(type, body), "Guardando...");
      if (!res.success) return setError(res.fieldErrors?.[0]?.message ?? res.message);
      discardUploads(imageKeys(layout));
      onClose();
      onSaved();
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialog}
      aria-label={`Diseñar ${group.label}`}
      // Enfocable: tras un clic en la hoja, el teclado (flechas, Supr, Ctrl + Z) llega al editor
      tabIndex={-1}
      className="bg-base-200 m-0 h-dvh max-h-none w-screen max-w-none outline-none"
      onCancel={(event) => {
        // Escape quita la selección; el diálogo se cierra solo con sus botones
        event.preventDefault();
        setSelection(null);
      }}
      onClose={onClose}
      onKeyDown={onKeyDown}
    >
      <div className="flex h-full flex-col text-sm">
        <header className="bg-base-100 border-base-300 flex flex-wrap items-center gap-2 border-b px-3 py-2">
          <button type="button" aria-label="Cerrar" className="btn btn-ghost btn-sm btn-circle" onClick={close}>
            <X className="size-4" />
          </button>
          <span className="font-semibold">{group.label}</span>
          <input aria-label="Nombre del formato" className="input input-sm w-56" maxLength={80} placeholder="Nombre del formato *" value={name} onChange={(event) => setName(event.target.value)} />
          <div role="tablist" className="tabs tabs-box tabs-sm">
            <button type="button" role="tab" aria-selected={view === "design"} className={`tab ${view === "design" ? "tab-active" : ""}`} onClick={() => setView("design")}>
              Diseño
            </button>
            <button type="button" role="tab" aria-selected={view === "pdf"} className={`tab ${view === "pdf" ? "tab-active" : ""}`} onClick={() => setView("pdf")}>
              Vista previa
            </button>
          </div>
          {view === "design" ? (
            <>
              <button type="button" title="Deshacer (Ctrl + Z)" aria-label="Deshacer" className="btn btn-ghost btn-sm px-2" disabled={!canUndo} onClick={undo}>
                <Undo2 className="size-4" />
              </button>
              <button type="button" title="Rehacer (Ctrl + Y)" aria-label="Rehacer" className="btn btn-ghost btn-sm px-2" disabled={!canRedo} onClick={redo}>
                <Redo2 className="size-4" />
              </button>
              <select aria-label="Acercamiento" className="select select-sm w-28" value={zoom ?? ""} onChange={(event) => setZoom(Number(event.target.value) || null)}>
                <option value="">Ajustar</option>
                {ZOOMS.map((option) => (
                  <option key={option} value={option}>
                    {Math.round(option * 100)} %
                  </option>
                ))}
              </select>
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" className="toggle toggle-sm" checked={showValues} onChange={(event) => setShowValues(event.target.checked)} />
                Datos de ejemplo
              </label>
            </>
          ) : label || designer.employee ? null : (
            <label className="flex items-center gap-2">
              Renglones de ejemplo
              <select className="select select-sm w-20" value={lines} onChange={(event) => setLines(Number(event.target.value))}>
                {[1, 3, 15, 40, 100].map((count) => (
                  <option key={count}>{count}</option>
                ))}
              </select>
            </label>
          )}
          <div className="ml-auto flex items-center gap-2">
            {error && (
              <p role="alert" className="text-error max-w-md">
                {error}
              </p>
            )}
            <button type="button" className="btn btn-sm" onClick={close} disabled={saving}>
              Cancelar
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={save} disabled={saving || (!dirty && !!draft.id)}>
              Guardar
            </button>
          </div>
        </header>

        {view === "pdf" ? (
          <div className="flex min-h-0 flex-1 items-center justify-center">
            {pdf && "url" in pdf && <iframe title="Vista previa del formato" src={pdf.url} className="size-full bg-white" />}
            {pdf && "error" in pdf && (
              <p role="alert" className="text-error p-6">
                {pdf.error}
              </p>
            )}
            {!pdf && <RefreshCw className="size-6 animate-spin" aria-label="Generando" />}
          </div>
        ) : (
          <div className="grid min-h-0 flex-1 grid-cols-[11rem_minmax(0,1fr)_15rem] xl:grid-cols-[13rem_minmax(0,1fr)_18rem]">
            <aside className="bg-base-100 border-base-300 flex flex-col gap-3 overflow-y-auto border-r p-3">
              <p className="text-base-content/70 text-xs">Arrastra a la hoja, o da clic para agregarlo.</p>
              <div className="grid grid-cols-2 gap-2">
                {palette.map((item) => {
                  const Icon = PALETTE_ICONS[item];
                  return (
                    <button
                      key={item}
                      type="button"
                      draggable
                      className="btn btn-outline btn-sm h-auto flex-col gap-1 py-2 font-normal"
                      onDragStart={(event) => event.dataTransfer.setData(DRAG_TYPE, JSON.stringify({ type: item }))}
                      onClick={() => add({ type: item }, activeZone)}
                    >
                      <Icon className="size-4" aria-hidden="true" />
                      {ELEMENT_LABELS[item]}
                    </button>
                  );
                })}
                <button type="button" title="PNG o JPG de hasta 2 MB" className="btn btn-outline btn-sm h-auto flex-col gap-1 py-2 font-normal" onClick={() => filePicker.current?.click()}>
                  <ImagePlus className="size-4" aria-hidden="true" />
                  {ELEMENT_LABELS.image}
                </button>
                <input ref={filePicker} type="file" accept="image/png,image/jpeg" className="hidden" onChange={addImage} />
              </div>
              {strict &&
                (missing.length ? (
                  <div role="status" className="border-warning rounded-box flex flex-col gap-1 border p-2 text-xs">
                    <strong>{designer.required.missing}</strong>
                    {missing.map((item) =>
                      item.variable ? (
                        <button key={item.key} type="button" className="btn btn-outline btn-xs h-auto justify-start py-1 text-left" onClick={() => add({ type: "text", text: `{${item.key}}` }, designer.employee ? "closing" : "intro")}>
                          + {item.label}
                        </button>
                      ) : (
                        <span key={item.key}>{item.label}</span>
                      ),
                    )}
                    <span className="text-base-content/60">En Inicio o Cierre, y con «Mostrar: siempre».</span>
                  </div>
                ) : (
                  <p role="status" className="text-success flex items-center gap-1 text-xs">
                    <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" /> {designer.required.complete}
                  </p>
                ))}
              <h3 className="font-semibold">{label ? "Datos de la etiqueta" : "Datos del documento"}</h3>
              <ul className="flex flex-col gap-1">
                {group.variables.map((variable, index) => (
                  <li key={variable.key}>
                    {/* Los textos legales vienen juntos: arriba del primero, dónde se editan */}
                    {onEditTexts && TEXT_VARIABLES.includes(variable.key) && !group.variables.slice(0, index).some(({ key }) => TEXT_VARIABLES.includes(key)) && (
                      <p className="text-base-content/70 mb-1 text-xs">
                        Título, textos y pie: este texto se edita en{" "}
                        <button type="button" className="link link-primary" onClick={editTexts}>
                          Textos del formato
                        </button>
                        .
                      </p>
                    )}
                    <button
                      type="button"
                      draggable
                      title={group.examples[variable.key] ? `Ej. ${group.examples[variable.key].split("\n")[0]}` : undefined}
                      className="border-base-300 hover:border-primary w-full cursor-grab rounded border px-2 py-1 text-left text-xs"
                      onDragStart={(event) => event.dataTransfer.setData(DRAG_TYPE, JSON.stringify({ type: "text", text: `{${variable.key}}` }))}
                      onClick={() => add({ type: "text", text: `{${variable.key}}` }, activeZone)}
                    >
                      {variable.label}
                      {group.requiredVariables.includes(variable.key) && <span className="text-base-content/60"> · {designer.required.tag}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </aside>
            <div ref={pane} className="overflow-auto p-6 pl-24">
              <CanvasSheet
                layout={layout}
                label={label}
                samples={group.samples}
                zoneHints={designer.zoneHints}
                scale={scale}
                selection={selection}
                brand={brand}
                images={images}
                examples={group.examples}
                values={showValues ? group.examples : null}
                onSelect={setSelection}
                onChange={change}
                onDropElement={onDropElement}
              />
            </div>
            <aside className="bg-base-100 border-base-300 overflow-y-auto border-l p-3">
              <CanvasInspector
                layout={layout}
                selection={selection}
                group={group}
                designer={designer}
                brandColor={brand.color}
                onChange={change}
                onSelect={setSelection}
                onDuplicate={duplicate}
                onRemove={remove}
              />
            </aside>
          </div>
        )}
      </div>
    </dialog>
  );
}
