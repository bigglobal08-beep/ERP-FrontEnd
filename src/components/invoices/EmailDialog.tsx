"use client";

import { useCallback } from "react";
import { fetchEmailRecipients, sendDocumentEmail } from "@/app/actions/invoices-actions";
import DocumentEmailDialog from "@/components/ui/email/DocumentEmailDialog";
import type { DocumentEmailInput } from "@/lib/emailTemplates/interface";
import type { EmailTarget, IDocumentEmail } from "@/lib/invoices/interface";

const dateTime = (value: string) => new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" }).format(new Date(value));

export function EmailDialog({ target: { kind, id }, title, onClose }: { target: EmailTarget; title: string; onClose: () => void }) {
  const fetchRecipients = useCallback(() => fetchEmailRecipients({ kind, id }), [kind, id]);
  const sendEmail = useCallback((body: DocumentEmailInput) => sendDocumentEmail({ kind, id }, body), [kind, id]);
  return <DocumentEmailDialog title={title} onClose={onClose} fetchRecipients={fetchRecipients} sendEmail={sendEmail}
    recipientHint="Se proponen los correos de facturación, el general y el del contacto principal del cliente."
    attachmentHint="Al final del correo se agrega el resumen del comprobante. Se adjuntan el PDF y el XML timbrados." />;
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
