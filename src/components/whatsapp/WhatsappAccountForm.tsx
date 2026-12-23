"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { checkWhatsappConnection, saveWhatsappSettings, sendWhatsappTest } from "@/app/actions/whatsapp-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import type { IWhatsappSettings, WhatsappScope } from "@/lib/whatsapp/interface";
import { tokenExpiry, whatsappDateTime } from "@/lib/whatsapp/rules";
import TestMessageDialog from "./TestMessageDialog";

type FieldName = "phoneNumberId" | "wabaId" | "token";
const FIELDS: FieldName[] = ["phoneNumberId", "wabaId", "token"];
const META_ID = /^\d{5,30}$/;
const ID_ERROR = "Son solo números: cópialo de WhatsApp › Configuración de la API en Meta.";

interface AccountProps {
  scope: WhatsappScope;
  settings: IWhatsappSettings | null;
  canSave: boolean;
  /** Puede mandar el mensaje de prueba: el dueño o, en GI, quien puede editar. */
  canTest: boolean;
  /** Pestañas de WhatsApp de los módulos contratados. */
  moduleLinks?: { label: string; href: string }[];
}

/** Cuenta de Meta de GI o de la empresa. El token guardado nunca llega aquí: solo se sabe si existe. */
export default function WhatsappAccountForm({ onTestSent, ...props }: AccountProps & { onTestSent?: () => void }) {
  const { scope, settings, canTest } = props;
  // Vive fuera del formulario: al guardar cambia su key, se vuelve a montar y el diálogo se perdería
  const [testing, setTesting] = useState(false);
  return (
    <>
      <AccountFields key={settings?.updatedAt ?? "nueva"} {...props} onTest={() => setTesting(true)} />
      {testing && canTest && (
        <TestMessageDialog
          title="Mandar mensaje de prueba"
          help="Se manda una plantilla aprobada de tu cuenta con datos de ejemplo. Meta puede cobrar el mensaje."
          send={(to) => sendWhatsappTest(scope, to)}
          onClose={() => setTesting(false)}
          onSent={onTestSent}
        />
      )}
    </>
  );
}

function AccountFields({ scope, settings, canSave, canTest, moduleLinks = [], onTest }: AccountProps & { onTest: () => void }) {
  const router = useRouter();
  const initial = {
    enabled: settings?.enabled ?? true,
    phoneNumberId: settings?.phoneNumberId ?? "",
    wabaId: settings?.wabaId ?? "",
    token: "",
  };
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const locked = saving || !canSave;
  const dirty = (Object.keys(initial) as (keyof typeof initial)[]).some((key) => values[key] !== initial[key]);
  const set = (patch: Partial<typeof values>) => setValues((current) => ({ ...current, ...patch }));

  const save = async () => {
    if (locked) return;
    const token = values.token.trim();
    const invalid: typeof errors = {
      ...(!META_ID.test(values.phoneNumberId) && { phoneNumberId: ID_ERROR }),
      ...(!META_ID.test(values.wabaId) && { wabaId: ID_ERROR }),
      ...(!token && !settings?.hasToken && { token: "Escribe el token de Meta." }),
    };
    setError("");
    setErrors(invalid);
    if (Object.keys(invalid).length) return;

    const question =
      settings && settings.wabaId !== values.wabaId
        ? "Los avisos quedarán sin plantilla porque las plantillas son de la cuenta anterior. ¿Continuar?"
        : "¿Guardar la cuenta de WhatsApp?";
    if (!(await modalConfirm(question))) return;
    setSaving(true);
    try {
      const res = await withLoading(saveWhatsappSettings(scope, { ...values, token }), "Revisando la cuenta con Meta...");
      if (!res.success) {
        const byField = Object.fromEntries(
          (res.fieldErrors ?? []).filter((item) => FIELDS.includes(item.field as FieldName)).map((item) => [item.field, item.message]),
        );
        setErrors(byField);
        // El mensaje general solo si no quedó en un campo
        if (!Object.keys(byField).length) setError(res.message);
        return;
      }
      set({ token: "" });
      await modalSuccess(res.message);
      router.refresh();
      // Primera vez (settings es el de antes de guardar): se ofrece probar la cuenta de una vez
      if (!settings) onTest();
    } finally {
      setSaving(false);
    }
  };

  const check = async () => {
    const res = await withLoading(checkWhatsappConnection(scope), "Probando la conexión con Meta...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };

  const expiry = settings && tokenExpiry(settings);
  const fieldError = (name: FieldName) => errors[name] && <span id={`${name}-error`} className="text-error text-xs">{errors[name]}</span>;
  const inputProps = (name: FieldName) => ({
    className: `input input-sm w-full ${errors[name] ? "input-error" : ""}`,
    disabled: locked,
    autoComplete: name === "token" ? "new-password" : "off",
    value: values[name],
    "aria-invalid": !!errors[name],
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
  });

  return (
    <div className="flex flex-col gap-4">
      {settings && expiry && (
        <section className="border-base-300 rounded-box flex flex-col gap-1 border p-4 text-sm">
          <h2 className="font-semibold">Cuenta guardada</h2>
          <p>
            <span className="font-medium">{settings.phone.name || "Sin nombre"}</span> · {settings.phone.display}
          </p>
          <p className="text-base-content/70">Última revisión con Meta: {whatsappDateTime(settings.verifiedAt)}</p>
          <p className={expiry.className || "text-base-content/70"}>{expiry.text}</p>
          <ConditionalRender cond={moduleLinks.length > 0}>
            <p className="mt-2">
              Plantillas y avisos:{" "}
              {moduleLinks.map((link, index) => (
                <span key={link.href}>
                  {index > 0 && " · "}
                  <Link href={link.href} className="link link-primary">
                    {link.label}
                  </Link>
                </span>
              ))}
            </p>
          </ConditionalRender>
        </section>
      )}
      <section className="flex flex-col gap-3">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="toggle toggle-sm"
            disabled={locked}
            checked={values.enabled}
            onChange={(event) => set({ enabled: event.target.checked })}
          />
          Mandar WhatsApp
        </label>
        <p className="text-base-content/60 text-xs">Apagado: no sale ningún aviso ni documento. Las pruebas sí.</p>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Phone Number ID *</span>
            <input
              {...inputProps("phoneNumberId")}
              inputMode="numeric"
              onChange={(event) => set({ phoneNumberId: event.target.value.replace(/\D/g, "").slice(0, 30) })}
            />
            {fieldError("phoneNumberId")}
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">WhatsApp Business Account ID *</span>
            <input
              {...inputProps("wabaId")}
              inputMode="numeric"
              onChange={(event) => set({ wabaId: event.target.value.replace(/\D/g, "").slice(0, 30) })}
            />
            {fieldError("wabaId")}
          </label>
          <label className="flex flex-col gap-1 text-sm md:col-span-2">
            <span className="font-medium">Token de acceso{settings?.hasToken ? "" : " *"}</span>
            <input
              {...inputProps("token")}
              type="password"
              maxLength={1000}
              placeholder={settings?.hasToken ? "Guardado. Escribe uno nuevo para cambiarlo" : undefined}
              onChange={(event) => set({ token: event.target.value })}
            />
            {fieldError("token")}
          </label>
        </div>
        <p className="text-base-content/70 text-sm">
          Los tres datos están en Meta for Developers › tu app › WhatsApp › Configuración de la API. Usa un token permanente de un usuario del
          sistema, con los permisos whatsapp_business_management y whatsapp_business_messaging: el temporal que muestra esa pantalla vence en 24
          horas.
        </p>
      </section>
      <ConditionalRender cond={!!error}>
        <p className="text-error text-sm" role="alert">
          {error}
        </p>
      </ConditionalRender>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <ConditionalRender cond={!!settings && dirty}>
          <span className="text-base-content/60 text-xs">Guarda los cambios para probar la cuenta</span>
        </ConditionalRender>
        <ConditionalRender cond={!!settings}>
          <button type="button" className="btn btn-sm" disabled={saving || dirty} onClick={check}>
            Probar conexión
          </button>
        </ConditionalRender>
        <ConditionalRender cond={!!settings && canTest}>
          <button type="button" className="btn btn-sm" disabled={saving || dirty} onClick={onTest}>
            Mandar mensaje de prueba
          </button>
        </ConditionalRender>
        <ConditionalRender cond={canSave}>
          <button type="button" className="btn btn-primary btn-sm" disabled={saving} onClick={save}>
            Guardar
          </button>
        </ConditionalRender>
      </div>
    </div>
  );
}
