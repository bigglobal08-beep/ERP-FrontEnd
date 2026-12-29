"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { saveTenantEmailSettings, sendTenantTestEmail } from "@/app/actions/tenantSettings-actions";
import IconLabel from "@/components/ui/IconLabel";
import ConditionalRender from "@/components/ui/ConditionalRender";
import { modalConfirm, modalError, modalPrompt, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import type { IInvoicingEmailSettings } from "@/lib/invoices/interface";

export default function TenantEmailSettingsForm({ settings }: { settings: IInvoicingEmailSettings }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState(() => ({
    ...settings,
    user: settings.user ?? "",
    replyTo: settings.replyTo ?? "",
    bcc: settings.bcc ?? "",
    password: "",
    port: String(settings.port),
  }));
  const setMail = (patch: Partial<typeof email>) => setEmail((current) => ({ ...current, ...patch }));

  const save = async () => {
    if (saving || !(await modalConfirm("¿Guardar la configuración de correo?"))) return;
    setError("");
    setSaving(true);
    try {
      const res = await withLoading(
        saveTenantEmailSettings({
          enabled: email.enabled,
          host: email.host.trim(),
          port: Number(email.port) || 587,
          secure: email.secure,
          user: email.user.trim() || null,
          password: email.password || null,
          fromName: email.fromName.trim(),
          fromEmail: email.fromEmail.trim(),
          replyTo: email.replyTo.trim() || null,
          bcc: email.bcc.trim() || null,
          autoSend: email.autoSend,
        }),
        "Guardando correo...",
      );
      if (!res.success) return setError(res.message);
      setEmail((current) => ({ ...current, password: "", hasPassword: res.data?.hasPassword ?? current.hasPassword }));
      await modalSuccess(res.message);
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  const testEmail = async () => {
    const to = await modalPrompt("¿A qué correo mando la prueba?", { label: "Correo", maxLength: 200 });
    if (!to) return;
    const res = await withLoading(sendTenantTestEmail(to.trim()), "Enviando prueba...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
  };

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Correo</h2>
        <p className="text-base-content/70 text-sm">
          Cuenta de correo (SMTP) de la empresa para enviar documentos. Pídela a
          quien administra tu correo (Google Workspace, Microsoft 365 o tu hosting). La contraseña se guarda cifrada y no se vuelve a mostrar.
        </p>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="toggle toggle-sm"
            disabled={saving}
            checked={email.enabled}
            onChange={(event) => setMail({ enabled: event.target.checked })}
          />
          Mandar documentos por correo
        </label>
        <ConditionalRender cond={email.enabled}>
          <div className="grid gap-3 md:grid-cols-4">
            <label className="flex flex-col gap-1 text-sm md:col-span-2">
              <span className="font-medium"><IconLabel>Servidor SMTP *</IconLabel></span>
              <input
                className="input input-sm w-full"
                disabled={saving}
                placeholder="smtp.gmail.com"
                value={email.host}
                onChange={(event) => setMail({ host: event.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium"><IconLabel>Puerto</IconLabel></span>
              <input
                type="number"
                className="input input-sm w-full"
                disabled={saving}
                value={email.port}
                onChange={(event) => setMail({ port: event.target.value, secure: event.target.value === "465" })}
              />
            </label>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input
                type="checkbox"
                className="checkbox checkbox-sm"
                disabled={saving}
                checked={email.secure}
                onChange={(event) => setMail({ secure: event.target.checked })}
              />
              TLS directo (puerto 465)
            </label>
            <label className="flex flex-col gap-1 text-sm md:col-span-2">
              <span className="font-medium"><IconLabel>Usuario</IconLabel></span>
              <input
                className="input input-sm w-full"
                disabled={saving}
                autoComplete="off"
                value={email.user}
                onChange={(event) => setMail({ user: event.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm md:col-span-2">
              <span className="font-medium">Contraseña{email.hasPassword ? " (guardada; escribe para cambiarla)" : ""}</span>
              <input
                type="password"
                className="input input-sm w-full"
                disabled={saving}
                autoComplete="new-password"
                value={email.password}
                onChange={(event) => setMail({ password: event.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm md:col-span-2">
              <span className="font-medium"><IconLabel>Nombre del remitente *</IconLabel></span>
              <input
                className="input input-sm w-full"
                disabled={saving}
                placeholder="Facturación Mi Empresa"
                value={email.fromName}
                onChange={(event) => setMail({ fromName: event.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm md:col-span-2">
              <span className="font-medium"><IconLabel>Correo remitente *</IconLabel></span>
              <input
                className="input input-sm w-full"
                disabled={saving}
                placeholder="facturas@miempresa.com"
                value={email.fromEmail}
                onChange={(event) => setMail({ fromEmail: event.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm md:col-span-2">
              <span className="font-medium"><IconLabel>Responder a</IconLabel></span>
              <input
                className="input input-sm w-full"
                disabled={saving}
                placeholder="cobranza@miempresa.com"
                value={email.replyTo}
                onChange={(event) => setMail({ replyTo: event.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm md:col-span-2">
              <span className="font-medium"><IconLabel>Copia oculta de todo</IconLabel></span>
              <input
                className="input input-sm w-full"
                disabled={saving}
                placeholder="buzon-facturas@miempresa.com"
                value={email.bcc}
                onChange={(event) => setMail({ bcc: event.target.value })}
              />
            </label>
            <label className="flex items-center gap-2 text-sm md:col-span-4">
              <input
                type="checkbox"
                className="checkbox checkbox-sm"
                disabled={saving}
                checked={email.autoSend}
                onChange={(event) => setMail({ autoSend: event.target.checked })}
              />
              Mandar automáticamente al timbrar (facturas, notas de crédito y complementos; no la factura global)
            </label>
            <ConditionalRender cond={settings.enabled}>
              <div className="md:col-span-4">
                <button type="button" className="btn btn-ghost btn-sm" onClick={testEmail}>
                  Probar correo (con lo guardado)
                </button>
              </div>
            </ConditionalRender>
          </div>
        </ConditionalRender>
      </section>
      <ConditionalRender cond={!!error}><p className="text-error text-sm" role="alert">{error}</p></ConditionalRender>
      <div className="flex justify-end">
        <button type="button" className="btn btn-primary btn-sm" disabled={saving} onClick={save}>Guardar configuración</button>
      </div>
    </div>
  );
}
