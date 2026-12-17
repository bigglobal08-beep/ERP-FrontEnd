"use client";

import { Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ActionResponse } from "@/lib/definitions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalSuccess, withLoading } from "@/components/ui/modal/modal";

export type EmailInput = { to: string[]; cc: string[]; message: string | null };
const split = (value: string) => value.split(/[,;\s]+/).map((item) => item.trim()).filter(Boolean);
const EMAIL = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;

export default function DocumentEmailDialog({ title, recipientHint, attachmentHint, fetchRecipients, sendEmail, onClose }: {
  title: string;
  recipientHint: string;
  attachmentHint: string;
  fetchRecipients: () => Promise<ActionResponse<{ configured: boolean; to: string[] }>>;
  sendEmail: (body: EmailInput) => Promise<ActionResponse<unknown>>;
  onClose: () => void;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [configured, setConfigured] = useState(false);
  const [to, setTo] = useState("");
  const [cc, setCc] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetchRecipients().then((res) => {
      if (!active) return;
      setLoading(false);
      if (!res.success || !res.data) return setError(res.message);
      setConfigured(res.data.configured);
      setTo(res.data.to.join(", "));
    }).catch(() => {
      if (!active) return;
      setLoading(false);
      setError("No se pudieron cargar los destinatarios. Cierra el diálogo y vuelve a intentarlo.");
    });
    return () => { active = false; };
  }, [fetchRecipients]);

  const submit = async () => {
    if (loading || sending || !configured) return;
    setError("");
    const toList = split(to), ccList = split(cc);
    if (!toList.length) return setError("Escribe al menos un correo.");
    const bad = [...toList, ...ccList].find((item) => !EMAIL.test(item));
    if (bad) return setError(`Correo inválido: ${bad}`);
    setSending(true);
    try {
      if (!(await modalConfirm(`¿Enviar el documento a ${toList.join(", ")}${ccList.length ? ` con copia a ${ccList.join(", ")}` : ""}?`))) return;
      const res = await withLoading(sendEmail({ to: toList, cc: ccList, message: message.trim() || null }), "Enviando...");
      if (!res.success) {
        setError(res.message);
        router.refresh();
        return;
      }
      onClose();
      await modalSuccess(res.message);
      router.refresh();
    } finally { setSending(false); }
  };

  return (
    <FormDialog title={title} persistent={sending} onClose={() => { if (!sending) onClose(); }}>
      <div className="mb-3 flex flex-col gap-3 text-sm">
        <ConditionalRender cond={loading}><p className="text-base-content/60">Cargando destinatarios...</p></ConditionalRender>
        <ConditionalRender cond={!loading && !configured && !error}>
          <div role="alert" className="alert alert-warning alert-soft">Falta configurar el correo (SMTP) en Ajustes › Correo.</div>
        </ConditionalRender>
        <label className="flex flex-col gap-1">
          <span className="font-medium">Para *</span>
          <input className="input input-sm w-full" disabled={loading || sending} value={to} onChange={(event) => setTo(event.target.value)} placeholder="contacto@empresa.com" />
          <span className="text-base-content/60 text-xs">{recipientHint}</span>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium">Con copia</span>
          <input className="input input-sm w-full" disabled={sending} value={cc} onChange={(event) => setCc(event.target.value)} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium">Mensaje</span>
          <textarea className="textarea textarea-sm w-full" disabled={sending} rows={3} maxLength={2000} value={message} onChange={(event) => setMessage(event.target.value)} />
        </label>
        <p className="text-base-content/60 text-xs">{attachmentHint}</p>
      </div>
      <ConditionalRender cond={!!error}><p role="alert" className="text-error mb-3 text-sm">{error}</p></ConditionalRender>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-sm" onClick={onClose} disabled={sending}>Cerrar</button>
        <button type="button" className="btn btn-primary btn-sm" onClick={submit} disabled={loading || sending || !configured}><Mail className="size-4" />Enviar</button>
      </div>
    </FormDialog>
  );
}
