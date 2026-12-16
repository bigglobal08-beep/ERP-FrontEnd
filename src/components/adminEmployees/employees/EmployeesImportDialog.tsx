"use client";

import { Download, FileSpreadsheet, RotateCcw, UserPlus } from "lucide-react";
import { useRef, useState } from "react";
import { applyEmployeesImport, reviewEmployeesImport } from "@/app/actions/employees-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FormDialog from "@/components/ui/modal/FormDialog";
import {
  EMPLOYEE_IMPORT_HELP,
  type IEmployeeImportItem,
  type IEmployeeImportSummary,
} from "@/lib/adminEmployees/employeeImport";
import { EMPLOYEES_TEMPLATE_HREF } from "@/lib/adminEmployees/routes";
import { MAX_IMPORT_FILE_BYTES } from "@/lib/import/interface";

const TOO_BIG = "El archivo pesa más de 5 MB";

// El resumen del 400 de apply llega en dataExtra.summary: se revisa la forma antes de pintarlo
const isSummary = (value: unknown): value is IEmployeeImportSummary =>
  !!value && typeof value === "object" && Array.isArray((value as IEmployeeImportSummary).errors) && Array.isArray((value as IEmployeeImportSummary).items);

function ItemsTable({ items, omitted }: { items: IEmployeeImportItem[]; omitted: boolean }) {
  if (!items.length) {
    return <p className="py-4 text-center text-sm opacity-70">{omitted ? "Ninguna fila se omite." : "No hay altas en el archivo."}</p>;
  }
  return (
    <div className="max-h-72 overflow-auto rounded-box border border-base-300">
      <table className="table table-xs table-pin-rows">
        <thead>
          <tr>
            <th className="text-right">Fila</th>
            <th className="text-right">Número</th>
            <th>Nombre</th>
            {omitted && <th>Motivo</th>}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={`${item.row}-${item.action}`} className={omitted ? "opacity-70" : ""}>
              <td className="text-right tabular-nums">{item.row}</td>
              <td className="text-right tabular-nums">{item.employeeNumber ?? "-"}</td>
              <td>{item.name}</td>
              {omitted && <td className="whitespace-normal">{item.reason ?? "-"}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Carga masiva de empleados en dos pasos: al elegir el archivo el back lo revisa sin guardar (altas, omitidos y
 * errores); si no hay errores y hay altas, se confirma con el mismo archivo y el back las guarda todas juntas.
 * Los mensajes van dentro del diálogo: un aviso afuera quedaría detrás del <dialog>.
 */
export default function EmployeesImportDialog({
  onClose,
  onImported,
}: {
  onClose: () => void;
  // Después de dar de alta (el diálogo se cierra desde fuera)
  onImported: (message: string) => void;
}) {
  // Copia en memoria del archivo tal como estaba al elegirlo: lo que se revisa es exactamente lo que se confirma
  const [file, setFile] = useState<File | null>(null);
  const [summary, setSummary] = useState<IEmployeeImportSummary | null>(null);
  // Mensaje del back de la última respuesta (error o aviso) y si es error
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [busy, setBusy] = useState<"review" | "apply" | null>(null);
  const [tab, setTab] = useState<"create" | "omit">("create");
  const inputRef = useRef<HTMLInputElement>(null);

  const formData = (snapshot: File) => {
    const data = new FormData();
    data.set("file", snapshot);
    return data;
  };

  const runReview = async (snapshot: File) => {
    setBusy("review");
    try {
      const res = await reviewEmployeesImport(formData(snapshot));
      if (!res.success || !res.data) {
        setMessage({ text: res.status === 413 ? TOO_BIG : res.message, error: true });
        return;
      }
      setSummary(res.data);
      // Sin altas abre en Omitidos; el mensaje del back solo se muestra cuando no hay nada que dar de alta
      setTab(res.data.creates ? "create" : "omit");
      const errors = res.data.errors.length + res.data.moreErrors;
      setMessage(!errors && !res.data.creates ? { text: res.message, error: false } : null);
    } catch {
      setMessage({ text: "No se pudo revisar el archivo; intenta de nuevo.", error: true });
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
      setMessage({ text: TOO_BIG, error: true });
      return;
    }
    let snapshot: File;
    try {
      snapshot = new File([await next.arrayBuffer()], next.name, { type: next.type });
    } catch {
      setFile(null);
      setMessage({ text: "No se pudo leer el archivo. Si lo tienes abierto o lo acabas de guardar, ciérralo y vuelve a elegirlo.", error: true });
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
      const res = await applyEmployeesImport(formData(file));
      if (res.success) {
        onImported(res.message);
        return;
      }
      const fresh = res.status === 400 ? res.dataExtra?.summary : null;
      if (isSummary(fresh)) {
        // El archivo o la base cambiaron desde la revisión: se pinta el resumen nuevo
        setSummary(fresh);
        setTab(fresh.creates ? "create" : "omit");
      } else {
        // 409 (alguien dio de alta con esos números) y demás: hay que volver a subir el archivo
        setSummary(null);
      }
      setMessage({ text: res.status === 413 ? TOO_BIG : res.message, error: true });
    } catch {
      setMessage({ text: "No se pudo guardar la carga; intenta de nuevo.", error: true });
    } finally {
      setBusy(null);
    }
  };

  const pick = () => inputRef.current?.click();

  const errorCount = summary ? summary.errors.length + summary.moreErrors : 0;
  const creates = summary?.items.filter((item) => item.action === "create") ?? [];
  const omitted = summary?.items.filter((item) => item.action === "omit") ?? [];

  return (
    <FormDialog title="Carga masiva de empleados" onClose={onClose} wide>
      <div className="space-y-4">
        {/* 1. Plantilla */}
        <div className="flex flex-wrap items-start gap-3 rounded-box bg-base-200 p-3">
          <p className="min-w-0 flex-1 text-sm">{EMPLOYEE_IMPORT_HELP}</p>
          <a href={EMPLOYEES_TEMPLATE_HREF} className="btn btn-sm">
            <Download className="size-4" />
            Descargar plantilla
          </a>
        </div>

        {/* 2. Archivo: se revisa al elegirlo */}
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
            {file ? "Elegir otro archivo" : "Subir archivo"}
          </button>
          <span className="min-w-0 flex-1 truncate text-sm opacity-70">
            {busy === "review" ? "Revisando…" : file ? file.name : "Excel (.xlsx) de hasta 5 MB y 2,000 filas; se revisa al elegirlo"}
          </span>
        </div>

        <ConditionalRender cond={!!message}>
          <div role="alert" className={`alert alert-soft text-sm ${message?.error ? "alert-error" : "alert-info"}`}>
            {message?.text}
          </div>
        </ConditionalRender>

        {/* 3. Resumen */}
        {summary && (
          <>
            <div className="flex flex-wrap gap-2">
              <span className="badge badge-soft badge-success">{summary.creates} para dar de alta</span>
              <span className="badge badge-soft badge-neutral">{summary.omitted} omitidos (ya existen)</span>
              <span className={`badge badge-soft ${errorCount ? "badge-error" : "badge-neutral"}`}>{errorCount} errores</span>
            </div>

            <ConditionalRender cond={errorCount > 0}>
              <div className="space-y-2">
                <p className="text-sm text-error">Corrige el archivo y vuelve a subirlo; no se guardará nada mientras haya errores.</p>
                <div className="max-h-72 overflow-auto rounded-box border border-base-300">
                  <table className="table table-xs table-pin-rows">
                    <thead>
                      <tr>
                        <th className="text-right">Fila</th>
                        <th>Columna</th>
                        <th>Mensaje</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.errors.map((issue, index) => (
                        <tr key={`${issue.sheet}-${issue.row}-${index}`}>
                          <td className="text-right tabular-nums">{issue.row ?? "-"}</td>
                          <td>{issue.column ?? "-"}</td>
                          <td className="whitespace-normal">{issue.message}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ConditionalRender cond={summary.moreErrors > 0}>
                  <p className="text-xs opacity-70">y {summary.moreErrors} errores más</p>
                </ConditionalRender>
              </div>
            </ConditionalRender>

            <div className="space-y-2">
              <div role="tablist" className="tabs tabs-border tabs-sm">
                <button type="button" role="tab" className={`tab ${tab === "create" ? "tab-active" : ""}`} onClick={() => setTab("create")}>
                  Altas ({summary.creates})
                </button>
                <button type="button" role="tab" className={`tab ${tab === "omit" ? "tab-active" : ""}`} onClick={() => setTab("omit")}>
                  Omitidos ({summary.omitted})
                </button>
              </div>
              <ItemsTable items={tab === "create" ? creates : omitted} omitted={tab === "omit"} />
              <ConditionalRender cond={summary.moreItems > 0}>
                <p className="text-xs opacity-70">y {summary.moreItems} filas más</p>
              </ConditionalRender>
            </div>

            {/* 4. Confirmar: solo sin errores y con altas */}
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="btn btn-ghost btn-sm" disabled={!!busy} onClick={pick}>
                <RotateCcw className="size-4" />
                {errorCount ? "Subir archivo corregido" : "Elegir otro archivo"}
              </button>
              <ConditionalRender cond={summary.creates > 0}>
                <button type="button" className="btn btn-primary btn-sm" disabled={!!errorCount || !!busy} onClick={runApply}>
                  {busy === "apply" ? <span className="loading loading-spinner loading-xs" /> : <UserPlus className="size-4" />}
                  Dar de alta {summary.creates} empleados
                </button>
              </ConditionalRender>
            </div>
          </>
        )}
      </div>
    </FormDialog>
  );
}
