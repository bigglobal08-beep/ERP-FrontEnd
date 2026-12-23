"use client";

import { Mail } from "lucide-react";
import { useCallback, useState } from "react";
import { fetchPurchaseEmailRecipients, sendPurchaseEmail } from "@/app/actions/purchases-actions";
import { fetchSaleEmailRecipients, sendSaleEmail } from "@/app/actions/sales-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import { modalError } from "@/components/ui/modal/modal";
import type { DocumentEmailInput } from "@/lib/emailTemplates/interface";
import DocumentEmailDialog from "./DocumentEmailDialog";

export default function OrderEmailButton({ kind, id, folio, isDirty }: { kind: "purchase" | "sale"; id: string; folio: string; isDirty: () => boolean }) {
  const [open, setOpen] = useState(false);
  const fetchRecipients = useCallback(() => kind === "purchase" ? fetchPurchaseEmailRecipients(id) : fetchSaleEmailRecipients(id), [kind, id]);
  const sendEmail = useCallback((body: DocumentEmailInput) => kind === "purchase" ? sendPurchaseEmail(id, body) : sendSaleEmail(id, body), [kind, id]);
  const show = () => {
    if (isDirty()) return void modalError("Guarda los cambios antes de enviar la orden por correo.");
    setOpen(true);
  };
  return (
    <>
      <button type="button" className="btn btn-outline btn-sm" onClick={show}><Mail className="size-4" />Enviar por correo</button>
      <ConditionalRender cond={open}>
        {open && <DocumentEmailDialog title={`Enviar ${folio} por correo`} onClose={() => setOpen(false)} fetchRecipients={fetchRecipients} sendEmail={sendEmail}
          recipientHint={`Se proponen el correo general y el del contacto principal del ${kind === "purchase" ? "proveedor" : "cliente"}. Puedes cambiarlos o agregar otros.`}
          attachmentHint="Se adjunta el PDF de la orden guardada. Este envío no cambia su estado." />}
      </ConditionalRender>
    </>
  );
}
