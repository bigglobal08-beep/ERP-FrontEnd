"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { createDesignedDocument, updateDesignedDocument } from "@/app/actions/documentDesigner-actions";
import IconLabel from "@/components/ui/IconLabel";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, withLoading } from "@/components/ui/modal/modal";
import {
  BLOCK_LABELS,
  DESIGNER_PREVIEW_PATH,
  fieldVariables,
  type BlockType,
  type DocumentBlock,
  type DocumentContent,
  type IDocumentGroup,
} from "@/lib/documentDesigner/interface";
import { requestPdf } from "@/lib/documentDesigner/requestPdf";
import BlockEditor, { type FocusHandler } from "./BlockEditor";
import FieldsEditor, { type FieldRow } from "./FieldsEditor";

/** id null = nuevo. */
export type DocumentDraft = { id: string | null; content: DocumentContent };
type BlockRow = { rowId: number; block: DocumentBlock };

const newBlock = (type: BlockType, group: IDocumentGroup): DocumentBlock => {
  switch (type) {
    case "heading":
      return { type, text: "", align: "center" };
    case "text":
      return { type, text: "", align: "justify", size: 10 };
    case "clauses":
      return { type, text: "", numbering: "number" };
    case "data":
      return { type, rows: [{ label: "", value: "" }] };
    case "lines":
      return { type, prices: group.hasPrices, serials: group.hasSerials };
    case "signatures":
      return { type, items: ["", ""] };
    case "space":
      return { type, height: 20 };
    default:
      return { type };
  }
};

/** Diseñador de un documento: bloques, datos que se piden al generar y vista previa con datos de ejemplo. */
export default function DesignerDialog({ group, draft, onClose }: { group: IDocumentGroup; draft: DocumentDraft; onClose: () => void }) {
  const router = useRouter();
  const [initial] = useState(() => JSON.stringify(draft.content));
  const [name, setName] = useState(draft.content.name);
  const [header, setHeader] = useState(draft.content.header);
  const [footer, setFooter] = useState(draft.content.footer);
  // Los bloques y los datos llevan un id local: al moverlos no se pierde el foco ni se cruzan los textos
  const [rows, setRows] = useState<BlockRow[]>(() => draft.content.blocks.map((block, index) => ({ rowId: index, block })));
  const [fields, setFields] = useState<FieldRow[]>(() => draft.content.fields.map((field, index) => ({ ...field, rowId: 1000 + index })));
  const counter = useRef(10_000);
  const nextId = () => (counter.current += 1);
  const [tab, setTab] = useState<"blocks" | "fields">("blocks");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const focused = useRef<{ element: HTMLInputElement | HTMLTextAreaElement; apply: (value: string) => void } | null>(null);

  const content = useMemo<DocumentContent>(
    () => ({
      name,
      header,
      footer,
      blocks: rows.map((row) => row.block),
      fields: fields.map(({ key, label, kind, required, value }) => ({ key, label, kind, required, value })),
    }),
    [name, header, footer, rows, fields],
  );
  const dirty = JSON.stringify(content) !== initial;
  const variables = [...fields.filter((field) => field.key).flatMap(fieldVariables), ...group.variables];
  const available = (Object.keys(BLOCK_LABELS) as BlockType[]).filter((type) => (type === "lines" ? group.hasLines : type === "totals" ? group.hasPrices : true));

  // Vista previa: se actualiza al dejar de escribir. El nombre no sale en el PDF
  const { source } = group;
  const previewKey = JSON.stringify({ source, header: content.header, footer: content.footer, blocks: content.blocks, fields: content.fields });
  useEffect(() => {
    const abort = new AbortController();
    const timer = window.setTimeout(async () => {
      setRefreshing(true);
      const result = await requestPdf(DESIGNER_PREVIEW_PATH, JSON.parse(previewKey), abort.signal);
      if (abort.signal.aborted) return;
      setRefreshing(false);
      if ("error" in result) return setPreviewError(result.error);
      setPreviewError("");
      setPreviewUrl(URL.createObjectURL(result.blob));
    }, 900);
    return () => {
      abort.abort();
      window.clearTimeout(timer);
    };
  }, [previewKey]);
  // Libera cada PDF cuando lo reemplaza otro o se cierra el diálogo
  useEffect(() => (previewUrl ? () => URL.revokeObjectURL(previewUrl) : undefined), [previewUrl]);

  const onFocusField: FocusHandler = (element, apply) => {
    focused.current = { element, apply };
  };
  const insertVariable = (key: string) => {
    const target = focused.current;
    if (!target?.element.isConnected) return setError("Pon el cursor en un texto para insertar la variable.");
    setError("");
    const { element, apply } = target;
    const token = `{${key}}`;
    const start = element.selectionStart ?? element.value.length;
    const end = element.selectionEnd ?? start;
    apply(element.value.slice(0, start) + token + element.value.slice(end));
    requestAnimationFrame(() => {
      element.focus();
      element.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const move = (index: number, step: -1 | 1) => {
    const next = [...rows];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    setRows(next);
  };

  const close = async () => {
    if (saving) return;
    if (dirty && !(await modalConfirm("Tienes cambios sin guardar. ¿Cerrar y perderlos?"))) return;
    onClose();
  };

  const save = async () => {
    if (saving) return;
    setError("");
    if (!name.trim()) return setError("Escribe el nombre del documento.");
    if (!rows.length) return setError("Agrega al menos un bloque.");
    if (fields.some((field) => !field.label.trim() || !field.key)) return setError("Escribe el nombre de cada dato, o quítalo.");
    setSaving(true);
    try {
      const body = { ...content, name: name.trim() };
      const res = await withLoading(draft.id ? updateDesignedDocument(draft.id, body) : createDesignedDocument(source, body), "Guardando...");
      if (!res.success) return setError(res.fieldErrors?.[0]?.message ?? res.message);
      onClose();
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormDialog title={`${draft.id ? "Editar" : "Nuevo"} documento · ${group.label}`} wide="xl" persistent onClose={close}>
      <div className="grid gap-4 text-sm lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-medium"><IconLabel>Nombre *</IconLabel></span>
            <input className="input input-sm w-full" maxLength={80} placeholder="Ej. Garantía de equipos" value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" className="checkbox checkbox-sm" checked={header} onChange={(event) => setHeader(event.target.checked)} />
            Encabezado con el logo y los datos de la empresa
          </label>

          <div role="tablist" className="tabs tabs-border">
            <button type="button" role="tab" aria-selected={tab === "blocks"} className={`tab ${tab === "blocks" ? "tab-active" : ""}`} onClick={() => setTab("blocks")}>
              Contenido
            </button>
            <button type="button" role="tab" aria-selected={tab === "fields"} className={`tab ${tab === "fields" ? "tab-active" : ""}`} onClick={() => setTab("fields")}>
              Datos por capturar{fields.length ? ` (${fields.length})` : ""}
            </button>
          </div>

          {tab === "fields" ? (
            <FieldsEditor fields={fields} taken={group.variables.map((item) => item.key)} nextId={nextId} onChange={setFields} />
          ) : (
            <>
              <details className="collapse-arrow bg-base-200 rounded-box collapse">
                <summary className="collapse-title min-h-0 py-2 text-xs font-medium">Variables: se insertan donde está el cursor</summary>
                <div className="collapse-content flex max-h-44 flex-wrap gap-1 overflow-y-auto">
                  {variables.map((variable, index) => (
                    <button
                      key={`${variable.key}-${index}`}
                      type="button"
                      title={variable.example ? `${variable.label} (ej. ${variable.example})` : variable.label}
                      className="btn btn-soft btn-xs font-mono"
                      // Sin quitar el foco del campo: así se conserva la posición del cursor
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => insertVariable(variable.key)}
                    >
                      {`{${variable.key}}`}
                    </button>
                  ))}
                </div>
              </details>
              {rows.map((row, index) => (
                <BlockEditor
                  key={row.rowId}
                  block={row.block}
                  group={group}
                  first={index === 0}
                  last={index === rows.length - 1}
                  onChange={(block) => setRows((current) => current.map((item) => (item.rowId === row.rowId ? { ...item, block } : item)))}
                  onMove={(step) => move(index, step)}
                  onDuplicate={() => setRows([...rows.slice(0, index + 1), { rowId: nextId(), block: structuredClone(row.block) }, ...rows.slice(index + 1)])}
                  onRemove={() => setRows(rows.filter((item) => item.rowId !== row.rowId))}
                  onFocusField={onFocusField}
                />
              ))}
              <div className="flex flex-wrap items-center gap-1">
                <span className="text-base-content/70 mr-1 text-xs">Agregar:</span>
                {available.map((type) => (
                  <button
                    key={type}
                    type="button"
                    className="btn btn-outline btn-xs"
                    disabled={rows.length >= 80}
                    onClick={() => setRows([...rows, { rowId: nextId(), block: newBlock(type, group) }])}
                  >
                    {BLOCK_LABELS[type]}
                  </button>
                ))}
              </div>
              <label className="flex flex-col gap-1">
                <span className="font-medium"><IconLabel>Pie de página</IconLabel></span>
                <input
                  className="input input-sm w-full"
                  maxLength={300}
                  value={footer}
                  onFocus={(event) => onFocusField(event.currentTarget, setFooter)}
                  onChange={(event) => setFooter(event.target.value)}
                />
              </label>
            </>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-2 lg:sticky lg:top-0 lg:self-start">
          <span className="flex items-center gap-2 font-medium">
            Vista previa con datos de ejemplo
            {refreshing && <RefreshCw className="size-3.5 animate-spin" aria-label="Actualizando" />}
          </span>
          {previewError && (
            <p role="alert" className="text-warning text-xs">
              Sin actualizar: {previewError}
            </p>
          )}
          {previewUrl ? (
            <iframe title="Vista previa del documento" src={`${previewUrl}#toolbar=0&view=FitH`} className="border-base-300 rounded-box h-[65vh] w-full border bg-white" />
          ) : (
            <div className="skeleton rounded-box h-[65vh] w-full" />
          )}
        </div>
      </div>
      {error && (
        <p role="alert" className="text-error mt-3 text-sm">
          {error}
        </p>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className="btn btn-sm" onClick={close} disabled={saving}>
          Cancelar
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={save} disabled={saving}>
          Guardar
        </button>
      </div>
    </FormDialog>
  );
}
