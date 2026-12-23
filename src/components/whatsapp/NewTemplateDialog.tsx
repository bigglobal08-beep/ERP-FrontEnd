"use client";

import { useRef, useState } from "react";
import { createWhatsappTemplate } from "@/app/actions/whatsapp-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import type { IWhatsappKindInfo, WhatsappScope } from "@/lib/whatsapp/interface";
import {
  actionErrorText,
  BODY_MAX,
  bodyError,
  bodyLength,
  bodyPreview,
  cleanTemplateName,
  FOOTER_MAX,
  LANGUAGE_OPTIONS,
} from "@/lib/whatsapp/rules";
import TemplateBubble from "./TemplateBubble";

type Errors = Partial<Record<"name" | "body" | "footer", string>>;
const ERROR_FIELDS = ["name", "body", "footer"];

/** Plantilla nueva: se crea en la cuenta de Meta y queda en revisión. */
export default function NewTemplateDialog({
  scope,
  kinds,
  onClose,
  onCreated,
}: {
  scope: WhatsappScope;
  kinds: IWhatsappKindInfo[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [kind, setKind] = useState(kinds[0]);
  const [name, setName] = useState(kind.suggestion.name);
  const [body, setBody] = useState(kind.suggestion.body);
  const [language, setLanguage] = useState(LANGUAGE_OPTIONS[0].value);
  const [category, setCategory] = useState("UTILITY");
  const [footer, setFooter] = useState("");
  const [withDocument, setWithDocument] = useState(kind.document);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const { variables } = kind;

  const changeKind = (key: string) => {
    const next = kinds.find((item) => item.kind === key);
    if (!next) return;
    // Lo que el usuario ya escribió se queda; solo se cambia lo sugerido o vacío
    if (!name || name === kind.suggestion.name) setName(next.suggestion.name);
    if (!body.trim() || body === kind.suggestion.body) setBody(next.suggestion.body);
    setWithDocument(next.document);
    setKind(next);
    setErrors({});
  };

  const insert = (key: string) => {
    const field = bodyRef.current;
    const start = field?.selectionStart ?? body.length;
    const end = field?.selectionEnd ?? body.length;
    const text = `{${key}}`;
    setBody(body.slice(0, start) + text + body.slice(end));
    // El cursor queda después de la variable, ya con el texto nuevo en pantalla
    requestAnimationFrame(() => {
      field?.focus();
      field?.setSelectionRange(start + text.length, start + text.length);
    });
  };

  const submit = async () => {
    if (saving) return;
    const wrongBody = bodyError(body, variables);
    const invalid: Errors = {
      ...(!name && { name: "Escribe el nombre." }),
      ...(wrongBody && { body: wrongBody }),
      ...(/[{}]/.test(footer) && { footer: "El pie no lleva variables." }),
    };
    setError("");
    setErrors(invalid);
    if (Object.keys(invalid).length) return;
    setSaving(true);
    try {
      if (!(await modalConfirm("¿Mandar la plantilla a revisión de Meta?"))) return;
      const res = await withLoading(
        createWhatsappTemplate(scope, {
          kind: kind.kind,
          name,
          language,
          category,
          body: body.trim(),
          footer: footer.trim() || null,
          withDocument: kind.document && withDocument,
        }),
        "Creando la plantilla en Meta...",
      );
      if (!res.success) {
        const byField = Object.fromEntries(
          (res.fieldErrors ?? []).filter((item) => ERROR_FIELDS.includes(item.field)).map((item) => [item.field, item.message]),
        );
        setErrors(byField);
        if (!Object.keys(byField).length) setError(actionErrorText(res));
        return;
      }
      onClose();
      onCreated();
      await modalSuccess(res.message);
    } finally {
      setSaving(false);
    }
  };

  const length = bodyLength(body);
  return (
    <FormDialog title="Nueva plantilla" wide persistent onClose={() => { if (!saving) onClose(); }}>
      <div className="grid gap-4 text-sm lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-3">
          <ConditionalRender cond={kinds.length > 1}>
            <label className="flex flex-col gap-1">
              <span className="font-medium">Tipo *</span>
              <select className="select select-sm w-full" disabled={saving} value={kind.kind} onChange={(event) => changeKind(event.target.value)}>
                {kinds.map((item) => (
                  <option key={item.kind} value={item.kind}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          </ConditionalRender>
          <label className="flex flex-col gap-1">
            <span className="font-medium">Nombre *</span>
            <input
              className={`input input-sm w-full font-mono ${errors.name ? "input-error" : ""}`}
              disabled={saving}
              maxLength={512}
              autoComplete="off"
              value={name}
              onChange={(event) => setName(cleanTemplateName(event.target.value))}
            />
            <span className={`text-xs ${errors.name ? "text-error" : "text-base-content/60"}`}>
              {errors.name ?? "Solo minúsculas, números y guion bajo."}
            </span>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="font-medium">Idioma</span>
              <select className="select select-sm w-full" disabled={saving} value={language} onChange={(event) => setLanguage(event.target.value)}>
                {LANGUAGE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-medium">Categoría</span>
              <select className="select select-sm w-full" disabled={saving} value={category} onChange={(event) => setCategory(event.target.value)}>
                <option value="UTILITY">Utilidad</option>
                <option value="MARKETING">Marketing</option>
              </select>
              <span className="text-base-content/60 text-xs">Meta puede cambiar la categoría y cobra distinto cada una.</span>
            </label>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="whatsapp-body" className="font-medium">
              Texto *
            </label>
            <div className="flex flex-wrap gap-1">
              {variables.map((variable) => (
                <button
                  key={variable.key}
                  type="button"
                  className="btn btn-xs"
                  disabled={saving}
                  title={`Inserta {${variable.key}}`}
                  onClick={() => insert(variable.key)}
                >
                  {variable.label}
                </button>
              ))}
            </div>
            <textarea
              id="whatsapp-body"
              ref={bodyRef}
              className={`textarea textarea-sm w-full ${errors.body ? "textarea-error" : ""}`}
              disabled={saving}
              rows={7}
              maxLength={2000}
              value={body}
              onChange={(event) => setBody(event.target.value)}
            />
            <div className="flex justify-between gap-3 text-xs">
              <span className={errors.body ? "text-error" : "text-base-content/60"}>
                {errors.body ?? "No puede empezar ni terminar con una variable, ni llevar dos juntas."}
              </span>
              <span className={`shrink-0 tabular-nums ${length > BODY_MAX ? "text-error" : "text-base-content/60"}`}>
                {length}/{BODY_MAX}
              </span>
            </div>
          </div>
          <label className="flex flex-col gap-1">
            <span className="font-medium">Pie</span>
            <input
              className={`input input-sm w-full ${errors.footer ? "input-error" : ""}`}
              disabled={saving}
              maxLength={FOOTER_MAX}
              value={footer}
              onChange={(event) => setFooter(event.target.value)}
            />
            <span className={`text-xs ${errors.footer ? "text-error" : "text-base-content/60"}`}>
              {errors.footer ?? `Opcional, hasta ${FOOTER_MAX} caracteres y sin variables.`}
            </span>
          </label>
          <ConditionalRender cond={kind.document}>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                className="toggle toggle-sm"
                disabled={saving}
                checked={withDocument}
                onChange={(event) => setWithDocument(event.target.checked)}
              />
              Llevar el PDF del documento
            </label>
          </ConditionalRender>
        </div>
        <div className="flex flex-col gap-1">
          <span className="font-medium">Vista previa con datos de ejemplo</span>
          <TemplateBubble text={bodyPreview(body, variables)} footer={footer.trim() || null} document={kind.document && withDocument} />
        </div>
      </div>
      <ConditionalRender cond={!!error}>
        <p role="alert" className="text-error mt-3 text-sm">{error}</p>
      </ConditionalRender>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className="btn btn-sm" disabled={saving} onClick={onClose}>
          Cerrar
        </button>
        <button type="button" className="btn btn-primary btn-sm" disabled={saving} onClick={submit}>
          Crear plantilla
        </button>
      </div>
    </FormDialog>
  );
}
