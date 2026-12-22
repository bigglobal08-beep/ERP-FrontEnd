"use client";

import { useState } from "react";
import { useWatch, type FieldErrors } from "react-hook-form";
import { saveRhEmailSettings } from "@/app/actions/rh-emails-actions";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldTags from "@/components/ui/form/FieldTags";
import FieldText from "@/components/ui/form/FieldText";
import FormGroup from "@/components/ui/form/FormGroup";
import { modalConfirm, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import {
  MAX_RH_CC,
  RH_EMAIL_TEMPLATES,
  type IRhEmailGroup,
  type IRhEmailSettings,
  type RhEmailTemplate,
} from "@/lib/adminEmployees/rhEmails";
import {
  rhEmailsSchema,
  toRhEmailsInput,
  toRhEmailsValues,
  type RhEmailsSchemaInput,
  type RhEmailsSchemaType,
} from "@/schemas/rh-emails.schema";
import RhEmailTemplateEditor from "./RhEmailTemplateEditor";
import { SectionForm } from "./SettingsSection";

type Values = RhEmailsSchemaInput;

// Si el back no mandara los grupos, todas las plantillas en uno solo
const fallbackGroups = (): IRhEmailGroup[] => [{ key: "all", label: "Plantillas", templates: [...RH_EMAIL_TEMPLATES] }];

/** Plantilla de un campo con error (templates.<clave>.<campo>), para abrir su grupo. */
const templateOfField = (field: string): RhEmailTemplate | null => {
  const key = /^templates\.([^.]+)\./.exec(field)?.[1];
  return key && (RH_EMAIL_TEMPLATES as readonly string[]).includes(key) ? (key as RhEmailTemplate) : null;
};

/** Selector de grupo; en los de incidencias, "Activo" si alguno de sus correos está prendido. */
function GroupTabs({
  groups,
  value,
  onChange,
  templates,
}: {
  groups: IRhEmailGroup[];
  value: string;
  onChange: (key: string) => void;
  templates: Values["templates"] | undefined;
}) {
  return (
    <div role="tablist" className="tabs tabs-border mb-3 overflow-x-auto">
      {groups.map((group) => {
        const incidence = group.templates.some((template) => template !== "docExpiring");
        const on = group.templates.filter((template) => templates?.[template]?.enabled).length;
        return (
          <button
            key={group.key}
            type="button"
            role="tab"
            aria-selected={value === group.key}
            className={`tab gap-2 whitespace-nowrap ${value === group.key ? "tab-active" : ""}`}
            onClick={() => onChange(group.key)}
          >
            {group.label}
            {incidence && (
              <span
                className={`badge badge-xs ${on ? "badge-success badge-soft" : "badge-ghost"}`}
                title={`${on} de ${group.templates.length} correos prendidos`}
              >
                {on ? "Activo" : "Apagado"}
              </span>
            )}
          </button>
        );
      })}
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
  const initialValues = toRhEmailsValues(settings);
  const methods = useZodForm(rhEmailsSchema, { defaultValues: initialValues });
  const { control } = methods;
  // Los errores de las copias llegan por correo (cc.0): van en la lista
  const showError = useActionError(methods.setError, (field) => (field.startsWith("cc") ? "cc" : field));
  const [enabled, templates] = useWatch({ control, name: ["enabled", "templates"] });
  // La prueba usa el servidor guardado: sin servidor ni remitente de RH no hay con qué mandarla
  const testReady = !!settings.smtp.host && !!settings.smtp.fromEmail;
  const groups = settings.groups?.length ? settings.groups : fallbackGroups();
  const [groupKey, setGroupKey] = useState(groups[0].key);
  const group = groups.find((item) => item.key === groupKey) ?? groups[0];

  // Un error en una plantilla de otro grupo abre ese grupo para que se vea
  const showGroupOf = (fields: string[]) => {
    const template = fields.map(templateOfField).find((item) => item !== null);
    if (template && !group.templates.includes(template)) {
      const target = groups.find((item) => item.templates.includes(template));
      if (target) setGroupKey(target.key);
    }
  };
  const onInvalid = (errors: FieldErrors<Values>) => {
    const failing = Object.entries(errors.templates ?? {}).flatMap(([key, value]) =>
      Object.keys((value as Record<string, unknown>) ?? {}).map((part) => `templates.${key}.${part}`),
    );
    showGroupOf(failing);
  };

  const onSubmit = async (values: RhEmailsSchemaType) => {
    if (!(await modalConfirm("¿Seguro que quieres guardar los correos de RH?"))) return false;
    const res = await withLoading(saveRhEmailSettings(toRhEmailsInput(values, initialValues)), "Guardando correos de RH...");
    if (!res.success || !res.data) {
      if (res.status === 400) showGroupOf((res.fieldErrors ?? []).map((error) => error.field));
      await showError(res);
      return false;
    }
    await modalSuccess(res.message);
    onSaved(res.data);
  };

  return (
    <SectionForm methods={methods} editable={editable} onSubmit={onSubmit} onInvalid={onInvalid}>
      <FieldBoolean<Values>
        name="enabled"
        label="Enviar correos de RH"
        variant="toggle"
        info="Apagado no sale ningún correo de RH; los avisos siguen llegando a la campana."
      />

      <FormGroup
        title="Servidor SMTP de RH"
        description="Los correos de RH salen de esta cuenta (por ejemplo rh@tuempresa.com). Es aparte del correo del ERP (Ajustes › Correo)."
        md={4}
      >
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

      <FieldTags<Values>
        name="cc"
        label="Copias"
        info="Solo se agregan al correo de Documento por vencer. Los correos de incidencias van solo a cada persona."
        hint={`Separa cada correo con una coma. Máximo ${MAX_RH_CC}.`}
        placeholder="correo@miempresa.com"
        maxTags={MAX_RH_CC}
        maxLength={200}
      />

      <FormGroup title="Plantillas">
        <GroupTabs groups={groups} value={group.key} onChange={setGroupKey} templates={templates} />
        {/* Solo el grupo elegido: cada editor pide su vista previa. Los valores de los demás siguen en el formulario */}
        <div className="flex flex-col gap-4">
          {group.templates.map((template) => (
            <RhEmailTemplateEditor
              key={template}
              template={template}
              settings={settings}
              editable={editable}
              userEmail={userEmail}
              testReady={testReady}
            />
          ))}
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
