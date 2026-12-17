"use client";

import { ArrowLeft, Eye, FilePlus, FileX, Pencil, Send, Trash2, Undo2, Upload, UserCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import {
  deleteDisability,
  deliverDisability,
  findDisability,
  removeDisabilityDocument,
  removeDisabilitySheet,
  removeDisabilitySheetFile,
  undoDisabilityDischarge,
  uploadDisabilityDocument,
  uploadDisabilitySheetFile,
} from "@/app/actions/disabilities-actions";
import { Item } from "@/components/portal/PermitDetail";
import ReasonDialog from "@/components/portal/ReasonDialog";
import ConditionalRender from "@/components/ui/ConditionalRender";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import { PendingLink } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { addBusinessDays } from "@/lib/adminEmployees/absences";
import { formatDateTimeIn } from "@/lib/adminEmployees/attendance";
import {
  DELETE_TEXT,
  DISABILITY_ACTION_LABELS,
  DISABILITY_CATEGORY_LABELS,
  DISABILITY_DOCUMENT_KINDS,
  DISABILITY_DOCUMENT_LABELS,
  DISABILITY_SHEET_TYPE_LABELS,
  daysText,
  REMOVE_FILE_TEXT,
  REMOVE_SHEET_TEXT,
  type DisabilityDocumentKind,
  type IDisability,
  type IDisabilitySheet,
  type IStoredFileView,
} from "@/lib/adminEmployees/disabilities";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import { DOC_URL_TTL_MS, EMPLOYEE_DOC_ACCEPT, EMPLOYEE_DOC_TYPES, formatBytes, MAX_EMPLOYEE_DOC_BYTES } from "@/lib/adminEmployees/records";
import { DISABILITIES_PATH } from "@/lib/adminEmployees/routes";
import type { ActionResponse } from "@/lib/definitions";
import type { IModuleAccess } from "@/lib/tenantAuth/interface";
import { DisabilityStatusBadge } from "./DisabilityStatusBadge";
import { DischargeDialog, EditHeaderDialog, SheetDialog } from "./DisabilityForms";

// Hora actual, solo en manejadores de eventos (para saber si las URL de los archivos ya pudieron caducar)
const now = () => Date.now();

// A qué archivo va una subida: el de una hoja o uno de los documentos del riesgo de trabajo
type FileTarget = { sheet: IDisabilitySheet } | { kind: DisabilityDocumentKind };

/** Archivo con ver / subir o reemplazar / quitar (mismas reglas que el Expediente). */
function FileLine({
  file,
  timeZone,
  canUpload,
  canRemove,
  onOpen,
  onUpload,
  onRemove,
}: {
  file: IStoredFileView | null;
  timeZone: string;
  canUpload: boolean;
  canRemove: boolean;
  onOpen: () => void;
  onUpload: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <span className="min-w-0 break-all">
        {file ? (
          <>
            {file.originalName || "Archivo"}
            <span className="text-base-content/60"> · {formatBytes(file.size)} · {formatDateTimeIn(file.uploadedAt, timeZone)}</span>
          </>
        ) : (
          <span className="text-base-content/50">Sin archivo</span>
        )}
      </span>
      <span className="flex flex-wrap gap-1">
        {file && (
          <button type="button" className="btn btn-ghost btn-xs" onClick={onOpen}>
            <Eye className="size-3.5" aria-hidden="true" />
            Ver
          </button>
        )}
        {canUpload && (
          <button type="button" className="btn btn-ghost btn-xs" onClick={onUpload}>
            <Upload className="size-3.5" aria-hidden="true" />
            {file ? "Reemplazar" : "Subir archivo"}
          </button>
        )}
        {canRemove && file && (
          <button type="button" className="btn btn-ghost btn-xs" onClick={onRemove}>
            <FileX className="size-3.5" aria-hidden="true" />
            Quitar archivo
          </button>
        )}
      </span>
    </div>
  );
}

function Section({ title, children, actions, highlight = false }: { title: string; children: ReactNode; actions?: ReactNode; highlight?: boolean }) {
  return (
    <section className={`card card-border bg-base-100 ${highlight ? "border-warning" : ""}`}>
      <div className="card-body gap-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">{title}</h2>
          {actions && <div className="flex flex-wrap gap-1">{actions}</div>}
        </div>
        {children}
      </div>
    </section>
  );
}

/**
 * Detalle de una incapacidad: encabezado, línea de tiempo de hojas (cada una con su archivo), documentos del riesgo de
 * trabajo, alta, historial y eliminar. Cada acción responde la incapacidad completa y la reemplaza.
 */
export default function DisabilityDetail({ initial, access, timeZone }: { initial: IDisability; access: IModuleAccess; timeZone: string }) {
  const router = useRouter();
  const [item, setItem] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [sheetForm, setSheetForm] = useState<{ sheet: IDisabilitySheet | null } | null>(null);
  const [discharging, setDischarging] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const uploadTarget = useRef<FileTarget | null>(null);
  // Cuándo se pidieron las URL de los archivos (caducan en 1 hora)
  const loadedAt = useRef(0);

  useEffect(() => {
    loadedAt.current = now();
  }, []);

  const replace = (disability: IDisability) => {
    setItem(disability);
    loadedAt.current = now();
  };

  const reload = async () => {
    const res = await findDisability(item.id);
    if (!res.success || !res.data) {
      await modalError(res.message);
      return null;
    }
    replace(res.data);
    return res.data;
  };

  // Los 409 (encimes, prenómina cerrada, alguien más lo cambió) se muestran y se recarga; los demás, con su mensaje
  const failed = async (res: ActionResponse<unknown>) => {
    await modalError(res.message);
    if (res.status === 409) await reload();
    else if (res.status === 403 || res.status === 404) router.refresh();
  };

  const run = async (request: Promise<ActionResponse<IDisability>>, loading: string) => {
    const res = await withLoading(request, loading);
    if (!res.success || !res.data) return failed(res);
    replace(res.data);
    void modalSuccess(res.message);
  };

  const fileOf = (target: FileTarget, from: IDisability) =>
    "sheet" in target ? (from.sheets.find((sheet) => sheet.id === target.sheet.id)?.file ?? null) : from.documents[target.kind];

  // Abre el archivo en una pestaña nueva; si la URL ya pudo caducar, primero se vuelve a pedir la incapacidad
  const open = async (target: FileTarget) => {
    const tab = window.open("", "_blank");
    let url = fileOf(target, item)?.url ?? null;
    if (!url || now() - loadedAt.current > DOC_URL_TTL_MS) {
      const fresh = await withLoading(reload(), "Cargando archivo...");
      url = fresh ? (fileOf(target, fresh)?.url ?? null) : null;
    }
    if (!url) {
      tab?.close();
      await modalError("No se pudo abrir el archivo. Intenta de nuevo.");
      return;
    }
    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else {
      window.open(url, "_blank", "noopener");
    }
  };

  const pickFile = (target: FileTarget) => {
    uploadTarget.current = target;
    fileInput.current?.click();
  };

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    const target = uploadTarget.current;
    if (!file || !target) return;
    if (!EMPLOYEE_DOC_TYPES.includes(file.type)) return modalError("El archivo debe ser PDF, JPG, PNG o WebP.");
    if (file.size > MAX_EMPLOYEE_DOC_BYTES) return modalError(`El archivo pesa ${formatBytes(file.size)}. El máximo es 10 MB.`);
    if (fileOf(target, item)) {
      const ok = await modalConfirm("Se reemplaza el archivo actual. El anterior se borra.", { title: "¿Reemplazar el archivo?", confirmText: "Reemplazar" });
      if (!ok) return;
    }
    const formData = new FormData();
    formData.set("file", file);
    await run(
      "sheet" in target ? uploadDisabilitySheetFile(item.id, target.sheet.id, formData) : uploadDisabilityDocument(item.id, target.kind, formData),
      "Subiendo archivo...",
    );
  };

  const removeFile = async (target: FileTarget) => {
    const isSheet = "sheet" in target;
    const ok = await modalConfirm(isSheet ? REMOVE_FILE_TEXT : "Se borra el archivo del documento.", {
      title: "¿Quitar el archivo?",
      confirmText: "Quitar",
      danger: true,
    });
    if (!ok) return;
    await run(isSheet ? removeDisabilitySheetFile(item.id, target.sheet.id) : removeDisabilityDocument(item.id, target.kind), "Quitando archivo...");
  };

  const removeSheet = async (sheet: IDisabilitySheet) => {
    const ok = await modalConfirm(REMOVE_SHEET_TEXT, { title: `¿Quitar la hoja ${sheet.folio}?`, confirmText: "Quitar hoja", danger: true });
    if (!ok) return;
    await run(removeDisabilitySheet(item.id, sheet.id), "Quitando hoja...");
  };

  const deliver = async () => {
    if (!(await modalConfirm("Se marcan como entregadas las hojas con archivo que faltaban.", { title: "¿Entregar a contabilidad?", confirmText: "Entregar" }))) return;
    const res = await withLoading(deliverDisability(item.id), "Entregando a contabilidad...");
    if (!res.success || !res.data) return failed(res);
    replace(res.data);
    void modalSuccess("Entregada a contabilidad");
  };

  const undoDischarge = async () => {
    if (!(await modalConfirm("Se podrán volver a agregar hojas.", { title: "¿Quitar el alta?", confirmText: "Quitar alta", danger: true }))) return;
    await run(undoDisabilityDischarge(item.id), "Quitando alta...");
  };

  const askDelete = async () => {
    const ok = await modalConfirm(DELETE_TEXT, { title: "¿Eliminar la incapacidad?", confirmText: "Continuar", danger: true });
    if (ok) setDeleting(true);
  };

  // Último día de todas las hojas: "Del" de la hoja nueva y el regreso sugeridos = el día siguiente
  const nextDay = addBusinessDays(item.to, 1);
  const canDeliver = item.sheets.some((sheet) => sheet.file && !sheet.deliveredAt);
  const history = [...item.history].sort((a, b) => b.at.localeCompare(a.at));
  const workRisk = item.category === "workRisk";

  return (
    <div className="flex flex-col gap-4">
      <div>
        <PendingLink href={DISABILITIES_PATH} className="btn btn-ghost btn-sm mb-2">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Incapacidades
        </PendingLink>
        <PageTitle title={`#${item.employee.employeeNumber} ${item.employee.name}`}>
          <DisabilityStatusBadge status={item.status} />
          {access.update && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}>
              <Pencil className="size-4" aria-hidden="true" />
              Editar
            </button>
          )}
          {access.delete && (
            <button type="button" className="btn btn-ghost btn-sm text-error" onClick={askDelete}>
              <Trash2 className="size-4" aria-hidden="true" />
              Eliminar
            </button>
          )}
        </PageTitle>
      </div>

      <input ref={fileInput} type="file" accept={EMPLOYEE_DOC_ACCEPT} className="hidden" onChange={onFile} />

      <section className="card card-border bg-base-100">
        <dl className="card-body grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
          <Item label="Departamento">{item.department?.name ?? "—"}</Item>
          <Item label="Ramo">{DISABILITY_CATEGORY_LABELS[item.category]}</Item>
          <Item label="Del – al">
            {formatShortDate(item.from)} al {formatShortDate(item.to)}
          </Item>
          <Item label="Días totales">{daysText(item.days)}</Item>
          <Item label="Notas" wide>
            <span className="whitespace-pre-line">{item.notes || "—"}</span>
          </Item>
        </dl>
      </section>

      <Section
        title="Hojas del IMSS"
        actions={
          <>
            {access.create && !item.discharge && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSheetForm({ sheet: null })}>
                <FilePlus className="size-4" aria-hidden="true" />
                Agregar hoja
              </button>
            )}
            {access.update && (
              <button type="button" className="btn btn-neutral btn-sm" disabled={!canDeliver} onClick={deliver}>
                <Send className="size-4" aria-hidden="true" />
                Entregar a contabilidad
              </button>
            )}
          </>
        }
      >
        <ol className="border-base-300 ml-2 flex flex-col gap-3 border-l-2 pl-4">
          {item.sheets.map((sheet) => (
            <li key={sheet.id} className="relative">
              <span className="bg-primary absolute top-1.5 -left-[1.4rem] size-2.5 rounded-full" aria-hidden="true" />
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-medium">
                  {sheet.folio}
                  <span className="text-base-content/60 font-normal"> · {DISABILITY_SHEET_TYPE_LABELS[sheet.type]}</span>
                  {sheet.locked && <span className="badge badge-ghost badge-sm ml-2">Prenómina cerrada</span>}
                </p>
                <span className="flex flex-wrap gap-1">
                  {access.update && (
                    <button type="button" className="btn btn-ghost btn-xs" onClick={() => setSheetForm({ sheet })}>
                      <Pencil className="size-3.5" aria-hidden="true" />
                      Corregir
                    </button>
                  )}
                  {access.delete && item.sheets.length > 1 && !sheet.locked && (
                    <button type="button" className="btn btn-ghost btn-xs text-error" onClick={() => removeSheet(sheet)}>
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      Quitar hoja
                    </button>
                  )}
                </span>
              </div>
              <p className="text-sm">
                {formatShortDate(sheet.from)} al {formatShortDate(sheet.to)} · {daysText(sheet.days)}
              </p>
              <p className="text-base-content/70 text-xs">
                {sheet.deliveredAt
                  ? `Entregada a contabilidad el ${formatDateTimeIn(sheet.deliveredAt, timeZone)}${sheet.deliveredBy ? ` por ${sheet.deliveredBy.name}` : ""}`
                  : "Sin entregar"}
              </p>
              <div className="mt-1">
                <FileLine
                  file={sheet.file}
                  timeZone={timeZone}
                  canUpload={access.update}
                  canRemove={access.delete}
                  onOpen={() => open({ sheet })}
                  onUpload={() => pickFile({ sheet })}
                  onRemove={() => removeFile({ sheet })}
                />
              </div>
            </li>
          ))}
        </ol>
      </Section>

      <Section title="Documentos del riesgo de trabajo" highlight={workRisk}>
        <ConditionalRender cond={!workRisk}>
          <p className="text-base-content/60 -mt-2 text-xs">Solo se piden cuando el ramo es riesgo de trabajo.</p>
        </ConditionalRender>
        <ul className="divide-base-300 divide-y">
          {DISABILITY_DOCUMENT_KINDS.map((kind) => (
            <li key={kind} className="py-2">
              <p className="text-sm font-medium">{DISABILITY_DOCUMENT_LABELS[kind]}</p>
              <FileLine
                file={item.documents[kind]}
                timeZone={timeZone}
                canUpload={access.update}
                canRemove={access.delete}
                onOpen={() => open({ kind })}
                onUpload={() => pickFile({ kind })}
                onRemove={() => removeFile({ kind })}
              />
            </li>
          ))}
        </ul>
      </Section>

      <Section
        title="Alta"
        actions={
          access.update &&
          (item.discharge ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={undoDischarge}>
              <Undo2 className="size-4" aria-hidden="true" />
              Quitar alta
            </button>
          ) : (
            <button type="button" className="btn btn-neutral btn-sm" onClick={() => setDischarging(true)}>
              <UserCheck className="size-4" aria-hidden="true" />
              Dar de alta
            </button>
          ))
        }
      >
        {item.discharge ? (
          <div className="text-sm">
            <p>
              Alta el {formatShortDate(item.discharge.date)} por {item.discharge.name}
            </p>
            {item.discharge.notes && <p className="text-base-content/70 whitespace-pre-line">{item.discharge.notes}</p>}
          </div>
        ) : (
          <p className="text-base-content/60 text-sm">Todavía sin alta.</p>
        )}
      </Section>

      <Section title="Historial">
        {!history.length ? (
          <p className="text-base-content/60 text-sm">Sin movimientos.</p>
        ) : (
          <ul className="divide-base-300 divide-y">
            {history.map((entry, index) => (
              <li key={`${entry.at}-${index}`} className="py-2 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="font-medium">
                    {DISABILITY_ACTION_LABELS[entry.action] ?? entry.action}
                    <span className="text-base-content/70 font-normal"> · {entry.name || "Sistema"}</span>
                  </span>
                  <span className="text-base-content/60 text-xs">{formatDateTimeIn(entry.at, timeZone)}</span>
                </div>
                {entry.detail && <p className="text-base-content/60 text-xs break-words">{entry.detail}</p>}
              </li>
            ))}
          </ul>
        )}
      </Section>

      {editing && <EditHeaderDialog disability={item} onClose={() => setEditing(false)} onSaved={replace} />}
      {sheetForm && (
        <SheetDialog
          disability={item}
          sheet={sheetForm.sheet}
          suggestedFrom={nextDay}
          onClose={() => setSheetForm(null)}
          onSaved={replace}
        />
      )}
      {discharging && <DischargeDialog disability={item} suggestedDate={nextDay} onClose={() => setDischarging(false)} onSaved={replace} />}
      {deleting && (
        <ReasonDialog<{ id: string }>
          title={`Eliminar incapacidad · #${item.employee.employeeNumber} ${item.employee.name}`}
          required
          submitLabel="Eliminar"
          loading="Eliminando incapacidad..."
          onConfirm={(reason) => deleteDisability(item.id, reason)}
          onSuccess={async (res) => {
            await modalSuccess(res.message);
            router.push(DISABILITIES_PATH);
          }}
          onFailure={failed}
          onClose={() => setDeleting(false)}
        >
          <p className="mb-2 text-sm">{DELETE_TEXT}.</p>
        </ReasonDialog>
      )}
    </div>
  );
}
