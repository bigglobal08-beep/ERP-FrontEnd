"use client";

import { useState } from "react";
import { useFormState, useWatch } from "react-hook-form";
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
  type IRhEmailSettings,
  type IRhSignatureImage,
} from "@/lib/adminEmployees/rhEmails";
import {
  rhEmailsSchema,
  toRhEmailsInput,
  toRhEmailsValues,
  type RhEmailsSchemaInput,
  type RhEmailsSchemaType,
} from "@/schemas/rh-emails.schema";
import RhEmailSignature from "./RhEmailSignature";
import RhEmailTemplates from "./RhEmailTemplates";
import { SectionForm } from "./SettingsSection";

type Values = RhEmailsSchemaInput;

function EmailsForm({
  settings,
  editable,
  userEmail,
  onSaved,
  onImagesChanged,
  onTemplatesChanged,
}: {
  settings: IRhEmailSettings;
  editable: boolean;
  userEmail: string;
  onSaved: (settings: IRhEmailSettings) => void;
  onImagesChanged: (images: IRhSignatureImage[]) => void;
  onTemplatesChanged: (templates: IRhEmailSettings["templates"], signatureText?: string) => void;
}) {
  const methods = useZodForm(rhEmailsSchema, { defaultValues: toRhEmailsValues(settings) });
  const { control } = methods;
  // Los errores de las copias llegan por correo (cc.0): van en la lista
  const showError = useActionError(methods.setError, (field) => (field.startsWith("cc") ? "cc" : field));
  const [enabled, signatureText] = useWatch({ control, name: ["enabled", "signatureText"] });
  const { isDirty } = useFormState({ control });

  // La firma también se guarda desde el editor de una plantilla: el formulario toma lo guardado sin perder lo demás
  const onTemplateSaved = (templates: IRhEmailSettings["templates"], savedSignature?: string) => {
    if (savedSignature !== undefined) methods.resetField("signatureText", { defaultValue: savedSignature });
    onTemplatesChanged(templates, savedSignature);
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
    <div className="flex flex-col gap-6">
      <SectionForm methods={methods} editable={editable} onSubmit={onSubmit}>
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

        <RhEmailSignature images={settings.signatureImages ?? []} editable={editable} onChanged={onImagesChanged} />
      </SectionForm>
      {/* Fuera del formulario: cada plantilla se guarda sola, con la misma vista que Ajustes › Plantillas de correo */}
      <RhEmailTemplates
        settings={settings}
        signatureText={signatureText ?? ""}
        unsaved={isDirty}
        editable={editable}
        userEmail={userEmail}
        onSaved={onTemplateSaved}
        onImagesChanged={onImagesChanged}
      />
    </div>
  );
}

/** Configuración → Correos: servidor, copias y plantillas de los correos de RH. Las plantillas se guardan aparte. */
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
      // Solo las imágenes o las plantillas, sin tocar updatedAt: con otra key se perdería lo que no se ha guardado
      onImagesChanged={(signatureImages) => setSettings((current) => ({ ...current, signatureImages }))}
      onTemplatesChanged={(templates, signatureText) =>
        setSettings((current) => ({ ...current, templates, signatureText: signatureText ?? current.signatureText }))
      }
    />
  );
}
