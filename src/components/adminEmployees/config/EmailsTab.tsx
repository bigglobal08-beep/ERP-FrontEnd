"use client";

import { RotateCcw, Send } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useController, useFormState, useWatch, type Control } from "react-hook-form";
import { previewRhEmail, saveRhEmailSettings, sendRhTestEmail } from "@/app/actions/rh-emails-actions";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldRadio from "@/components/ui/form/FieldRadio";
import FieldTags from "@/components/ui/form/FieldTags";
import FieldText from "@/components/ui/form/FieldText";
import FieldWrapper from "@/components/ui/form/FieldWrapper";
import FormGroup from "@/components/ui/form/FormGroup";
import { modalConfirm, modalError, modalPrompt, modalSuccess, modalWarning, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { MAX_RH_CC, type IRhEmailPreview, type IRhEmailSettings } from "@/lib/adminEmployees/rhEmails";
import {
  rhEmailsSchema,
  toRhEmailsInput,
  toRhEmailsValues,
  type RhEmailsSchemaInput,
  type RhEmailsSchemaType,
} from "@/schemas/rh-emails.schema";
import { SectionForm } from "./SettingsSection";

type Values = RhEmailsSchemaInput;
type TemplatePart = "subject" | "body";
const PATHS = { subject: "templates.docExpiring.subject", body: "templates.docExpiring.body" } as const;

// El correo va en un iframe sin scripts; el diseño del back es para fondo blanco (como se ve en el buzón)
const previewDocument = (html: string) =>
  `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:16px;background:#fff">${html}</body></html>`;

/** Asunto o texto de la plantilla: campo propio para poder insertar variables donde está el cursor. */
function TemplateInput({
  part,
  control,
  editable,
  inputRef,
  onFocus,
}: {
  part: TemplatePart;
  control: Control<Values, unknown, RhEmailsSchemaType>;
  editable: boolean;
  inputRef: { current: HTMLInputElement | HTMLTextAreaElement | null };
  onFocus: () => void;
}) {
  const {
    field,
    fieldState: { error },
  } = useController({ control, name: PATHS[part] });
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
  control,
  onError,
}: {
  control: Control<Values, unknown, RhEmailsSchemaType>;
  onError: (field: string | null, message: string) => void;
}) {
  const [subject, body] = useWatch({ control, name: [PATHS.subject, PATHS.body] }) as [string | undefined, string | undefined];
  const [preview, setPreview] = useState<IRhEmailPreview | null>(null);
  const [error, setError] = useState("");
  const empty = !subject?.trim() || !body?.trim();

  useEffect(() => {
    if (empty) return;
    let alive = true;
    const timer = window.setTimeout(async () => {
      const res = await previewRhEmail({ template: "docExpiring", subject: subject!.trim(), body: body!.trim() });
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
  }, [subject, body, empty, onError]);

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

function EmailsForm({
  settings,
  editable,
  userEmail,
  onSaved,
}: {
  settings: IRhEmailSettings;
  editable: boolean;
  userEmail: string;
  onSaved: (settings: IRhEmailSettings) => void;
}) {
  const methods = useZodForm(rhEmailsSchema, { defaultValues: toRhEmailsValues(settings) });
  const { control } = methods;
  const { isDirty } = useFormState({ control });
  // Los errores de las copias llegan por correo (cc.0): van en la lista
  const showError = useActionError(methods.setError, (field) => (field.startsWith("cc") ? "cc" : field));
  const [enabled, ownSmtp] = useWatch({ control, name: ["enabled", "ownSmtp"] });
  const variables = settings.variables.docExpiring ?? [];
  const { companySmtp } = settings;

  // Último campo de la plantilla que tuvo el foco: ahí se insertan las variables
  const subjectRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const bodyRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const lastPart = useRef<TemplatePart>("body");

  const insertVariable = (key: string) => {
    const part = lastPart.current;
    const element = part === "subject" ? subjectRef.current : bodyRef.current;
    const current = String(methods.getValues(PATHS[part]) ?? "");
    const token = `{${key}}`;
    const start = element?.selectionStart ?? current.length;
    const end = element?.selectionEnd ?? current.length;
    methods.setValue(PATHS[part], current.slice(0, start) + token + current.slice(end), { shouldDirty: true });
    // El cursor queda después de la variable
    requestAnimationFrame(() => {
      element?.focus();
      element?.setSelectionRange(start + token.length, start + token.length);
    });
  };

  // La vista previa marca en su campo una variable que no existe y lo limpia cuando ya está bien
  const { setError, clearErrors } = methods;
  const previewError = useCallback(
    (field: string | null, message: string) => {
      if (field) setError(field as typeof PATHS.subject, { type: "server", message });
      else clearErrors([PATHS.subject, PATHS.body]);
    },
    [setError, clearErrors],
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
    const defaults = settings.defaultTemplates.docExpiring;
    methods.setValue(PATHS.subject, defaults.subject, { shouldDirty: true });
    methods.setValue(PATHS.body, defaults.body, { shouldDirty: true });
    methods.clearErrors([PATHS.subject, PATHS.body]);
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
    const res = await withLoading(sendRhTestEmail({ template: "docExpiring", to: to.trim() }), "Enviando prueba...");
    if (!res.success) {
      await modalError(res.message);
      return;
    }
    await modalSuccess(res.message || `Correo de prueba enviado a ${to.trim()}`);
  };

  const onSubmit = async (values: RhEmailsSchemaType) => {
    if (!(await modalConfirm("¿Seguro que quieres guardar los correos de RH?"))) return false;
    const res = await withLoading(saveRhEmailSettings(toRhEmailsInput(values)), "Guardando correos de RH...");
    if (!res.success || !res.data) {
      await showError(res);
      return false;
    }
    await modalSuccess(res.message);
    onSaved(res.data);
  };

  return (
    <SectionForm methods={methods} editable={editable} onSubmit={onSubmit}>
      <FieldBoolean<Values>
        name="enabled"
        label="Enviar correos de RH"
        variant="toggle"
        info="Apagado no sale ningún correo de RH; los avisos siguen llegando a la campana."
      />

      <FormGroup title="Servidor">
        <FieldRadio<Values>
          name="ownSmtp"
          options={[
            {
              value: "company",
              label: `El de la empresa${companySmtp.fromEmail ? ` (${companySmtp.fromEmail})` : ""}`,
              disabled: !companySmtp.configured,
            },
            { value: "own", label: "Uno propio de RH" },
          ]}
        />
        {!companySmtp.configured && (
          <p className="text-base-content/70 text-sm">
            La empresa no tiene correo configurado: lo configura el dueño en Ajustes › Correo.
          </p>
        )}
      </FormGroup>

      {ownSmtp === "own" && (
        <FormGroup md={4}>
          <div className="md:col-span-2">
            <FieldText<Values> name="smtp.host" label={`Servidor SMTP${enabled ? " *" : ""}`} placeholder="smtp.gmail.com" />
          </div>
          <FieldNumber<Values> name="smtp.port" label="Puerto *" widget="integer" />
          <div className="flex items-end pb-2">
            <FieldBoolean<Values> name="smtp.secure" label="TLS directo (puerto 465)" />
          </div>
          <div className="md:col-span-2">
            <FieldText<Values> name="smtp.user" label="Usuario" autoComplete="off" />
          </div>
          <div className="md:col-span-2">
            <FieldText<Values>
              name="smtp.password"
              label="Contraseña"
              type="password"
              autoComplete="new-password"
              placeholder={settings.smtp.hasPassword ? "••••••• (guardada)" : ""}
              hint={settings.smtp.hasPassword ? "Déjala vacía para conservar la guardada." : undefined}
            />
          </div>
          <div className="md:col-span-2">
            <FieldText<Values>
              name="smtp.fromName"
              label={`Nombre del remitente${enabled ? " *" : ""}`}
              placeholder="Recursos Humanos"
            />
          </div>
          <div className="md:col-span-2">
            <FieldText<Values>
              name="smtp.fromEmail"
              label={`Correo remitente${enabled ? " *" : ""}`}
              placeholder="rh@miempresa.com"
            />
          </div>
          <div className="md:col-span-2">
            <FieldText<Values> name="smtp.replyTo" label="Responder a" placeholder="rh@miempresa.com" />
          </div>
        </FormGroup>
      )}

      <FieldTags<Values>
        name="cc"
        label="Copias"
        info="Reciben copia de todos los correos de RH."
        hint={`Separa cada correo con una coma. Máximo ${MAX_RH_CC}.`}
        placeholder="correo@miempresa.com"
        maxTags={MAX_RH_CC}
        maxLength={200}
      />

      <FormGroup title="Plantillas">
        <div className="border-base-300 rounded-box flex flex-col gap-4 border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">Documento por vencer</h3>
            <div className="flex flex-wrap gap-2">
              {editable && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={restoreDefaults}>
                  <RotateCcw className="size-4" aria-hidden="true" />
                  Restaurar texto de fábrica
                </button>
              )}
              {editable && (
                <button type="button" className="btn btn-sm" onClick={sendTest}>
                  <Send className="size-4" aria-hidden="true" />
                  Enviar prueba
                </button>
              )}
            </div>
          </div>
          <FieldBoolean<Values> name="templates.docExpiring.enabled" label="Enviar este correo" variant="toggle" />
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-3">
              <TemplateInput
                part="subject"
                control={control}
                editable={editable}
                inputRef={subjectRef}
                onFocus={() => (lastPart.current = "subject")}
              />
              <TemplateInput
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
            <TemplatePreview control={control} onError={previewError} />
          </div>
        </div>
      </FormGroup>
    </SectionForm>
  );
}

/** Configuración → Correos: servidor, copias y plantillas de los correos de RH. Guarda con su propio endpoint. */
export default function EmailsTab({
  settings: initial,
  editable,
  userEmail,
}: {
  settings: IRhEmailSettings;
  editable: boolean;
  userEmail: string;
}) {
  // Lo que regresa el back al guardar; al cambiar, el formulario se vuelve a montar con lo guardado
  const [settings, setSettings] = useState(initial);
  return (
    <EmailsForm
      key={settings.updatedAt ?? "new"}
      settings={settings}
      editable={editable}
      userEmail={userEmail}
      onSaved={setSettings}
    />
  );
}
