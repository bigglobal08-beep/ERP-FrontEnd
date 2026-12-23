"use client";

import { Eye, Pencil, RotateCcw } from "lucide-react";
import { useState } from "react";
import { saveRhEmailSettings, sendRhTestEmail } from "@/app/actions/rh-emails-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import EmailTemplateCard from "@/components/ui/email/EmailTemplateCard";
import { modalConfirm, modalError, modalPrompt, modalSuccess, modalWarning, withLoading } from "@/components/ui/modal/modal";
import {
  RH_EMAIL_TEMPLATES,
  TEMPLATE_AUDIENCE_TEXT,
  templateAudience,
  type IRhEmailGroup,
  type IRhEmailSettings,
  type IRhEmailTemplate,
  type IRhSignatureImage,
  type RhEmailTemplate,
} from "@/lib/adminEmployees/rhEmails";
import RhEmailTemplateDialog, { type RhTemplateText } from "./RhEmailTemplateDialog";

// Si el back no mandara los grupos, todas las plantillas en uno solo
const fallbackGroups = (): IRhEmailGroup[] => [{ key: "all", label: "Plantillas", templates: [...RH_EMAIL_TEMPLATES] }];

const sameText = (a: RhTemplateText, b: RhTemplateText) =>
  a.subject.trim() === b.subject.trim() && a.body.trim() === b.body.trim();

/** "Permisos: firma pendiente" dentro del grupo Permisos se muestra como "Firma pendiente". */
const shortLabel = (label: string, group: string) => {
  const text = label.startsWith(`${group}: `) ? label.slice(group.length + 2) : label;
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/**
 * Plantillas de los correos de RH, con la misma vista que Ajustes › Plantillas de correo. A diferencia de aquellas,
 * RH tiene un solo texto por correo (no se elige al enviar) y cada correo se prende o apaga. Cada cambio se guarda solo.
 */
export default function RhEmailTemplates({
  settings,
  signatureText,
  unsaved,
  editable,
  userEmail,
  onSaved,
  onImagesChanged,
}: {
  settings: IRhEmailSettings;
  // Texto de la firma como está en el formulario de arriba
  signatureText: string;
  // El formulario de arriba (servidor, copias y firma) tiene cambios sin guardar
  unsaved: boolean;
  editable: boolean;
  userEmail: string;
  // signatureText solo viene si también se guardó la firma
  onSaved: (templates: IRhEmailSettings["templates"], signatureText?: string) => void;
  onImagesChanged: (images: IRhSignatureImage[]) => void;
}) {
  const allGroups = settings.groups?.length ? settings.groups : fallbackGroups();
  // CONSTANCIAS OCULTAS: sin su grupo de plantillas (lo guardado no cambia). Para regresarlo, usa allGroups
  const groups = allGroups.filter((group) => group.key !== "certificates");
  const [template, setTemplate] = useState<RhEmailTemplate>(groups[0].templates[0]);
  const [open, setOpen] = useState(false);

  const original = settings.defaultTemplates[template] ?? { enabled: false, subject: "", body: "" };
  const current = settings.templates[template] ?? original;
  const customized = !sameText(current, original);
  const label = settings.labels?.[template] ?? template;
  const audience = templateAudience(template);
  // La prueba usa el servidor guardado: sin servidor ni remitente de RH no hay con qué mandarla
  const testReady = !!settings.smtp.host && !!settings.smtp.fromEmail;

  /** Guarda esta plantilla y, si viene, la firma. Regresa el error, o null si se guardó. */
  const save = async (changes: Partial<IRhEmailTemplate>, signature?: string): Promise<string | null> => {
    const next = { enabled: current.enabled, subject: current.subject, body: current.body, ...changes };
    const input = { templates: { [template]: next }, ...(signature !== undefined && { signatureText: signature }) };
    const res = await withLoading(saveRhEmailSettings(input), "Guardando plantilla...");
    if (!res.success || !res.data) return res.fieldErrors?.[0]?.message ?? res.message;
    onSaved(res.data.templates, signature === undefined ? undefined : (res.data.signatureText ?? ""));
    return null;
  };

  const saveText = async (text: RhTemplateText, signature: string) => {
    // La firma solo va si cambió respecto a lo guardado o a lo que está en el formulario
    const changed = signature !== (settings.signatureText ?? "").trim() || signature !== signatureText.trim();
    const error = await save(text, changed ? signature : undefined);
    if (!error) setOpen(false);
    return error;
  };

  const toggle = async () => {
    const question = current.enabled ? `¿Dejar de enviar el correo «${label}»?` : `¿Enviar el correo «${label}»?`;
    if (!(await modalConfirm(question))) return;
    const error = await save({ enabled: !current.enabled });
    if (error) await modalError(error);
  };

  const restore = async () => {
    const confirmed = await modalConfirm("Se perderán el asunto y el mensaje personalizados.", {
      title: "¿Usar la plantilla original?",
      confirmText: "Usar original",
    });
    if (!confirmed) return;
    const error = await save({ subject: original.subject, body: original.body });
    if (error) await modalError(error);
  };

  const sendTest = async () => {
    if (unsaved) return void modalWarning("Guarda primero los cambios del servidor, las copias o la firma para probar con ellos.");
    const to = await modalPrompt("Se envía con datos de ejemplo y con lo que está guardado.", {
      title: "Enviar prueba",
      label: "Correo",
      maxLength: 200,
      defaultValue: userEmail,
      confirmText: "Enviar",
    });
    if (!to) return;
    const res = await withLoading(sendRhTestEmail({ template, to: to.trim() }), "Enviando prueba...");
    if (!res.success) return void modalError(res.message);
    await modalSuccess(res.message || `Correo de prueba enviado a ${to.trim()}`);
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold">Plantillas</h2>
        <p className="text-base-content/70 max-w-3xl text-sm">
          Los correos de RH salen solos con la plantilla en uso, si el correo está activo. Cada cambio de esta sección se guarda al momento.
        </p>
      </div>
      <ConditionalRender cond={!settings.enabled}>
        <p className="text-warning text-sm">
          «Enviar correos de RH» está apagado: aunque un correo esté activo, no sale hasta que lo prendas.
        </p>
      </ConditionalRender>
      <div className="grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <ul className="menu border-base-300 bg-base-100 rounded-box w-full self-start border p-2">
          {groups.map((group) => (
            <li key={group.key}>
              <span className="menu-title">{group.label}</span>
              <ul>
                {group.templates.map((key) => (
                  <li key={key}>
                    <button
                      type="button"
                      className={`flex justify-between gap-2 ${key === template ? "menu-active" : ""}`}
                      aria-current={key === template || undefined}
                      onClick={() => setTemplate(key)}
                    >
                      <span className="min-w-0 whitespace-normal">{shortLabel(settings.labels?.[key] ?? key, group.label)}</span>
                      <span className={`badge badge-xs shrink-0 ${settings.templates[key]?.enabled ? "badge-success badge-soft" : "badge-ghost"}`}>
                        {settings.templates[key]?.enabled ? "Activo" : "Apagado"}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        <section className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold">{label}</h2>
              {audience && <p className="text-base-content/60 text-sm">{TEMPLATE_AUDIENCE_TEXT[audience]}</p>}
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="toggle toggle-sm toggle-primary"
                checked={current.enabled}
                disabled={!editable}
                onChange={() => void toggle()}
              />
              Enviar este correo
            </label>
          </div>
          <EmailTemplateCard
            name="Original"
            subject={original.subject}
            body={original.body}
            isDefault={!customized}
            badge="En uso"
            note="Del sistema"
          >
            {customized
              ? editable && (
                  <button type="button" className="btn btn-ghost btn-xs" onClick={restore}>
                    <RotateCcw className="size-3" aria-hidden="true" /> Usar original
                  </button>
                )
              : <OpenButton editable={editable} label="Personalizar" onClick={() => setOpen(true)} />}
          </EmailTemplateCard>
          <ConditionalRender cond={customized}>
            <EmailTemplateCard name="Personalizada" subject={current.subject} body={current.body} isDefault badge="En uso">
              <OpenButton editable={editable} label="Editar" onClick={() => setOpen(true)} />
            </EmailTemplateCard>
          </ConditionalRender>
        </section>
      </div>
      {open && (
        <RhEmailTemplateDialog
          template={template}
          label={label}
          initial={{ subject: current.subject, body: current.body }}
          variables={settings.variables[template] ?? []}
          signatureText={signatureText}
          signatureImages={settings.signatureImages ?? []}
          editable={editable}
          testReady={testReady}
          onImagesChanged={onImagesChanged}
          onSave={saveText}
          onTest={sendTest}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}

/** Abre el editor; sin permiso de edición, solo para ver la plantilla y su vista previa. */
function OpenButton({ editable, label, onClick }: { editable: boolean; label: string; onClick: () => void }) {
  const Icon = editable ? Pencil : Eye;
  return (
    <button type="button" className="btn btn-ghost btn-xs" onClick={onClick}>
      <Icon className="size-3" aria-hidden="true" /> {editable ? label : "Ver"}
    </button>
  );
}
