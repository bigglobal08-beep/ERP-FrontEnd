"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { saveInvoicingSettings, sendTestEmail } from "@/app/actions/invoices-actions";
import { modalError, modalPrompt, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import { GLOBAL_PERIODICITY_LABELS, type GlobalPeriodicity, type IInvoicingSettings } from "@/lib/invoices/interface";

type Kind = "invoice" | "creditNote" | "payment";
const COLUMNS: { key: Kind; label: string }[] = [
  { key: "invoice", label: "Facturas" },
  { key: "creditNote", label: "Notas de crédito" },
  { key: "payment", label: "Pagos (complemento)" },
];

/**
 * Configuración de Facturación: series por sucursal para facturas, notas de crédito y pagos de cliente. Vacía = la de
 * fábrica (código de la sucursal, +NC, +CP). Cambiar una serie empieza su folio en 1; las anteriores conservan los suyos.
 */
export default function InvoicingSettingsForm({ settings, canEdit }: { settings: IInvoicingSettings; canEdit: boolean }) {
  const router = useRouter();
  const [rows, setRows] = useState(() =>
    settings.branchSeries.map((row) => ({ ...row, invoice: row.invoice ?? "", creditNote: row.creditNote ?? "", payment: row.payment ?? "" })),
  );
  const [globalEnabled, setGlobalEnabled] = useState(settings.globalInvoice.enabled);
  const [periodicity, setPeriodicity] = useState<GlobalPeriodicity>(settings.globalInvoice.periodicity);
  const [email, setEmail] = useState(() => ({
    ...settings.email,
    user: settings.email.user ?? "",
    replyTo: settings.email.replyTo ?? "",
    bcc: settings.email.bcc ?? "",
    password: "",
    port: String(settings.email.port),
  }));
  const setMail = (patch: Partial<typeof email>) => setEmail((current) => ({ ...current, ...patch }));
  const [error, setError] = useState("");
  const set = (branchId: string, key: Kind, value: string) =>
    setRows((current) =>
      current.map((row) =>
        row.branchId === branchId
          ? {
              ...row,
              [key]: value
                .toUpperCase()
                .replace(/[^A-Z0-9]/g, "")
                .slice(0, 25),
            }
          : row,
      ),
    );

  const save = async () => {
    setError("");
    const res = await withLoading(
      saveInvoicingSettings({
        branchSeries: rows.map((row) => ({
          branchId: row.branchId,
          invoice: row.invoice || null,
          creditNote: row.creditNote || null,
          payment: row.payment || null,
        })),
        globalInvoice: { enabled: globalEnabled, periodicity },
        email: {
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
        },
      }),
      "Guardando...",
    );
    if (!res.success) return setError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };

  const testEmail = async () => {
    const to = await modalPrompt("¿A qué correo mando la prueba?", { label: "Correo", maxLength: 200 });
    if (!to) return;
    const res = await withLoading(sendTestEmail(to.trim()), "Enviando prueba...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
  };

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Series por sucursal</h2>
        <p className="text-base-content/70 text-sm">
          Letras mayúsculas y números, sin repetirse. Vacía usa la de fábrica. Si cambias una serie, sus folios empiezan en 1; los documentos anteriores
          conservan los suyos. La cuenta de SW, el emisor y el CSD están en Mi empresa › Facturación.
        </p>
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Sucursal</th>
                {COLUMNS.map((column) => (
                  <th key={column.key}>{column.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.branchId}>
                  <td>
                    <span className="font-medium">{row.branchName}</span> <span className="text-base-content/60 font-mono text-xs">{row.branchCode}</span>
                  </td>
                  {COLUMNS.map((column) => (
                    <td key={column.key}>
                      <input
                        className="input input-sm w-40 font-mono"
                        disabled={!canEdit}
                        placeholder={row.defaults[column.key]}
                        value={row[column.key]}
                        onChange={(event) => set(row.branchId, column.key, event.target.value)}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Factura global a público en general</h2>
        <p className="text-base-content/70 text-sm">
          Para ventas de mostrador sin factura: los pedidos marcados &quot;No requiere factura&quot; (o del cliente Público en general) se agrupan por sucursal
          y periodo en un CFDI a XAXX010101000. Al activarla se crea (o se liga) el cliente Público en general. Si un cliente pide después su factura, se
          sustituye la global sin esa venta y se le factura a su nombre.
        </p>
        <div className="flex flex-wrap items-end gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="toggle toggle-sm"
              disabled={!canEdit}
              checked={globalEnabled}
              onChange={(event) => setGlobalEnabled(event.target.checked)}
            />
            Usar factura global
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Periodicidad por omisión</span>
            <select
              className="select select-sm w-48"
              disabled={!canEdit || !globalEnabled}
              value={periodicity}
              onChange={(event) => setPeriodicity(event.target.value as GlobalPeriodicity)}
            >
              {Object.entries(GLOBAL_PERIODICITY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {value} · {label}
                </option>
              ))}
            </select>
          </label>
          {settings.publicClient && (
            <span className="text-base-content/60 text-sm">
              Cliente: <span className="font-mono">{settings.publicClient.code}</span> · {settings.publicClient.name}
            </span>
          )}
        </div>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Correo</h2>
        <p className="text-base-content/70 text-sm">
          Cuenta de correo (SMTP) de la empresa para mandar facturas, notas de crédito y complementos de pago (PDF y XML) a los correos del cliente. Pídela a
          quien administra tu correo (Google Workspace, Microsoft 365 o tu hosting). La contraseña se guarda cifrada y no se vuelve a mostrar.
        </p>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="toggle toggle-sm"
            disabled={!canEdit}
            checked={email.enabled}
            onChange={(event) => setMail({ enabled: event.target.checked })}
          />
          Mandar documentos por correo
        </label>
        {email.enabled && (
          <div className="grid gap-3 md:grid-cols-4">
            <label className="flex flex-col gap-1 text-sm md:col-span-2">
              <span className="font-medium">Servidor SMTP *</span>
              <input
                className="input input-sm w-full"
                disabled={!canEdit}
                placeholder="smtp.gmail.com"
                value={email.host}
                onChange={(event) => setMail({ host: event.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Puerto</span>
              <input
                type="number"
                className="input input-sm w-full"
                disabled={!canEdit}
                value={email.port}
                onChange={(event) => setMail({ port: event.target.value, secure: event.target.value === "465" })}
              />
            </label>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input
                type="checkbox"
                className="checkbox checkbox-sm"
                disabled={!canEdit}
                checked={email.secure}
                onChange={(event) => setMail({ secure: event.target.checked })}
              />
              TLS directo (puerto 465)
            </label>
            <label className="flex flex-col gap-1 text-sm md:col-span-2">
              <span className="font-medium">Usuario</span>
              <input
                className="input input-sm w-full"
                disabled={!canEdit}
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
                disabled={!canEdit}
                autoComplete="new-password"
                value={email.password}
                onChange={(event) => setMail({ password: event.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm md:col-span-2">
              <span className="font-medium">Nombre del remitente *</span>
              <input
                className="input input-sm w-full"
                disabled={!canEdit}
                placeholder="Facturación Mi Empresa"
                value={email.fromName}
                onChange={(event) => setMail({ fromName: event.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm md:col-span-2">
              <span className="font-medium">Correo remitente *</span>
              <input
                className="input input-sm w-full"
                disabled={!canEdit}
                placeholder="facturas@miempresa.com"
                value={email.fromEmail}
                onChange={(event) => setMail({ fromEmail: event.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm md:col-span-2">
              <span className="font-medium">Responder a</span>
              <input
                className="input input-sm w-full"
                disabled={!canEdit}
                placeholder="cobranza@miempresa.com"
                value={email.replyTo}
                onChange={(event) => setMail({ replyTo: event.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm md:col-span-2">
              <span className="font-medium">Copia oculta de todo</span>
              <input
                className="input input-sm w-full"
                disabled={!canEdit}
                placeholder="buzon-facturas@miempresa.com"
                value={email.bcc}
                onChange={(event) => setMail({ bcc: event.target.value })}
              />
            </label>
            <label className="flex items-center gap-2 text-sm md:col-span-4">
              <input
                type="checkbox"
                className="checkbox checkbox-sm"
                disabled={!canEdit}
                checked={email.autoSend}
                onChange={(event) => setMail({ autoSend: event.target.checked })}
              />
              Mandar automáticamente al timbrar (facturas, notas de crédito y complementos; no la factura global)
            </label>
            {canEdit && settings.email.enabled && (
              <div className="md:col-span-4">
                <button type="button" className="btn btn-ghost btn-sm" onClick={testEmail}>
                  Probar correo (con lo guardado)
                </button>
              </div>
            )}
          </div>
        )}
      </section>
      {error && <p className="text-error text-sm">{error}</p>}
      {canEdit && (
        <div className="flex justify-end">
          <button type="button" className="btn btn-primary btn-sm" onClick={save}>
            Guardar configuración
          </button>
        </div>
      )}
    </div>
  );
}
