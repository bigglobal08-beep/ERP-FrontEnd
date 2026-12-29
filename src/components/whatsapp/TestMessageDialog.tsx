"use client";

import { Send } from "lucide-react";
import { useState } from "react";
import IconLabel from "@/components/ui/IconLabel";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalSuccess, withLoading } from "@/components/ui/modal/modal";
import type { ActionResponse } from "@/lib/definitions";
import { actionErrorText, PHONE_ERROR, toE164 } from "@/lib/whatsapp/rules";

/** Pide un teléfono y manda una prueba: de una plantilla o de la cuenta. */
export default function TestMessageDialog({
  title,
  help,
  send,
  onClose,
  onSent,
}: {
  title: string;
  help: string;
  /** to en E.164. */
  send: (to: string) => Promise<ActionResponse<unknown>>;
  onClose: () => void;
  onSent?: () => void;
}) {
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const submit = async () => {
    if (sending) return;
    const to = toE164(phone);
    if (!to) return setError(PHONE_ERROR);
    setError("");
    setSending(true);
    try {
      const res = await withLoading(send(to), "Enviando la prueba...");
      // Salga o no, el intento queda en los últimos envíos
      onSent?.();
      if (!res.success) return setError(actionErrorText(res));
      onClose();
      await modalSuccess(res.message);
    } finally {
      setSending(false);
    }
  };
  return (
    <FormDialog title={title} persistent={sending} onClose={() => { if (!sending) onClose(); }}>
      <div className="mb-3 flex flex-col gap-3 text-sm">
        <label className="flex flex-col gap-1">
          <span className="font-medium"><IconLabel>Teléfono *</IconLabel></span>
          <input
            className={`input input-sm w-full ${error ? "input-error" : ""}`}
            inputMode="tel"
            maxLength={30}
            placeholder="33 1234 5678"
            disabled={sending}
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
          />
          <span className="text-base-content/60 text-xs">10 dígitos; de otro país, con su lada (ej. +1 415 555 0100).</span>
        </label>
        <p className="text-base-content/70">{help}</p>
      </div>
      <ConditionalRender cond={!!error}>
        <p role="alert" className="text-error mb-3 text-sm">{error}</p>
      </ConditionalRender>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-sm" disabled={sending} onClick={onClose}>
          Cerrar
        </button>
        <button type="button" className="btn btn-primary btn-sm" disabled={sending} onClick={submit}>
          <Send className="size-4" aria-hidden="true" />
          Enviar prueba
        </button>
      </div>
    </FormDialog>
  );
}
