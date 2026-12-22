"use client";

import { RotateCcw, Send } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useController, useFormContext, useFormState, useWatch, type Control } from "react-hook-form";
import { previewRhEmail, sendRhTestEmail } from "@/app/actions/rh-emails-actions";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldWrapper from "@/components/ui/form/FieldWrapper";
import { modalConfirm, modalError, modalPrompt, modalSuccess, modalWarning, withLoading } from "@/components/ui/modal/modal";
import {
  TEMPLATE_AUDIENCE_TEXT,
  templateAudience,
  type IRhEmailPreview,
  type IRhEmailSettings,
  type RhEmailTemplate,
} from "@/lib/adminEmployees/rhEmails";
import type { RhEmailsSchemaInput, RhEmailsSchemaType } from "@/schemas/rh-emails.schema";

type Values = RhEmailsSchemaInput;
type FormControl = Control<Values, unknown, RhEmailsSchemaType>;
type TemplatePart = "subject" | "body";

const pathOf = (template: RhEmailTemplate, part: TemplatePart) =>
  `templates.${template}.${part}` as `templates.docExpiring.${TemplatePart}`;

// El correo va en un iframe sin scripts; el diseño del back es para fondo blanco (como se ve en el buzón)
const previewDocument = (html: string) =>
  `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:16px;background:#fff">${html}</body></html>`;

/** Asunto o texto de la plantilla: campo propio para poder insertar variables donde está el cursor. */
function TemplateInput({
  name,
  part,
  control,
  editable,
  inputRef,
  onFocus,
}: {
  name: ReturnType<typeof pathOf>;
  part: TemplatePart;
  control: FormControl;
  editable: boolean;
  inputRef: { current: HTMLInputElement | HTMLTextAreaElement | null };
  onFocus: () => void;
}) {
  const {
    field,
    fieldState: { error },
  } = useController({ control, name });
  const common = {
    name: field.name,
    value: field.value ?? "",
    disabled: !editable,
    onChange: (event: { target: { value: string } }) => field.onChange(event.target.value),
    onBlur: field.onBlur,
    onFocus,
    "aria-invalid": !!error,
  };
  const setRef = (element: HTMLInputElement | HTMLTextAreaElement | null) => {
    field.ref(element);
    inputRef.current = element;
  };

  return (
    <FieldWrapper name={field.name} label={part === "subject" ? "Asunto *" : "Texto *"} error={error?.message}>
      {part === "subject" ? (
        <input {...common} ref={setRef} maxLength={200} className={`input w-full ${error ? "input-error" : ""}`} />
      ) : (
        <textarea
          {...common}
          ref={setRef}
          rows={10}
          maxLength={5000}
          className={`textarea w-full ${error ? "textarea-error" : ""}`}
        />
      )}
    </FieldWrapper>
  );
}

/** Vista previa del borrador con datos de ejemplo (500 ms después de dejar de escribir). */
function TemplatePreview({
  template,
  control,
  onError,
}: {
  template: RhEmailTemplate;
  control: FormControl;
  onError: (field: string | null, message: string) => void;
}) {
  const [subject, body] = useWatch({ control, name: [pathOf(template, "subject"), pathOf(template, "body")] }) as [
    string | undefined,
    string | undefined,
  ];
  const [preview, setPreview] = useState<IRhEmailPreview | null>(null);
  const [error, setError] = useState("");
  const empty = !subject?.trim() || !body?.trim();

  useEffect(() => {
    if (empty) return;
    let alive = true;
    const timer = window.setTimeout(async () => {
      const res = await previewRhEmail({ template, subject: subject!.trim(), body: body!.trim() });
      if (!alive) return;
      if (res.success && res.data) {
        setPreview(res.data);
        setError("");
        onError(null, "");
        return;
      }
      // Variable que no existe: el mensaje va debajo de su campo
      const fieldError = res.fieldErrors?.[0];
      setError(fieldError ? "Corrige el asunto o el texto para ver la vista previa." : res.message);
      if (fieldError) onError(fieldError.field, fieldError.message);
    }, 500);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [template, subject, body, empty, onError]);

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span className="text-sm font-medium">Vista previa</span>
      {empty ? (
        <p className="text-base-content/60 text-sm">Escribe el asunto y el texto para ver la vista previa.</p>
      ) : error ? (
        <p className="text-error text-sm" role="alert">
          {error}
        </p>
      ) : !preview ? (
        <div className="skeleton rounded-box h-80 w-full" />
      ) : (
        <>
          <p className="text-sm">
            <span className="text-base-content/60">Asunto: </span>
            <span className="font-medium break-words">{preview.subject}</span>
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
  );
}

/**
 * Editor de una plantilla de correo de RH: switch, asunto, texto, variables, vista previa, restaurar el texto de
 * fábrica y enviar prueba, todo con la clave `template`. Va dentro del formulario de la pestaña Correos.
 */
export default function RhEmailTemplateEditor({
  template,
  settings,
  editable,
  userEmail,
  testReady,
}: {
  template: RhEmailTemplate;
  settings: IRhEmailSettings;
  editable: boolean;
  userEmail: string;
  // Hay servidor y remitente de RH guardados (la prueba usa lo guardado)
  testReady: boolean;
}) {
  const methods = useFormContext<Values, unknown, RhEmailsSchemaType>();
  const { control, setError, clearErrors } = methods;
  const { isDirty } = useFormState({ control });
  const paths = { subject: pathOf(template, "subject"), body: pathOf(template, "body") };
  const variables = settings.variables[template] ?? [];
  const audience = templateAudience(template);

  // Último campo de la plantilla que tuvo el foco: ahí se insertan las variables
  const subjectRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const bodyRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const lastPart = useRef<TemplatePart>("body");

  const insertVariable = (key: string) => {
    const part = lastPart.current;
    const element = part === "subject" ? subjectRef.current : bodyRef.current;
    const current = String(methods.getValues(paths[part]) ?? "");
    const token = `{${key}}`;
    const start = element?.selectionStart ?? current.length;
    const end = element?.selectionEnd ?? current.length;
    methods.setValue(paths[part], current.slice(0, start) + token + current.slice(end), { shouldDirty: true });
    // El cursor queda después de la variable
    requestAnimationFrame(() => {
      element?.focus();
      element?.setSelectionRange(start + token.length, start + token.length);
    });
  };

  // La vista previa marca en su campo una variable que no existe y lo limpia cuando ya está bien
  const previewError = useCallback(
    (field: string | null, message: string) => {
      if (field) setError(field as ReturnType<typeof pathOf>, { type: "server", message });
      else clearErrors([pathOf(template, "subject"), pathOf(template, "body")]);
    },
    [setError, clearErrors, template],
  );

  const restoreDefaults = async () => {
    const confirmed = await modalConfirm(
      "Se pondrán el asunto y el texto de fábrica en el borrador. Se guardan con el botón Guardar.",
      {
        title: "¿Restaurar texto de fábrica?",
        confirmText: "Restaurar",
      },
    );
    if (!confirmed) return;
    const defaults = settings.defaultTemplates[template];
    methods.setValue(paths.subject, defaults?.subject ?? "", { shouldDirty: true });
    methods.setValue(paths.body, defaults?.body ?? "", { shouldDirty: true });
    methods.clearErrors([paths.subject, paths.body]);
  };

  // La prueba usa lo guardado: con cambios pendientes no probaría lo que se ve
  const sendTest = async () => {
    if (isDirty) {
      await modalWarning("Guarda primero para probar con estos cambios.");
      return;
    }
    const to = await modalPrompt("¿A qué correo mando la prueba?", {
      title: "Enviar prueba",
      label: "Correo",
      maxLength: 200,
      defaultValue: userEmail,
      confirmText: "Enviar",
    });
    if (!to) return;
    const res = await withLoading(sendRhTestEmail({ template, to: to.trim() }), "Enviando prueba...");
    if (!res.success) {
      await modalError(res.message);
      return;
    }
    await modalSuccess(res.message || `Correo de prueba enviado a ${to.trim()}`);
  };

  return (
    <div className="border-base-300 rounded-box flex flex-col gap-4 border p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold">{settings.labels?.[template] ?? template}</h3>
          {audience && <p className="text-base-content/60 text-sm">{TEMPLATE_AUDIENCE_TEXT[audience]}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {editable && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={restoreDefaults}>
              <RotateCcw className="size-4" aria-hidden="true" />
              Restaurar texto de fábrica
            </button>
          )}
          {editable && (
            <span
              className={testReady ? "" : "tooltip"}
              data-tip={testReady ? undefined : "Guarda primero el servidor SMTP de RH"}
            >
              <button type="button" className="btn btn-sm" disabled={!testReady} onClick={sendTest}>
                <Send className="size-4" aria-hidden="true" />
                Enviar prueba
              </button>
            </span>
          )}
        </div>
      </div>
      <FieldBoolean<Values>
        name={`templates.${template}.enabled` as "templates.docExpiring.enabled"}
        label="Enviar este correo"
        variant="toggle"
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3">
          <TemplateInput
            name={paths.subject}
            part="subject"
            control={control}
            editable={editable}
            inputRef={subjectRef}
            onFocus={() => (lastPart.current = "subject")}
          />
          <TemplateInput
            name={paths.body}
            part="body"
            control={control}
            editable={editable}
            inputRef={bodyRef}
            onFocus={() => (lastPart.current = "body")}
          />
          {editable && variables.length > 0 && (
            <div className="flex flex-col gap-1">
              <span className="text-base-content/70 text-xs">Variables (se insertan donde está el cursor):</span>
              <div className="flex flex-wrap gap-1">
                {variables.map((variable) => (
                  <span key={variable.key} className="tooltip" data-tip={`${variable.label} (ej. ${variable.example})`}>
                    <button
                      type="button"
                      className="btn btn-xs btn-soft font-mono"
                      // Sin quitar el foco del campo: así se conserva la posición del cursor
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => insertVariable(variable.key)}
                    >
                      {`{${variable.key}}`}
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
        <TemplatePreview template={template} control={control} onError={previewError} />
      </div>
    </div>
  );
}
