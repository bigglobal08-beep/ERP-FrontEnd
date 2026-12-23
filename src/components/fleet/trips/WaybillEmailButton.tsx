"use client";

import { Mail } from "lucide-react";
import { useCallback, useState } from "react";
import { fetchWaybillEmailInfo, sendWaybillEmail } from "@/app/actions/fleet-actions";
import DocumentEmailDialog from "@/components/ui/email/DocumentEmailDialog";
import { modalConfirm } from "@/components/ui/modal/modal";
import type { DocumentEmailInput } from "@/lib/emailTemplates/interface";
import type { IWaybill, IWaybillEmailInfo } from "@/lib/fleet/trips";

/** Manda la Carta Porte por correo: sugiere al chofer y, si es de un solo cliente, al cliente. */
export default function WaybillEmailButton({ waybill }: { waybill: IWaybill }) {
  const [open, setOpen] = useState(false);
  const [info, setInfo] = useState<IWaybillEmailInfo | null>(null);

  const fetchRecipients = useCallback(async () => {
    const res = await fetchWaybillEmailInfo(waybill.id);
    if (!res.success || !res.data) return { ...res, data: undefined };
    setInfo(res.data);
    // Agrupada y sin permiso de mandarla a clientes: solo se sugiere al chofer
    const clients = res.data.grouped && res.data.groupedCopyToClient === "deny" ? [] : res.data.clients;
    return { ...res, data: { configured: res.data.configured, templates: res.data.templates, to: [...(res.data.driver ? [res.data.driver.email] : []), ...clients] } };
  }, [waybill.id]);

  const send = async (body: DocumentEmailInput) => {
    const driver = info?.driver?.email.toLowerCase();
    const toClient = [...body.to, ...body.cc].some((email) => email.toLowerCase() !== driver);
    let acknowledgeGrouped = false;
    if (toClient && info?.grouped && info.groupedCopyToClient === "warn") {
      const ok = await modalConfirm("Esta Carta Porte incluye entregas a varios destinatarios: quien la reciba verá sus nombres, RFC y domicilios. ¿Mandarla así?", {
        title: "Carta Porte con varios destinatarios",
      });
      if (!ok) return { success: false, status: 400, message: "No se mandó el correo" };
      acknowledgeGrouped = true;
    }
    return sendWaybillEmail(waybill.id, { ...body, acknowledgeGrouped });
  };

  return (
    <>
      <button type="button" className="btn btn-ghost btn-xs" onClick={() => setOpen(true)}>
        <Mail className="size-3" aria-hidden="true" /> Correo
      </button>
      {open && (
        <DocumentEmailDialog
          title={`Mandar la Carta Porte ${waybill.folio}`}
          recipientHint="Se sugiere al chofer (si tiene correo en Flota) y al cliente cuando la Carta Porte es solo de su entrega."
          attachmentHint="Se adjunta el PDF; el XML va a clientes si la configuración de Flota lo pide."
          fetchRecipients={fetchRecipients}
          sendEmail={send}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
