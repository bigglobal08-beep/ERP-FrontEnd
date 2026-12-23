"use client";

import { Download, FileSpreadsheet, RotateCcw, Upload } from "lucide-react";
import { useRef, useState } from "react";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FormDialog from "@/components/ui/modal/FormDialog";
import type { ActionResponse } from "@/lib/definitions";
import { importActionLabel, MAX_IMPORT_FILE_BYTES, type IImportSummary } from "@/lib/import/interface";

type ImportAction = (formData: FormData) => Promise<ActionResponse<IImportSummary>>;
// acknowledged: el usuario confirmó los avisos (summary.warnings)
type ApplyAction = (formData: FormData, acknowledged?: boolean) => Promise<ActionResponse<IImportSummary>>;

// Importación por plantilla en dos pasos, para cualquier módulo: 1) al elegir el archivo el back lo revisa
// sin guardar (resumen o errores por hoja/fila/columna); 2) si no hay errores, se confirma y el back
// guarda todo junto. Para revisar cambios del Excel hay que volver a elegirlo (el navegador no relee el disco). Los mensajes van dentro del diálogo: los toasts quedarían detrás del <dialog>.
export default function ImportDialog({
  title,
  templateHref,
  review,
  apply,
  onClose,
  onImported,
  keyLabel = "SKU",
  itemsLabel = "productos",
  warningTitle = "Revisa estos avisos antes de confirmar.",
  warningConfirm = "Ya los revisé, continuar",
}: {
  title: string;
  // Descarga de la plantilla vacía
  templateHref: string;
  review: ImportAction;
  apply: ApplyAction;
  onClose: () => void;
  // Después de guardar (el diálogo se cierra solo)
  onImported: (summary: IImportSummary, message: string) => void;
  // Encabezado de la columna que identifica cada registro y cómo se llaman en plural
  keyLabel?: string;
  itemsLabel?: string;
  // Avisos del back que no son errores: qué significan y la casilla que hay que marcar para confirmar
  warningTitle?: string;
  warningConfirm?: string;
}) {
  // Copia en memoria del archivo tal como estaba al elegirlo: lo que se revisa es exactamente lo que se confirma.
  // El navegador no vuelve a leer el disco: para revisar cambios hay que elegir el archivo otra vez.
  const [file, setFile] = useState<File | null>(null);
  const [summary, setSummary] = useState<IImportSummary | null>(null);
  const [busy, setBusy] = useState<"review" | "apply" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const formData = (snapshot: File) => {
    const data = new FormData();
    data.set("file", snapshot);
    return data;
  };

  const runReview = async (snapshot: File) => {
    setBusy("review");
    setMessage(null);
    setAcknowledged(false);
    setSummary(null);
    try {
      const res = await review(formData(snapshot));
      if (!res.success || !res.data) setMessage(res.message);
      else setSummary(res.data);
    } catch {
      setMessage("No se pudo revisar el archivo; intenta de nuevo.");
    } finally {
      setBusy(null);
    }
  };

  // Al elegir: copia en memoria y revisa de inmediato
  const choose = async (input: HTMLInputElement) => {
    const next = input.files?.[0] ?? null;
    // Limpia el selector: volver a elegir el mismo archivo (ya corregido) siempre cuenta como nuevo
    input.value = "";
    if (!next) return;
    setSummary(null);
    setMessage(null);
    if (next.size > MAX_IMPORT_FILE_BYTES) {
      setFile(null);
      setMessage("El archivo pesa más de 5 MB; divídelo en varios.");
      return;
    }
    let snapshot: File;
    try {
      snapshot = new File([await next.arrayBuffer()], next.name, { type: next.type });
    } catch {
      setFile(null);
      setMessage("No se pudo leer el archivo. Si lo tienes abierto o lo acabas de guardar, ciérralo y vuelve a elegirlo.");
      return;
    }
    setFile(snapshot);
    await runReview(snapshot);
  };

  const runApply = async () => {
    if (!file) return;
    setBusy("apply");
    setMessage(null);
    try {
      const res = await apply(formData(file), acknowledged);
      if (!res.success || !res.data) {
        // Algo cambió desde la revisión (en la base): se pide volver a revisar
        setSummary(null);
        setMessage(res.message);
        return;
      }
      onImported(res.data, res.message);
    } catch {
      setMessage("No se pudo guardar la importación; intenta de nuevo.");
    } finally {
      setBusy(null);
    }
  };

  const pick = () => inputRef.current?.click();

  const errorCount = summary ? summary.errors.length + summary.moreErrors : 0;
  const warnings = summary?.warnings ?? [];
  const pending = summary ? summary.creates + summary.updates : 0;

  return (
    <FormDialog title={title} onClose={onClose} wide>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="hidden"
            onChange={(event) => choose(event.currentTarget)}
          />
          <button type="button" className="btn btn-neutral btn-sm" disabled={!!busy} onClick={pick}>
            {busy === "review" ? <span className="loading loading-spinner loading-xs" /> : <FileSpreadsheet className="size-4" />}
            {file ? "Elegir otro archivo" : "Elegir archivo"}
          </button>
          <span className="min-w-0 flex-1 truncate text-sm opacity-70">
            {busy === "review" ? "Revisando…" : file ? file.name : "Excel (.xlsx) de hasta 5 MB; se revisa al elegirlo"}
          </span>
          <a href={templateHref} className="btn btn-ghost btn-sm">
            <Download className="size-4" />
            Plantilla
          </a>
        </div>

        <ConditionalRender cond={!!message}>
          <div role="alert" className="alert alert-error alert-soft text-sm">
            {message}
          </div>
        </ConditionalRender>

        {summary && (
          <>
            <div className="stats stats-horizontal w-full overflow-x-auto border border-base-300 text-center">
              <div className="stat px-3 py-2">
                <div className="stat-title text-xs">Altas</div>
                <div className="stat-value text-xl">{summary.creates}</div>
              </div>
              <div className="stat px-3 py-2">
                <div className="stat-title text-xs">Cambios</div>
                <div className="stat-value text-xl">{summary.updates}</div>
              </div>
              <div className="stat px-3 py-2">
                <div className="stat-title text-xs">Sin cambios</div>
                <div className="stat-value text-xl">{summary.unchanged}</div>
              </div>
              <div className="stat px-3 py-2">
                <div className="stat-title text-xs">Errores</div>
                <div className={`stat-value text-xl ${errorCount ? "text-error" : ""}`}>{errorCount}</div>
              </div>
            </div>

            {errorCount ? (
              <div className="space-y-2">
                <p className="text-sm">
                  Corrige el Excel, guárdalo y vuelve a elegirlo para revisarlo. Mientras haya un error no se guarda ninguna fila.
                </p>
                <div className="max-h-80 overflow-auto rounded-box border border-base-300">
                  <table className="table table-xs table-pin-rows">
                    <thead>
                      <tr>
                        <th>Hoja</th>
                        <th>Fila</th>
                        <th>Columna</th>
                        <th>Error</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.errors.map((issue, index) => (
                        <tr key={`${issue.sheet}-${issue.row}-${index}`}>
                          <td>{issue.sheet}</td>
                          <td>{issue.row ?? "-"}</td>
                          <td>{issue.column ?? "-"}</td>
                          <td className="whitespace-normal">{issue.message}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ConditionalRender cond={summary.moreErrors > 0}>
                  <p className="text-xs opacity-70">Y {summary.moreErrors} errores más.</p>
                </ConditionalRender>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="max-h-80 overflow-auto rounded-box border border-base-300">
                  <table className="table table-xs table-pin-rows">
                    <thead>
                      <tr>
                        <th>Fila</th>
                        <th>{keyLabel}</th>
                        <th>Nombre</th>
                        <th>Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.items.map((item) => (
                        <tr key={`${item.row}-${item.key ?? item.sku}`} className={item.action === "unchanged" ? "opacity-60" : ""}>
                          <td>{item.row ?? "-"}</td>
                          <td>{item.key ?? item.sku}</td>
                          <td>{item.name}</td>
                          <td>
                            <span
                              className={`badge badge-sm ${item.action === "create" ? "badge-success" : item.action === "update" ? "badge-info" : "badge-ghost"}`}
                            >
                              {importActionLabel[item.action]}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ConditionalRender cond={summary.moreItems > 0}>
                  <p className="text-xs opacity-70">Y {summary.moreItems} {itemsLabel} más.</p>
                </ConditionalRender>
              </div>
            )}

            {!errorCount && warnings.length > 0 && (
              <div role="alert" className="alert alert-warning alert-soft flex flex-col items-start gap-2 text-sm">
                <p>{warningTitle}</p>
                <ul className="max-h-40 w-full list-disc overflow-auto pl-5">
                  {warnings.map((item) => (
                    <li key={`${item.row}-${item.message}`}>{item.message}</li>
                  ))}
                </ul>
                {(summary.moreWarnings ?? 0) > 0 && <p className="text-xs">Y {summary.moreWarnings} más.</p>}
                <label className="flex items-center gap-2 font-medium">
                  <input type="checkbox" className="checkbox checkbox-sm" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} />
                  {warningConfirm}
                </label>
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="btn btn-ghost btn-sm" disabled={!!busy} onClick={pick}>
                <RotateCcw className="size-4" />
                {errorCount ? "Elegir archivo corregido" : "Elegir otro archivo"}
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!!errorCount || !pending || !!busy || (warnings.length > 0 && !acknowledged)}
                onClick={runApply}
              >
                {busy === "apply" ? <span className="loading loading-spinner loading-xs" /> : <Upload className="size-4" />}
                {pending ? `Confirmar importación (${pending})` : "No hay nada que guardar"}
              </button>
            </div>
          </>
        )}
      </div>
    </FormDialog>
  );
}
