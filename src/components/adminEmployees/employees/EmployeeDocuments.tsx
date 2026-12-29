"use client";

import { Eye, FilePlus, FileText, FileX, Gavel, History, Pencil, Trash2, Upload } from "lucide-react";
import { DynamicIcon } from "lucide-react/dynamic";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useWatch } from "react-hook-form";
import toast from "react-hot-toast";
import {
  addEmployeeDoc,
  deleteEmployeeDoc,
  fetchDocTypes,
  fetchEmployeeDocs,
  removeEmployeeDocFile,
  updateEmployeeDoc,
  uploadEmployeeDocFile,
} from "@/app/actions/records-actions";
import IconLabel from "@/components/ui/IconLabel";
import ConditionalRender from "@/components/ui/ConditionalRender";
import { PendingLink } from "@/components/ui/navigation/PendingNavigation";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, withLoading } from "@/components/ui/modal/modal";
import StateMessage from "@/components/ui/StateMessage";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { GENERATED_EMPTY_TEXT } from "@/lib/adminEmployees/absenceActs";
import { formatDateTimeIn } from "@/lib/adminEmployees/attendance";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import {
  DOC_URL_TTL_MS,
  docHistoryText,
  docsSummary,
  docStatusBadge,
  EMPLOYEE_DOC_ACCEPT,
  EMPLOYEE_DOC_TYPES,
  EXPIRES_INFO,
  formatBytes,
  generatedDocsOf,
  generatedSourceInfo,
  MAX_EMPLOYEE_DOC_BYTES,
  type EmployeeDocUpdate,
  type IDocType,
  type IEmployeeDoc,
  type IGeneratedDoc,
} from "@/lib/adminEmployees/records";
import { absenceActHref, certificateHref, penaltyHref } from "@/lib/adminEmployees/routes";
import type { ActionResponse } from "@/lib/definitions";
import type { IModuleAccess } from "@/lib/tenantAuth/interface";
import {
  addEmployeeDocSchema,
  editEmployeeDocSchema,
  type AddEmployeeDocSchemaInput,
  type AddEmployeeDocSchemaType,
  type EditEmployeeDocSchemaInput,
  type EditEmployeeDocSchemaType,
} from "@/schemas/records.schema";

// Hora actual, solo en manejadores de eventos (para saber si las URL de los archivos ya pudieron caducar)
const now = () => Date.now();

/** Agregar un tipo al expediente (queda sin archivo). Los tipos ya agregados no se ofrecen. */
function AddDocDialog({
  employeeId,
  existingTypeIds,
  onClose,
  onAdded,
}: {
  employeeId: string;
  existingTypeIds: string[];
  onClose: () => void;
  onAdded: (doc: IEmployeeDoc) => void;
}) {
  const [types, setTypes] = useState<IDocType[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const methods = useZodForm(addEmployeeDocSchema, {
    defaultValues: { typeId: "", expiresAt: null, notes: "" },
  });
  const showError = useActionError(methods.setError);
  const typeId = useWatch({ control: methods.control, name: "typeId" });

  useEffect(() => {
    fetchDocTypes({ active: true }).then((res) => {
      if (res.success) setTypes(res.data ?? []);
      else setLoadError(res.message);
    });
  }, []);

  const available = (types ?? []).filter((type) => !existingTypeIds.includes(type.id));
  const selected = available.find((type) => type.id === typeId);

  const onSubmit = async (values: AddEmployeeDocSchemaType) => {
    if (!(await modalConfirm("¿Seguro que quieres agregar este documento al expediente?"))) return false;
    const res = await withLoading(
      addEmployeeDoc(employeeId, {
        typeId: values.typeId,
        expiresAt: selected?.expires ? values.expiresAt || null : null,
        notes: values.notes || null,
      }),
      "Agregando documento...",
    );
    if (!res.success || !res.data) {
      // 409 "ya está en el expediente": se marca en el campo como un error de validación
      await showError(res.status === 409 && res.fieldErrors?.length ? { ...res, status: 400 } : res);
      return false;
    }
    toast.success(res.message);
    onClose();
    onAdded(res.data);
  };

  return (
    <FormDialog title="Agregar documento" onClose={onClose}>
      {loadError ? (
        <StateMessage variant="error" message={loadError} />
      ) : !types ? (
        <div className="skeleton h-32 w-full" />
      ) : !available.length ? (
        <StateMessage message="Todos los tipos de documento activos ya están en el expediente." />
      ) : (
        <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
          <FieldSelect<AddEmployeeDocSchemaInput>
            name="typeId"
            label="Tipo *"
            options={available.map((type) => ({ value: type.id, label: type.name }))}
            placeholder="Elige el tipo de documento"
          />
          <ConditionalRender cond={!!selected?.expires}>
            <FieldDate<AddEmployeeDocSchemaInput> name="expiresAt" label="Fecha de vencimiento" info={EXPIRES_INFO} />
          </ConditionalRender>
          <FieldTextarea<AddEmployeeDocSchemaInput> name="notes" label="Notas" maxLength={250} rows={2} />
          <button type="submit" className="btn btn-neutral btn-sm mt-2">Agregar</button>
        </FormLayout>
      )}
    </FormDialog>
  );
}

/** Vencimiento (solo si el tipo vence; se puede borrar) y notas. Manda solo lo que cambió. */
function EditDocDialog({
  employeeId,
  doc,
  onClose,
  onSaved,
}: {
  employeeId: string;
  doc: IEmployeeDoc;
  onClose: () => void;
  onSaved: (doc: IEmployeeDoc) => void;
}) {
  const methods = useZodForm(editEmployeeDocSchema, {
    defaultValues: { expiresAt: doc.expiresAt, notes: doc.notes ?? "" },
  });
  const showError = useActionError(methods.setError);

  const onSubmit = async (values: EditEmployeeDocSchemaType) => {
    const changes: EmployeeDocUpdate = {};
    const expiresAt = values.expiresAt || null;
    if (doc.type.expires && expiresAt !== doc.expiresAt) changes.expiresAt = expiresAt;
    if ((values.notes || null) !== doc.notes) changes.notes = values.notes || null;
    if (!Object.keys(changes).length) {
      onClose();
      return;
    }
    if (!(await modalConfirm("¿Seguro que quieres guardar los cambios del documento?"))) return false;
    const res = await withLoading(updateEmployeeDoc(employeeId, doc.id, changes), "Guardando documento...");
    if (!res.success || !res.data) {
      await showError(res);
      return false;
    }
    toast.success(res.message);
    onClose();
    onSaved(res.data);
  };

  return (
    <FormDialog title={`Editar ${doc.type.name}`} onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <ConditionalRender cond={doc.type.expires}>
          <FieldDate<EditEmployeeDocSchemaInput> name="expiresAt" label="Fecha de vencimiento" info={EXPIRES_INFO} />
        </ConditionalRender>
        <FieldTextarea<EditEmployeeDocSchemaInput> name="notes" label="Notas" maxLength={250} rows={2} />
        <button type="submit" className="btn btn-neutral btn-sm mt-2">Guardar</button>
      </FormLayout>
    </FormDialog>
  );
}

function HistoryDialog({ doc, timeZone, onClose }: { doc: IEmployeeDoc; timeZone: string; onClose: () => void }) {
  const history = [...doc.history].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <FormDialog title={`Historial · ${doc.type.name}`} onClose={onClose}>
      {!history.length ? (
        <p className="text-base-content/60 text-sm">Sin movimientos.</p>
      ) : (
        <ul className="divide-base-300 divide-y">
          {history.map((entry, index) => (
            <li key={`${entry.at}-${index}`} className="py-2 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="font-medium break-all">{docHistoryText(entry)}</span>
                <span className="text-base-content/60 text-xs">{formatDateTimeIn(entry.at, timeZone)}</span>
              </div>
              <p className="text-base-content/70 text-xs">{entry.name || "Sistema"}</p>
            </li>
          ))}
        </ul>
      )}
    </FormDialog>
  );
}

function DocCard({
  doc,
  timeZone,
  access,
  onOpen,
  onUpload,
  onEdit,
  onRemoveFile,
  onDelete,
  onHistory,
}: {
  doc: IEmployeeDoc;
  timeZone: string;
  access: IModuleAccess;
  onOpen: () => void;
  onUpload: () => void;
  onEdit: () => void;
  onRemoveFile: () => void;
  onDelete: () => void;
  onHistory: () => void;
}) {
  const status = docStatusBadge(doc);
  const { file } = doc;

  return (
    <li className="card card-border bg-base-100">
      <div className="card-body gap-2 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h3 className="font-semibold">
            {doc.type.name}
            {!doc.type.active && <span className="text-base-content/50 font-normal"> (archivado)</span>}
          </h3>
          <span className={`badge badge-soft badge-sm whitespace-nowrap ${status.badge}`}>{status.label}</span>
        </div>

        <dl className="grid gap-2 text-sm sm:grid-cols-3">
          {doc.type.expires && (
            <div>
              <dt className="text-base-content/60 text-xs"><IconLabel>Vencimiento</IconLabel></dt>
              <dd>{doc.expiresAt ? formatShortDate(doc.expiresAt) : "—"}</dd>
            </div>
          )}
          <div className="min-w-0 sm:col-span-2">
            <dt className="text-base-content/60 text-xs"><IconLabel>Archivo</IconLabel></dt>
            <dd className="break-all">
              {file ? (
                <>
                  {file.originalName || "Archivo"}
                  <span className="text-base-content/60"> · {formatBytes(file.size)} · {formatDateTimeIn(file.uploadedAt, timeZone)}</span>
                </>
              ) : (
                <span className="text-base-content/50">Sin archivo</span>
              )}
            </dd>
          </div>
          {doc.notes && (
            <div className="sm:col-span-3">
              <dt className="text-base-content/60 text-xs"><IconLabel>Notas</IconLabel></dt>
              <dd className="whitespace-pre-line">{doc.notes}</dd>
            </div>
          )}
        </dl>

        <div className="flex flex-wrap justify-end gap-1">
          {file && (
            <button type="button" className="btn btn-ghost btn-xs" onClick={onOpen}>
              <Eye className="size-3.5" aria-hidden="true" />
              Ver
            </button>
          )}
          {access.update && (
            <button type="button" className="btn btn-ghost btn-xs" onClick={onUpload}>
              <Upload className="size-3.5" aria-hidden="true" />
              {file ? "Reemplazar archivo" : "Subir archivo"}
            </button>
          )}
          {access.update && (
            <button type="button" className="btn btn-ghost btn-xs" onClick={onEdit}>
              <Pencil className="size-3.5" aria-hidden="true" />
              Editar
            </button>
          )}
          {access.delete && file && (
            <button type="button" className="btn btn-ghost btn-xs" onClick={onRemoveFile}>
              <FileX className="size-3.5" aria-hidden="true" />
              Quitar archivo
            </button>
          )}
          {access.delete && (
            <button type="button" className="btn btn-ghost btn-xs text-error" onClick={onDelete}>
              <Trash2 className="size-3.5" aria-hidden="true" />
              Sacar del expediente
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-xs" onClick={onHistory}>
            <History className="size-3.5" aria-hidden="true" />
            Historial
          </button>
        </div>
      </div>
    </li>
  );
}

/** De dónde salió el documento (acta, penalización, constancia o responsiva), con su ícono. */
function GeneratedSource({ type }: { type: string }) {
  const source = generatedSourceInfo(type);
  if (!source) return null;
  return (
    <span className="text-base-content/60 flex items-center gap-1 text-xs">
      <DynamicIcon name={source.icon} className="size-3.5 shrink-0" aria-hidden="true" />
      {source.label}
    </span>
  );
}

/** Documentos que generó el sistema (ej. actas concluidas): solo lectura, con Ver y, si es un acta, Ver acta. */
function GeneratedDocs({
  docs,
  canSeeActs,
  canSeePenalties,
  canSeeCertificates,
  onOpen,
}: {
  docs: IGeneratedDoc[];
  canSeeActs: boolean;
  canSeePenalties: boolean;
  canSeeCertificates: boolean;
  onOpen: (doc: IGeneratedDoc) => void;
}) {
  return (
    <section className="mt-2 flex flex-col gap-2">
      <h3 className="font-semibold">Documentos generados</h3>
      {!docs.length ? (
        <StateMessage message={GENERATED_EMPTY_TEXT} />
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Título</th>
                <th>Generó</th>
                <th className="text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {docs.map((doc) => (
                <tr key={doc.id}>
                  <td className="whitespace-nowrap">{formatShortDate(doc.date)}</td>
                  <td className="min-w-48">
                    {doc.title}
                    <GeneratedSource type={doc.source.type} />
                  </td>
                  <td>{doc.createdBy.name || "Sistema"}</td>
                  <td>
                    <div className="flex justify-end gap-1">
                      {doc.file && (
                        <button type="button" className="btn btn-ghost btn-xs" onClick={() => onOpen(doc)}>
                          <Eye className="size-3.5" aria-hidden="true" />
                          Ver
                        </button>
                      )}
                      {doc.source.type === "absenceAct" && canSeeActs && (
                        <PendingLink href={absenceActHref(doc.source.id)} className="btn btn-ghost btn-xs">
                          <FileText className="size-3.5" aria-hidden="true" />
                          Ver acta
                        </PendingLink>
                      )}
                      {doc.source.type === "penalty" && canSeePenalties && (
                        <PendingLink href={penaltyHref(doc.source.id)} className="btn btn-ghost btn-xs">
                          <Gavel className="size-3.5" aria-hidden="true" />
                          Ver penalización
                        </PendingLink>
                      )}
                      {doc.source.type === "certificate" && canSeeCertificates && (
                        <PendingLink href={certificateHref(doc.source.id)} className="btn btn-ghost btn-xs">
                          <FileText className="size-3.5" aria-hidden="true" />
                          Ver constancia
                        </PendingLink>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/**
 * Pestaña Documentos de la ficha del empleado. No es parte del formulario del empleado: cada acción se guarda sola
 * y responde el documento actualizado, que reemplaza su tarjeta.
 */
export default function EmployeeDocuments({
  employeeId,
  initial,
  access,
  timeZone,
  canSeeActs = false,
  canSeePenalties = false,
  canSeeCertificates = false,
}: {
  employeeId: string;
  initial: ActionResponse<IEmployeeDoc[]>;
  access: IModuleAccess;
  // Zona de la empresa, para las fechas de subida y del historial
  timeZone: string;
  // Permiso de ver actas de inasistencia ("Ver acta" en los documentos generados)
  canSeeActs?: boolean;
  // Permiso de ver penalizaciones ("Ver penalización" en los documentos generados)
  canSeePenalties?: boolean;
  // Permiso de ver constancias ("Ver constancia" en los documentos generados)
  canSeeCertificates?: boolean;
}) {
  const [docs, setDocs] = useState(initial.data ?? []);
  const [generated, setGenerated] = useState(() => generatedDocsOf(initial.dataExtra));
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<IEmployeeDoc | null>(null);
  const [history, setHistory] = useState<IEmployeeDoc | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const uploadTarget = useRef<IEmployeeDoc | null>(null);
  // Cuándo se pidieron las URL de los archivos (caducan en 1 hora)
  const loadedAt = useRef(0);

  useEffect(() => {
    loadedAt.current = now();
  }, []);

  if (!initial.success) return <StateMessage variant="error" message={initial.message} />;

  const summary = docsSummary(docs);
  const replace = (doc: IEmployeeDoc) => setDocs((current) => current.map((item) => (item.id === doc.id ? doc : item)));

  const reload = async () => {
    const res = await fetchEmployeeDocs(employeeId);
    if (!res.success || !res.data) {
      await modalError(res.message);
      return null;
    }
    setDocs(res.data);
    setGenerated(generatedDocsOf(res.dataExtra));
    loadedAt.current = now();
    return { docs: res.data, generated: generatedDocsOf(res.dataExtra) };
  };

  // Un 409 (alguien más lo cambió) se muestra y se recarga la lista; los demás errores, con su mensaje
  const failed = async (res: ActionResponse<unknown>) => {
    await modalError(res.message);
    if (res.status === 409) await reload();
  };

  // Abre el archivo en una pestaña nueva; si la URL ya pudo caducar, primero se vuelve a pedir la lista
  const open = async (doc: IEmployeeDoc) => {
    const tab = window.open("", "_blank");
    let url = doc.file?.url ?? null;
    if (!url || now() - loadedAt.current > DOC_URL_TTL_MS) {
      const fresh = await withLoading(reload(), "Cargando archivo...");
      url = fresh?.docs.find((item) => item.id === doc.id)?.file?.url ?? null;
    }
    if (!url) {
      tab?.close();
      if (doc.file) await modalError("No se pudo abrir el archivo. Intenta de nuevo.");
      return;
    }
    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else {
      window.open(url, "_blank", "noopener");
    }
  };

  // Igual que open, para los documentos generados (URL firmada de 1 hora: si caducó, se recarga la lista)
  const openGenerated = async (doc: IGeneratedDoc) => {
    const tab = window.open("", "_blank");
    let url = doc.file?.url ?? null;
    if (!url || now() - loadedAt.current > DOC_URL_TTL_MS) {
      const fresh = await withLoading(reload(), "Cargando archivo...");
      url = fresh?.generated.find((item) => item.id === doc.id)?.file?.url ?? null;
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

  const pickFile = (doc: IEmployeeDoc) => {
    uploadTarget.current = doc;
    fileInput.current?.click();
  };

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    const doc = uploadTarget.current;
    if (!file || !doc) return;
    if (!EMPLOYEE_DOC_TYPES.includes(file.type)) return modalError("El archivo debe ser PDF, JPG, PNG o WebP.");
    if (file.size > MAX_EMPLOYEE_DOC_BYTES) return modalError(`El archivo pesa ${formatBytes(file.size)}. El máximo es 10 MB.`);
    if (doc.file) {
      const ok = await modalConfirm("Se reemplaza el archivo actual. El anterior se borra.", { title: "¿Reemplazar el archivo?", confirmText: "Reemplazar" });
      if (!ok) return;
    }
    const formData = new FormData();
    formData.set("file", file);
    const res = await withLoading(uploadEmployeeDocFile(employeeId, doc.id, formData), "Subiendo archivo...");
    if (!res.success || !res.data) return failed(res);
    replace(res.data);
    toast.success(res.message);
  };

  const removeFile = async (doc: IEmployeeDoc) => {
    const ok = await modalConfirm("Se borra el archivo. El documento se queda en el expediente, sin archivo.", {
      title: "¿Quitar el archivo?",
      confirmText: "Quitar",
      danger: true,
    });
    if (!ok) return;
    const res = await withLoading(removeEmployeeDocFile(employeeId, doc.id), "Quitando archivo...");
    if (!res.success || !res.data) return failed(res);
    replace(res.data);
    toast.success(res.message);
  };

  const remove = async (doc: IEmployeeDoc) => {
    const ok = await modalConfirm("Se quita el documento y se borra su archivo. Podrás volver a agregar ese tipo después.", {
      title: `¿Sacar ${doc.type.name} del expediente?`,
      confirmText: "Sacar",
      danger: true,
    });
    if (!ok) return;
    const res = await withLoading(deleteEmployeeDoc(employeeId, doc.id), "Quitando documento...");
    if (!res.success) return failed(res);
    setDocs((current) => current.filter((item) => item.id !== doc.id));
    toast.success(res.message);
  };

  // Recién agregado: se ofrece subir el archivo de una vez
  const onAdded = async (doc: IEmployeeDoc) => {
    setDocs((current) => [...current, doc].sort((a, b) => a.type.name.localeCompare(b.type.name, "es")));
    if (!access.update) return;
    const upload = await modalConfirm(`${doc.type.name} quedó sin archivo.`, { title: "¿Subir el archivo ahora?", confirmText: "Subir archivo", cancelText: "Después" });
    if (upload) pickFile(doc);
  };

  const chips = [
    `${summary.total} ${summary.total === 1 ? "documento" : "documentos"}`,
    summary.missing > 0 && `${summary.missing} sin archivo`,
    summary.expired > 0 && `${summary.expired} ${summary.expired === 1 ? "vencido" : "vencidos"}`,
    summary.expiring > 0 && `${summary.expiring} por vencer`,
  ].filter((chip): chip is string => !!chip);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {summary.total > 0 &&
            chips.map((chip) => (
              <span key={chip} className="badge badge-ghost">
                {chip}
              </span>
            ))}
        </div>
        <ConditionalRender cond={access.create}>
          <button type="button" className="btn btn-neutral btn-sm" onClick={() => setAdding(true)}>
            <FilePlus className="size-4" aria-hidden="true" />
            Agregar documento
          </button>
        </ConditionalRender>
      </div>

      <input ref={fileInput} type="file" accept={EMPLOYEE_DOC_ACCEPT} className="hidden" onChange={onFile} />

      {!docs.length ? (
        <StateMessage message="El expediente está vacío. Agrega los documentos que necesitas pedirle al empleado." />
      ) : (
        <ul className="flex flex-col gap-3">
          {docs.map((doc) => (
            <DocCard
              key={doc.id}
              doc={doc}
              timeZone={timeZone}
              access={access}
              onOpen={() => open(doc)}
              onUpload={() => pickFile(doc)}
              onEdit={() => setEditing(doc)}
              onRemoveFile={() => removeFile(doc)}
              onDelete={() => remove(doc)}
              onHistory={() => setHistory(doc)}
            />
          ))}
        </ul>
      )}

      <GeneratedDocs docs={generated} canSeeActs={canSeeActs} canSeePenalties={canSeePenalties} canSeeCertificates={canSeeCertificates} onOpen={(doc) => void openGenerated(doc)} />

      {adding && (
        <AddDocDialog
          employeeId={employeeId}
          existingTypeIds={docs.map((doc) => doc.type.id)}
          onClose={() => setAdding(false)}
          onAdded={onAdded}
        />
      )}
      {editing && <EditDocDialog employeeId={employeeId} doc={editing} onClose={() => setEditing(null)} onSaved={replace} />}
      {history && <HistoryDialog doc={history} timeZone={timeZone} onClose={() => setHistory(null)} />}
    </section>
  );
}
