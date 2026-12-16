"use client";

import { Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { fetchEmailRecipients, sendDocumentEmail } from "@/app/actions/invoices-actions";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalSuccess, withLoading } from "@/components/ui/modal/modal";
import type { EmailTarget, IDocumentEmail } from "@/lib/invoices/interface";

const split = (value: string) =>
  value
    .split(/[,;\s]+/)
    .map((item) => item.trim())
    .filter(Boolean);
const EMAIL = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;

const dateTime = (value: string) =>
  new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" }).format(
    new Date(value),
  );

/** Mandar por correo el PDF y el XML timbrados: propone los correos del cliente; se pueden cambiar o agregar. */
export function EmailDialog({ target, title, onClose }: { target: EmailTarget; title: string; onClose: () => void }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [to, setTo] = useState("");
  const [cc, setCc] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetchEmailRecipients(target).then((res) => {
      setLoading(false);
      if (!res.success || !res.data) return setError(res.message);
      setConfigured(res.data.configured);
      setTo(res.data.to.join(", "));
    });
  }, [target]);

  const submit = async () => {
    setError("");
    const toList = split(to);
    const ccList = split(cc);
    if (!toList.length) return setError("Escribe al menos un correo.");
    const bad = [...toList, ...ccList].find((item) => !EMAIL.test(item));
    if (bad) return setError(`Correo inválido: ${bad}`);
    const res = await withLoading(sendDocumentEmail(target, { to: toList, cc: ccList, message: message.trim() || null }), "Enviando...");
    if (!res.success) return setError(res.message);
    onClose();
    await modalSuccess(res.message);
    router.refresh();
  };

  return (
    <FormDialog title={title} onClose={onClose}>
      <div className="mb-3 flex flex-col gap-3 text-sm">
        {loading && <p className="text-base-content/60">Cargando correos del cliente...</p>}
        {!loading && !configured && (
          <div role="alert" className="alert alert-warning alert-soft">
            Falta configurar el correo (SMTP) en Facturación › Configuración.
          </div>
        )}
        <label className="flex flex-col gap-1">
          <span className="font-medium">Para *</span>
          <input
            className="input input-sm w-full"
            value={to}
            onChange={(event) => setTo(event.target.value)}
            placeholder="correo@cliente.com, otro@cliente.com"
          />
          <span className="text-base-content/60 text-xs">Se proponen los correos de facturación, el general y el del contacto principal del cliente.</span>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium">Con copia</span>
          <input className="input input-sm w-full" value={cc} onChange={(event) => setCc(event.target.value)} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium">Mensaje</span>
          <textarea className="textarea textarea-sm w-full" rows={3} maxLength={2000} value={message} onChange={(event) => setMessage(event.target.value)} />
        </label>
        <p className="text-base-content/60 text-xs">Se adjuntan el PDF y el XML timbrados.</p>
      </div>
      {error && <p className="text-error mb-3 text-sm">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-sm" onClick={onClose}>
          Cerrar
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={submit} disabled={loading || !configured}>
          <Mail className="size-4" />
          Enviar
        </button>
      </div>
    </FormDialog>
  );
}

/** Bitácora de envíos por correo del documento. */
export function EmailLog({ emails }: { emails: IDocumentEmail[] }) {
  if (!emails.length) return null;
  return (
    <div className="flex flex-col gap-1 text-sm">
      <h3 className="font-semibold">Envíos por correo</h3>
      <ul className="flex flex-col gap-1">
        {[...emails].reverse().map((item, index) => (
          <li key={`${item.at}-${index}`} className="flex flex-wrap items-center gap-2">
            <span className={`badge badge-soft badge-xs ${item.ok ? "badge-success" : "badge-error"}`}>{item.ok ? "Enviado" : "Falló"}</span>
            <span className="text-base-content/70">{dateTime(item.at)}</span>
            <span>{[...item.to, ...item.cc].join(", ")}</span>
            <span className="text-base-content/60">{item.auto ? "· automático al timbrar" : item.byName ? `· ${item.byName}` : ""}</span>
            {item.error && <span className="text-error">· {item.error}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
