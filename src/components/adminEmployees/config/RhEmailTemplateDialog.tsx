"use client";

import { Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { previewRhEmail } from "@/app/actions/rh-emails-actions";
import IconLabel from "@/components/ui/IconLabel";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalWarning } from "@/components/ui/modal/modal";
import {
  MAX_SIGNATURE_TEXT,
  type IRhEmailPreview,
  type IRhEmailVariable,
  type IRhSignatureImage,
  type RhEmailTemplate,
} from "@/lib/adminEmployees/rhEmails";
import { RhSignatureImages } from "./RhEmailSignature";

type Part = "subject" | "body";
export type RhTemplateText = Record<Part, string>;

// El correo va en un iframe sin scripts y sobre fondo blanco, como se ve en el buzón
const previewDocument = (html: string) =>
  `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:16px;background:#fff">${html}</body></html>`;

/** Editor de una plantilla de RH: asunto, mensaje, variables, firma, vista previa y prueba. Sin permiso solo se ve. */
export default function RhEmailTemplateDialog({
  template,
  label,
  initial,
  variables,
  signatureText,
  signatureImages,
  editable,
  testReady,
  onImagesChanged,
  onSave,
  onTest,
  onClose,
}: {
  template: RhEmailTemplate;
  label: string;
  initial: RhTemplateText;
  variables: IRhEmailVariable[];
  // Firma como está en la pantalla, aunque no se haya guardado
  signatureText: string;
  signatureImages: IRhSignatureImage[];
  editable: boolean;
  testReady: boolean;
  onImagesChanged: (images: IRhSignatureImage[]) => void;
  // Regresa el error para mostrarlo aquí; null = guardada
  onSave: (text: RhTemplateText, signatureText: string) => Promise<string | null>;
  onTest: () => Promise<void>;
  onClose: () => void;
}) {
  const [value, setValue] = useState(initial);
  const [signature, setSignature] = useState(signatureText);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<IRhEmailPreview | null>(null);
  const [previewError, setPreviewError] = useState("");
  const subjectRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  // Último campo con el foco: ahí se insertan las variables
  const lastPart = useRef<Part>("body");
  const { subject, body } = value;
  const complete = !!subject.trim() && !!body.trim();
  const dirty = subject !== initial.subject || body !== initial.body || signature !== signatureText;
  // Cambia al agregar, quitar o cambiar el ancho de una imagen: vuelve a pedir la vista previa
  const imagesKey = signatureImages.map((image) => `${image.id}-${image.width}`).join("|");

  useEffect(() => {
    if (!complete) return;
    let alive = true;
    const timer = window.setTimeout(async () => {
      const res = await previewRhEmail({
        template,
        subject: subject.trim(),
        body: body.trim(),
        signatureText: signature.trim(),
      });
      if (!alive) return;
      setPreviewError(res.success ? "" : (res.fieldErrors?.[0]?.message ?? res.message));
      if (res.success && res.data) setPreview(res.data);
    }, 500);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [template, subject, body, signature, imagesKey, complete]);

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
    if (!complete) return setError("Escribe el asunto y el mensaje.");
    setSaving(true);
    try {
      const message = await onSave({ subject: subject.trim(), body: body.trim() }, signature.trim());
      if (message) setError(message);
    } finally {
      setSaving(false);
    }
  };

  // El back manda la prueba con lo guardado: con cambios pendientes no probaría lo que se ve
  const sendTest = async () => {
    if (dirty) return void modalWarning("Guarda primero la plantilla para probar con estos cambios.");
    await onTest();
  };

  return (
    <FormDialog title={`${editable ? "Editar" : "Ver"} plantilla · ${label}`} wide="xl" persistent onClose={close}>
      <div className="grid gap-4 text-sm lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-medium"><IconLabel>Asunto *</IconLabel></span>
            <input
              ref={subjectRef}
              className="input input-sm w-full"
              maxLength={200}
              disabled={!editable}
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
              disabled={!editable}
              value={body}
              onFocus={() => (lastPart.current = "body")}
              onChange={(event) => setValue({ ...value, body: event.target.value })}
            />
          </label>
          <ConditionalRender cond={editable && variables.length > 0}>
            <div className="flex flex-col gap-1">
              <span className="text-base-content/70 text-xs">
                Variables: se cambian por los datos del aviso. Se insertan donde está el cursor.
              </span>
              <div className="flex flex-wrap gap-1">
                {variables.map((variable) => (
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
          </ConditionalRender>
          <section className="border-base-300 flex flex-col gap-3 border-t pt-3">
            <label className="flex flex-col gap-1">
              <span className="font-medium"><IconLabel>Firma</IconLabel></span>
              <span className="text-base-content/60 text-xs">
                Es la misma para todos los correos de RH: si la cambias aquí, cambia en todos.
              </span>
              <textarea
                className="textarea w-full"
                rows={5}
                maxLength={MAX_SIGNATURE_TEXT}
                disabled={!editable}
                value={signature}
                onChange={(event) => setSignature(event.target.value)}
              />
            </label>
            <RhSignatureImages images={signatureImages} editable={editable} onChanged={onImagesChanged} />
          </section>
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
              <iframe
                title="Vista previa del correo"
                sandbox=""
                srcDoc={previewDocument(preview.html)}
                className="border-base-300 rounded-box h-96 w-full border"
              />
            </>
          )}
        </div>
      </div>
      <ConditionalRender cond={!!error}>
        <p role="alert" className="text-error mt-3 text-sm">
          {error}
        </p>
      </ConditionalRender>
      <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
        <ConditionalRender cond={editable}>
          <div className="mr-auto flex flex-wrap items-center gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={sendTest} disabled={saving || !testReady}>
              <Send className="size-4" aria-hidden="true" /> Enviar prueba
            </button>
            <ConditionalRender cond={!testReady}>
              <span className="text-base-content/60 text-xs">Guarda primero el servidor SMTP de RH.</span>
            </ConditionalRender>
          </div>
        </ConditionalRender>
        <button type="button" className="btn btn-sm" onClick={close} disabled={saving}>
          {editable ? "Cancelar" : "Cerrar"}
        </button>
        <ConditionalRender cond={editable}>
          <button type="button" className="btn btn-primary btn-sm" onClick={save} disabled={saving}>
            Guardar
          </button>
        </ConditionalRender>
      </div>
    </FormDialog>
  );
}
