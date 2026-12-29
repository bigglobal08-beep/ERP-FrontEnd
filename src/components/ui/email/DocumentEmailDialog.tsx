"use client";

import { Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import IconLabel from "@/components/ui/IconLabel";
import type { ActionResponse } from "@/lib/definitions";
import type { DocumentEmailInput, IDocumentEmailInfo, IFilledEmailTemplate } from "@/lib/emailTemplates/interface";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalSuccess, withLoading } from "@/components/ui/modal/modal";

const split = (value: string) => value.split(/[,;\s]+/).map((item) => item.trim()).filter(Boolean);
const EMAIL = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;

export default function DocumentEmailDialog({ title, recipientHint, attachmentHint, fetchRecipients, sendEmail, onClose }: {
  title: string;
  recipientHint: string;
  attachmentHint: string;
  fetchRecipients: () => Promise<ActionResponse<IDocumentEmailInfo>>;
  sendEmail: (body: DocumentEmailInput) => Promise<ActionResponse<unknown>>;
  onClose: () => void;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [configured, setConfigured] = useState(false);
  const [to, setTo] = useState("");
  const [cc, setCc] = useState("");
  const [templates, setTemplates] = useState<IFilledEmailTemplate[]>([]);
  const [selected, setSelected] = useState(0);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetchRecipients().then((res) => {
      if (!active) return;
      setLoading(false);
      if (!res.success || !res.data) return setError(res.message);
      setConfigured(res.data.configured);
      setTo(res.data.to.join(", "));
      // La predeterminada viene primero, ya llena con los datos del documento
      setTemplates(res.data.templates);
      setSubject(res.data.templates[0]?.subject ?? "");
      setBody(res.data.templates[0]?.body ?? "");
    }).catch(() => {
      if (!active) return;
      setLoading(false);
      setError("No se pudieron cargar los destinatarios. Cierra el diálogo y vuelve a intentarlo.");
    });
    return () => { active = false; };
  }, [fetchRecipients]);

  const chooseTemplate = async (index: number) => {
    const current = templates[selected];
    const edited = subject !== current.subject || body !== current.body;
    if (edited && !(await modalConfirm("Cambiaste el asunto o el mensaje. ¿Reemplazarlos con los de la plantilla?"))) return;
    setSelected(index);
    setSubject(templates[index].subject);
    setBody(templates[index].body);
  };

  const submit = async () => {
    if (loading || sending || !configured) return;
    setError("");
    const toList = split(to), ccList = split(cc);
    if (!toList.length) return setError("Escribe al menos un correo.");
    const bad = [...toList, ...ccList].find((item) => !EMAIL.test(item));
    if (bad) return setError(`Correo inválido: ${bad}`);
    if (!subject.trim() || !body.trim()) return setError("Escribe el asunto y el mensaje.");
    setSending(true);
    try {
      if (!(await modalConfirm(`¿Enviar el documento a ${toList.join(", ")}${ccList.length ? ` con copia a ${ccList.join(", ")}` : ""}?`))) return;
      const res = await withLoading(sendEmail({ to: toList, cc: ccList, subject: subject.trim(), body: body.trim() }), "Enviando...");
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
          <span className="font-medium"><IconLabel>Para *</IconLabel></span>
          <input className="input input-sm w-full" disabled={loading || sending} value={to} onChange={(event) => setTo(event.target.value)} placeholder="contacto@empresa.com" />
          <span className="text-base-content/60 text-xs">{recipientHint}</span>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium"><IconLabel>Con copia</IconLabel></span>
          <input className="input input-sm w-full" disabled={sending} value={cc} onChange={(event) => setCc(event.target.value)} />
        </label>
        <ConditionalRender cond={templates.length > 1}>
          <label className="flex flex-col gap-1">
            <span className="font-medium"><IconLabel>Plantilla</IconLabel></span>
            <select className="select select-sm w-full" disabled={sending} value={selected} onChange={(event) => chooseTemplate(Number(event.target.value))}>
              {templates.map((item, index) => (
                <option key={item.id ?? "system"} value={index}>
                  {item.name}
                  {item.isDefault ? " (predeterminada)" : ""}
                </option>
              ))}
            </select>
          </label>
        </ConditionalRender>
        <label className="flex flex-col gap-1">
          <span className="font-medium"><IconLabel>Asunto *</IconLabel></span>
          <input className="input input-sm w-full" disabled={loading || sending} maxLength={200} value={subject} onChange={(event) => setSubject(event.target.value)} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium"><IconLabel>Mensaje *</IconLabel></span>
          <textarea className="textarea textarea-sm w-full" disabled={loading || sending} rows={8} maxLength={5000} value={body} onChange={(event) => setBody(event.target.value)} />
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
