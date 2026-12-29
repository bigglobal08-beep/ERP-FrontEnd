"use client";

import { Eye, ImagePlus, RotateCcw, Trash2, TriangleAlert } from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";
import { useFormState, useWatch } from "react-hook-form";
import { z } from "zod";
import {
  fetchDocumentSettings,
  removeDocumentLogo,
  resizeDocumentLogo,
  updateDocumentFormat,
  uploadDocumentLogo,
} from "@/app/actions/employee-settings-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldText from "@/components/ui/form/FieldText";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormFields from "@/components/ui/form/FormFields";
import FormLayout from "@/components/ui/form/FormLayout";
import FormTabs from "@/components/ui/form/FormTabs";
import InfoTip from "@/components/ui/form/InfoTip";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import StateMessage from "@/components/ui/StateMessage";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import {
  DOCUMENT_PREVIEW_PATH,
  DOCUMENT_TEXT_FIELDS,
  LOGO_TYPES,
  MAX_LOGO_BYTES,
  type DocumentFormatInput,
  type DocumentTextField,
  type IDocumentFormat,
  type IDocumentLogo,
  type IDocumentSettings,
  type IDocumentTexts,
  type LogoSlot,
} from "@/lib/adminEmployees/documentSettings";
import type { ActionResponse } from "@/lib/definitions";
import EmployeeCanvases from "./EmployeeCanvases";

const TAB_INFO =
  "Los logos y textos que salen en los PDF de permisos, vacaciones, horas extras, penalizaciones y actas. {empresa} es la razón social de los datos de facturación de la empresa.";
const SIZE_INFO = "Tamaño máximo en el documento. La imagen se ajusta sin deformarse. 72 puntos = 1 pulgada.";
const TEXTS_INFO =
  "Va antes y después de la tabla de datos del formato. Usa las variables para que se llenen solas con los datos de cada solicitud.";

const LOGO_CARDS: { slot: LogoSlot; title: string; info?: string }[] = [
  { slot: "primary", title: "Logo principal (izquierda del encabezado)" },
  { slot: "secondary", title: "Logo secundario (derecha, opcional)", info: "Por ejemplo, una certificación o una segunda marca." },
];

const TEXT_LABELS: Record<DocumentTextField, string> = {
  title: "Título",
  intro: "Texto inicial",
  closing: "Texto final",
  footer: "Pie de página",
};

type Limits = IDocumentSettings["limits"];
type OnChanged = (settings: IDocumentSettings) => void;

const VIEWS = [
  { id: "texts", label: "Logos y textos" },
  { id: "designer", label: "Diseñador" },
];

/**
 * Pestaña "Formatos" de Configuración: logos (iguales en todos los PDF) y textos de cada formato, y el "Diseñador", que
 * decide dónde van en la hoja. Cada cambio de logos o textos regresa los formatos completos y la pestaña reemplaza su
 * estado con ellos.
 */
export default function DocumentsTab({ documents, editable }: { documents: ActionResponse<IDocumentSettings>; editable: boolean }) {
  const [settings, setSettings] = useState(documents.data ?? null);
  const [selected, setSelected] = useState(settings?.formats[0]?.key);
  const [view, setView] = useState("texts");

  if (!documents.success || !settings) return <StateMessage variant="error" message={documents.message} />;

  // CONSTANCIAS OCULTAS: sin su formato. Para regresarlo, usa settings.formats
  const formats = settings.formats.filter((format) => format.key !== "certificates");

  // Las URL de los logos caducan en 1 hora: si una imagen falla se vuelven a pedir (una sola vez por carga)
  const refreshUrls = async () => {
    const res = await fetchDocumentSettings();
    if (res.success && res.data) setSettings(res.data);
  };

  return (
    <>
      <FormTabs tabs={VIEWS} value={view} onChange={setView} />
      {/* Se monta al abrirlo: hasta entonces no pide nada, y al volver trae los logos y textos ya guardados */}
      {view === "designer" && (
        <EmployeeCanvases
          editable={editable}
          onEditTexts={(type) => {
            setSelected(type);
            setView("texts");
          }}
        />
      )}
      <div hidden={view !== "texts"} className="flex flex-col gap-6">
        <p className="text-base-content/70 flex items-center gap-1 text-sm">
          Logos y textos de los formatos de incidencias
          <InfoTip text={TAB_INFO} />
        </p>

        <section className="grid gap-4 md:grid-cols-2">
          {LOGO_CARDS.map((card) => {
            const logo = settings.logos[card.slot];
            return (
              <LogoCard
                // Se vuelve a montar con lo que regresó el back (tamaño guardado, imagen nueva)
                key={`${card.slot}-${logo.updatedAt}-${logo.width}-${logo.height}`}
                {...card}
                logo={logo}
                limits={settings.limits}
                editable={editable}
                onChanged={setSettings}
                onImageError={refreshUrls}
              />
            );
          })}
        </section>

        <section className="grid gap-4 md:grid-cols-[14rem_minmax(0,1fr)]">
          <ul className="menu bg-base-200 rounded-box w-full gap-1 self-start" aria-label="Formatos">
            {formats.map((format) => {
              const customized = DOCUMENT_TEXT_FIELDS.some((field) => format.customized[field]);
              return (
                <li key={format.key}>
                  <button
                    type="button"
                    className={`justify-between ${selected === format.key ? "menu-active" : ""}`}
                    onClick={() => setSelected(format.key)}
                  >
                    <span className="min-w-0 break-words text-left">{format.label}</span>
                    {customized && <span className="status status-primary shrink-0" title="Tiene textos propios" />}
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Todos los formatos quedan montados: cambiar de formato no pierde lo que no se ha guardado */}
          {formats.map((format) => (
            <div key={format.key} hidden={selected !== format.key} className="min-w-0">
              <FormatTexts format={format} limits={settings.limits} editable={editable} onChanged={setSettings} />
            </div>
          ))}
        </section>
      </div>
    </>
  );
}

// ---- Logos ----

function LogoCard({
  slot,
  title,
  info,
  logo,
  limits,
  editable,
  onChanged,
  onImageError,
}: {
  slot: LogoSlot;
  title: string;
  info?: string;
  logo: IDocumentLogo;
  limits: Limits;
  editable: boolean;
  onChanged: OnChanged;
  onImageError: () => void;
}) {
  const { width, height } = limits.logo;
  const schema = z.object({
    width: z
      .number({ error: "Escribe el ancho" })
      .int("Usa números enteros")
      .min(width.min, `Mínimo ${width.min} puntos`)
      .max(width.max, `Máximo ${width.max} puntos`),
    height: z
      .number({ error: "Escribe el alto" })
      .int("Usa números enteros")
      .min(height.min, `Mínimo ${height.min} puntos`)
      .max(height.max, `Máximo ${height.max} puntos`),
  });
  const methods = useZodForm(schema, { defaultValues: { width: logo.width, height: logo.height } });
  const showError = useActionError(methods.setError);
  const fileInput = useRef<HTMLInputElement>(null);
  const retried = useRef(false);

  const box = useWatch({ control: methods.control });
  const boxWidth = box.width || logo.width;
  const boxHeight = box.height || logo.height;

  const done = async (res: ActionResponse<IDocumentSettings>) => {
    if (!res.success || !res.data) {
      // 409: alguien más cambió los logos; se recargan para no pisar su cambio
      if (res.status === 409) await refreshAfterConflict(onChanged);
      await showError(res);
      return false;
    }
    onChanged(res.data);
    await modalSuccess(res.message);
  };

  const onResize = async (values: z.infer<typeof schema>) => {
    if (!(await modalConfirm("¿Seguro que quieres guardar el tamaño del logo?"))) return false;
    return done(await withLoading(resizeDocumentLogo(slot, values), "Guardando tamaño..."));
  };

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!LOGO_TYPES.includes(file.type)) return modalError("La imagen debe ser PNG o JPG.");
    if (file.size > MAX_LOGO_BYTES) return modalError("La imagen pesa más de 2 MB.");

    const formData = new FormData();
    formData.set("image", file);
    // El tamaño solo va si el usuario lo cambió y es válido; si no, el back conserva el que tenía
    const dirty = methods.formState.dirtyFields;
    if ((dirty.width || dirty.height) && (await methods.trigger())) {
      const values = methods.getValues();
      formData.set("width", String(values.width));
      formData.set("height", String(values.height));
    }
    await done(await withLoading(uploadDocumentLogo(slot, formData), "Subiendo logo..."));
  };

  const onRemove = async () => {
    if (!(await modalConfirm("El logo deja de salir en los formatos.", { title: "¿Quitar el logo?", danger: true, confirmText: "Quitar" }))) {
      return;
    }
    await done(await withLoading(removeDocumentLogo(slot), "Quitando logo..."));
  };

  return (
    <div className="card card-border bg-base-100">
      <div className="card-body gap-3 p-4">
        <h3 className="flex items-center gap-1 text-sm font-semibold">
          {title}
          {info && <InfoTip text={info} />}
        </h3>

        {/* Recuadro con la proporción de la caja en el PDF */}
        <div
          className="border-base-300 bg-base-200 mx-auto flex max-w-full items-center justify-center overflow-hidden rounded border border-dashed"
          style={{ aspectRatio: `${boxWidth} / ${boxHeight}`, width: `min(100%, ${Math.round(boxWidth * 1.5)}px)` }}
        >
          {logo.url ? (
            // eslint-disable-next-line @next/next/no-img-element -- URL firmada de R2 que caduca; next/image no aporta aquí
            <img
              src={logo.url}
              alt={title}
              className="size-full object-contain"
              onError={() => {
                if (retried.current) return;
                retried.current = true;
                onImageError();
              }}
            />
          ) : (
            <span className="text-base-content/50 px-2 text-center text-xs">Sin logo</span>
          )}
        </div>

        <ConditionalRender cond={!!logo.warning}>
          <div role="alert" className="alert alert-warning alert-soft py-2 text-sm">
            <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
            <span>{logo.warning}</span>
          </div>
        </ConditionalRender>

        <FormLayout methods={methods} onSubmit={onResize} errorMode="inline" guardUnsaved={false}>
          <FormFields disabled={!editable}>
            <div className="grid grid-cols-2 gap-3">
              <FieldNumber name="width" label="Ancho (puntos)" widget="integer" info={SIZE_INFO} min={width.min} max={width.max} />
              <FieldNumber name="height" label="Alto (puntos)" widget="integer" info={SIZE_INFO} min={height.min} max={height.max} />
            </div>
          </FormFields>

          <ConditionalRender cond={editable}>
            <div className="mt-2 flex flex-wrap justify-end gap-2">
              <input ref={fileInput} type="file" accept={LOGO_TYPES.join(",")} className="hidden" onChange={onFile} />
              <ConditionalRender cond={logo.configured}>
                <button type="button" className="btn btn-ghost btn-sm text-error" onClick={onRemove}>
                  <Trash2 className="size-4" aria-hidden="true" />
                  Quitar
                </button>
              </ConditionalRender>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => fileInput.current?.click()}>
                <ImagePlus className="size-4" aria-hidden="true" />
                {logo.configured ? "Cambiar imagen" : "Subir imagen"}
              </button>
              <ConditionalRender cond={logo.configured}>
                <button type="submit" className="btn btn-neutral btn-sm" disabled={methods.formState.isSubmitting}>
                  Guardar tamaño
                </button>
              </ConditionalRender>
            </div>
          </ConditionalRender>
        </FormLayout>
      </div>
    </div>
  );
}

async function refreshAfterConflict(onChanged: OnChanged) {
  const res = await fetchDocumentSettings();
  if (res.success && res.data) onChanged(res.data);
}

// ---- Textos de un formato ----

function textsSchema(limits: Limits["texts"]) {
  const optional = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres`);
  return z.object({
    title: z.string().trim().min(3, "El título debe tener al menos 3 caracteres").max(limits.title, `Máximo ${limits.title} caracteres`),
    intro: optional(limits.intro),
    closing: optional(limits.closing),
    footer: optional(limits.footer),
  });
}

function FormatTexts({
  format,
  limits,
  editable,
  onChanged,
}: {
  format: IDocumentFormat;
  limits: Limits;
  editable: boolean;
  onChanged: OnChanged;
}) {
  const schema = textsSchema(limits.texts);
  const methods = useZodForm(schema, { defaultValues: format.texts });
  const showError = useActionError(methods.setError);
  // Último campo enfocado y su elemento: ahí se insertan las variables
  const lastFocused = useRef<{ name: DocumentTextField; el: HTMLInputElement | HTMLTextAreaElement } | null>(null);
  const { isDirty, isSubmitting } = useFormState({ control: methods.control });

  // Deja el formulario con lo que regresó el back sin perder lo que el usuario sigue editando en otros campos
  const applySaved = (saved: IDocumentSettings, field?: DocumentTextField) => {
    onChanged(saved);
    const texts = saved.formats.find((item) => item.key === format.key)?.texts;
    if (!texts) return;
    if (field) {
      methods.reset(texts, { keepDirtyValues: true });
      methods.resetField(field, { defaultValue: texts[field] });
    } else {
      methods.reset(texts);
    }
  };

  const onSubmit = async (values: IDocumentTexts) => {
    // Solo los campos que cambiaron
    const changes: DocumentFormatInput = {};
    for (const field of DOCUMENT_TEXT_FIELDS) {
      if (values[field] !== format.texts[field]) changes[field] = values[field];
    }
    if (!Object.keys(changes).length) return;
    if (!(await modalConfirm(`¿Seguro que quieres guardar los textos de ${format.label}?`))) return false;

    const res = await withLoading(updateDocumentFormat(format.key, changes), "Guardando formato...");
    if (!res.success || !res.data) {
      await showError(res);
      return false;
    }
    applySaved(res.data);
    await modalSuccess(res.message);
  };

  const restore = async (field: DocumentTextField) => {
    const confirmed = await modalConfirm(`${TEXT_LABELS[field]} vuelve al texto del sistema.`, {
      title: "¿Restablecer el texto?",
      confirmText: "Restablecer",
    });
    if (!confirmed) return;
    const res = await withLoading(updateDocumentFormat(format.key, { [field]: null }), "Restableciendo texto...");
    if (!res.success || !res.data) return showError(res);
    applySaved(res.data, field);
    await modalSuccess(res.message);
  };

  const insertVariable = (key: string) => {
    const target = lastFocused.current;
    const name = target?.name ?? "intro";
    const current = methods.getValues(name) ?? "";
    const token = `{${key}}`;
    const start = target?.el.selectionStart ?? current.length;
    const end = target?.el.selectionEnd ?? current.length;
    methods.setValue(name, current.slice(0, start) + token + current.slice(end), { shouldDirty: true, shouldValidate: true });
    // El cursor queda después de la variable
    const position = start + token.length;
    requestAnimationFrame(() => {
      if (!target) return;
      target.el.focus();
      target.el.setSelectionRange(position, position);
    });
  };

  const remember = (name: DocumentTextField, el: HTMLInputElement | HTMLTextAreaElement) => {
    lastFocused.current = { name, el };
  };

  const preview = async () => {
    if (isDirty && !(await modalConfirm("La vista previa muestra lo guardado.", { title: "Hay cambios sin guardar", confirmText: "Ver vista previa" }))) {
      return;
    }
    await openPreview(format.key);
  };

  return (
    <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-1 font-semibold">
          {format.label}
          <InfoTip text={TEXTS_INFO} />
        </h3>
        <button type="button" className="btn btn-outline btn-sm" onClick={preview}>
          <Eye className="size-4" aria-hidden="true" />
          Vista previa
        </button>
      </div>

      <ConditionalRender cond={editable && format.variables.length > 0}>
        <div className="flex flex-col gap-1">
          <span className="text-base-content/70 text-xs">Variables (se insertan donde está el cursor):</span>
          <div className="flex flex-wrap gap-1">
            {format.variables.map((variable) => (
              <button
                key={variable.key}
                type="button"
                className="badge badge-outline hover:badge-primary cursor-pointer font-mono"
                title={variable.label}
                // No quita el foco del campo: la variable entra donde estaba el cursor
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => insertVariable(variable.key)}
              >
                {`{${variable.key}}`}
              </button>
            ))}
          </div>
        </div>
      </ConditionalRender>

      <FormFields disabled={!editable}>
        <div className="flex flex-col gap-2">
          <FieldText name="title" label={TEXT_LABELS.title} maxLength={limits.texts.title} onFocus={(event) => remember("title", event.currentTarget)} />
          <DefaultText format={format} field="title" editable={editable} onRestore={restore} />
          <FieldTextarea name="intro" label={TEXT_LABELS.intro} info={TEXTS_INFO} rows={4} maxLength={limits.texts.intro} onFocus={(event) => remember("intro", event.currentTarget)} />
          <DefaultText format={format} field="intro" editable={editable} onRestore={restore} />
          <FieldTextarea name="closing" label={TEXT_LABELS.closing} info={TEXTS_INFO} rows={format.key === "deviceWaiver" ? 16 : 4} maxLength={limits.texts.closing} onFocus={(event) => remember("closing", event.currentTarget)} />
          <DefaultText format={format} field="closing" editable={editable} onRestore={restore} />
          <FieldText name="footer" label={TEXT_LABELS.footer} maxLength={limits.texts.footer} onFocus={(event) => remember("footer", event.currentTarget)} />
          <DefaultText format={format} field="footer" editable={editable} onRestore={restore} />
        </div>
      </FormFields>

      <ConditionalRender cond={editable}>
        <div className="mt-2 flex justify-end">
          <button type="submit" className="btn btn-neutral btn-sm min-w-28" disabled={isSubmitting}>
            Guardar
          </button>
        </div>
      </ConditionalRender>
    </FormLayout>
  );
}

// Junto a un texto propio de la empresa: el del sistema en gris y el botón para volver a él
function DefaultText({
  format,
  field,
  editable,
  onRestore,
}: {
  format: IDocumentFormat;
  field: DocumentTextField;
  editable: boolean;
  onRestore: (field: DocumentTextField) => void;
}) {
  if (!format.customized[field]) return null;
  const fallback = format.defaults[field];
  return (
    <div className="-mt-1 flex items-start gap-2">
      <p className="text-base-content/50 line-clamp-2 min-w-0 flex-1 text-xs" title={fallback || undefined}>
        Texto del sistema: {fallback || "(vacío)"}
      </p>
      <ConditionalRender cond={editable}>
        <button type="button" className="btn btn-ghost btn-xs shrink-0" onClick={() => onRestore(field)}>
          <RotateCcw className="size-3" aria-hidden="true" />
          Restablecer
        </button>
      </ConditionalRender>
    </div>
  );
}

// El PDF se pide con la sesión (route handler) y se abre como blob en una pestaña nueva
async function openPreview(format: string) {
  // La pestaña se abre antes de esperar la respuesta: si no, el navegador la bloquea como ventana emergente
  const tab = window.open("", "_blank");
  const response = await withLoading(
    fetch(`${DOCUMENT_PREVIEW_PATH}?format=${encodeURIComponent(format)}`, { cache: "no-store" }).catch(() => null),
    "Generando vista previa...",
  );
  if (!response?.ok) {
    tab?.close();
    const message = response ? await response.text().catch(() => "") : "";
    await modalError(message || "No se pudo generar la vista previa.");
    return;
  }
  const url = URL.createObjectURL(await response.blob());
  if (tab) tab.location.href = url;
  else {
    // Pestaña bloqueada: se abre con un enlace (sin salir de la configuración)
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener";
    link.click();
  }
  // Se libera después de que la pestaña la cargue
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
