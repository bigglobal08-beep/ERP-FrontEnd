"use client";

import { Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createEmailTemplate, previewEmailTemplate, sendEmailTemplateTest, updateEmailTemplate } from "@/app/actions/emailTemplates-actions";
import IconLabel from "@/components/ui/IconLabel";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalPrompt, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import type { IEmailTemplateGroup } from "@/lib/emailTemplates/interface";

/** id null = nueva. */
export type TemplateDraft = { id: string | null; name: string; subject: string; body: string };
type Part = "subject" | "body";

// El correo va en un iframe sin scripts y sobre fondo blanco, como se ve en el buzón
const previewDocument = (html: string) => `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:16px;background:#fff">${html}</body></html>`;

/** Editor de una plantilla: nombre, asunto, mensaje, variables, vista previa y prueba. */
export default function EmailTemplateDialog({ group, draft, userEmail, onClose }: { group: IEmailTemplateGroup; draft: TemplateDraft; userEmail: string; onClose: () => void }) {
  const router = useRouter();
  const [value, setValue] = useState(draft);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<{ subject: string; html: string } | null>(null);
  const [previewError, setPreviewError] = useState("");
  const subjectRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  // Último campo con el foco: ahí se insertan las variables
  const lastPart = useRef<Part>("body");
  const { type } = group;
  const { subject, body } = value;
  const complete = !!subject.trim() && !!body.trim();
  const dirty = value.name !== draft.name || subject !== draft.subject || body !== draft.body;

  useEffect(() => {
    if (!complete) return;
    let alive = true;
    const timer = window.setTimeout(async () => {
      const res = await previewEmailTemplate({ type, subject: subject.trim(), body: body.trim() });
      if (!alive) return;
      setPreviewError(res.success ? "" : (res.fieldErrors?.[0]?.message ?? res.message));
      if (res.success && res.data) setPreview(res.data);
    }, 500);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [type, subject, body, complete]);

  const insertVariable = (key: string) => {
    const part = lastPart.current;
    const element = part === "subject" ? subjectRef.current : bodyRef.current;
    const text = value[part];
    const token = `{${key}}`;
    const start = element?.selectionStart ?? text.length;
    const end = element?.selectionEnd ?? text.length;
    setValue({ ...value, [part]: text.slice(0, start) + token + text.slice(end) });
    requestAnimationFrame(() => {
      element?.focus();
      element?.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const close = async () => {
    if (saving) return;
    if (dirty && !(await modalConfirm("Tienes cambios sin guardar. ¿Cerrar y perderlos?"))) return;
    onClose();
  };

  const save = async () => {
    if (saving) return;
    setError("");
    if (!value.name.trim()) return setError("Escribe el nombre de la plantilla.");
    if (!complete) return setError("Escribe el asunto y el mensaje.");
    setSaving(true);
    try {
      const text = { name: value.name.trim(), subject: subject.trim(), body: body.trim() };
      const res = await withLoading(value.id ? updateEmailTemplate(value.id, text) : createEmailTemplate({ type, ...text }), "Guardando...");
      if (!res.success) return setError(res.fieldErrors?.[0]?.message ?? res.message);
      onClose();
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  const sendTest = async () => {
    setError("");
    if (!complete) return setError("Escribe el asunto y el mensaje.");
    const to = await modalPrompt("Se envía con datos de ejemplo y con el texto que ves, aunque no lo hayas guardado.", {
      title: "Enviar prueba",
      label: "Correo",
      maxLength: 200,
      defaultValue: userEmail,
      confirmText: "Enviar",
    });
    if (!to) return;
    const res = await withLoading(sendEmailTemplateTest({ type, subject: subject.trim(), body: body.trim(), to: to.trim() }), "Enviando prueba...");
    if (!res.success) return setError(res.message);
    await modalSuccess(res.message);
  };

  return (
    <FormDialog title={`${value.id ? "Editar" : "Nueva"} plantilla · ${group.label}`} wide="xl" persistent onClose={close}>
      <div className="grid gap-4 text-sm lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-medium"><IconLabel>Nombre *</IconLabel></span>
            <input className="input input-sm w-full" maxLength={80} placeholder="Ej. Cliente frecuente" value={value.name} onChange={(event) => setValue({ ...value, name: event.target.value })} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-medium"><IconLabel>Asunto *</IconLabel></span>
            <input
              ref={subjectRef}
              className="input input-sm w-full"
              maxLength={200}
              value={subject}
              onFocus={() => (lastPart.current = "subject")}
              onChange={(event) => setValue({ ...value, subject: event.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-medium"><IconLabel>Mensaje *</IconLabel></span>
            <textarea
              ref={bodyRef}
              className="textarea w-full"
              rows={11}
              maxLength={5000}
              value={body}
              onFocus={() => (lastPart.current = "body")}
              onChange={(event) => setValue({ ...value, body: event.target.value })}
            />
          </label>
          <div className="flex flex-col gap-1">
            <span className="text-base-content/70 text-xs">Variables: se cambian por los datos del documento. Se insertan donde está el cursor.</span>
            <div className="flex flex-wrap gap-1">
              {group.variables.map((variable) => (
                <button
                  key={variable.key}
                  type="button"
                  title={`${variable.label} (ej. ${variable.example})`}
                  className="btn btn-soft btn-xs font-mono"
                  // Sin quitar el foco del campo: así se conserva la posición del cursor
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => insertVariable(variable.key)}
                >
                  {`{${variable.key}}`}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-medium">Vista previa con datos de ejemplo</span>
          {!complete ? (
            <p className="text-base-content/60">Escribe el asunto y el mensaje para verla.</p>
          ) : previewError ? (
            <p role="alert" className="text-error">
              {previewError}
            </p>
          ) : !preview ? (
            <div className="skeleton rounded-box h-80 w-full" />
          ) : (
            <>
              <p className="break-words">
                <span className="text-base-content/60">Asunto: </span>
                <span className="font-medium">{preview.subject}</span>
              </p>
              <iframe title="Vista previa del correo" sandbox="" srcDoc={previewDocument(preview.html)} className="border-base-300 rounded-box h-96 w-full border" />
            </>
          )}
        </div>
      </div>
      {error && (
        <p role="alert" className="text-error mt-3 text-sm">
          {error}
        </p>
      )}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" className="btn btn-ghost btn-sm mr-auto" onClick={sendTest} disabled={saving}>
          <Send className="size-4" aria-hidden="true" /> Enviar prueba
        </button>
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
