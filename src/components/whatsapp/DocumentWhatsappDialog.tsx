"use client";

import { MessageCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchDocumentWhatsapp, sendDocumentWhatsapp } from "@/app/actions/whatsapp-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import type { IWhatsappDocumentInfo, WhatsappTarget } from "@/lib/whatsapp/interface";
import { targetSettingsHref } from "@/lib/whatsapp/routes";
import { actionErrorText, PHONE_ERROR, toE164 } from "@/lib/whatsapp/rules";
import WhatsappMessages from "./WhatsappMessages";

type Info = IWhatsappDocumentInfo & { canConfigure: boolean };
const OTHER = "other";

/** Mandar el PDF de un documento por WhatsApp: un destinatario por envío y sin mensaje libre (Meta no lo permite). */
function DocumentWhatsappDialog({ target, title, onClose }: { target: WhatsappTarget; title: string; onClose: () => void }) {
  const [info, setInfo] = useState<Info | null>(null);
  const [choice, setChoice] = useState(OTHER);
  const [other, setOther] = useState("");
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let active = true;
    fetchDocumentWhatsapp(target)
      .then((res) => {
        if (!active) return;
        if (!res.success || !res.data) return setLoadError(res.message);
        setInfo(res.data);
        setChoice(res.data.phones[0]?.phone ?? OTHER);
      })
      .catch(() => {
        if (active) setLoadError("No se pudieron cargar los datos del envío. Cierra el diálogo y vuelve a intentarlo.");
      });
    return () => {
      active = false;
    };
  }, [target]);

  const submit = async () => {
    if (!info?.ready || sending) return;
    setError("");
    const to = choice === OTHER ? toE164(other) : choice;
    if (!to) return setError(PHONE_ERROR);
    const name = info.phones.find((item) => item.phone === to)?.name;
    setSending(true);
    try {
      if (!(await modalConfirm(`¿Enviar el documento por WhatsApp a ${name ? `${name} · ` : ""}${to}?`))) return;
      const res = await withLoading(sendDocumentWhatsapp(target, to), "Enviando...");
      if (!res.success) {
        setError(actionErrorText(res));
        // El intento fallido también queda en los envíos
        const fresh = await fetchDocumentWhatsapp(target);
        if (fresh.success && fresh.data) setInfo(fresh.data);
        return;
      }
      onClose();
      await modalSuccess(res.message);
    } finally {
      setSending(false);
    }
  };

  const disabled = !info?.ready || sending;
  return (
    <FormDialog title={title} wide persistent={sending} onClose={() => { if (!sending) onClose(); }}>
      <div className="mb-3 flex flex-col gap-3 text-sm">
        <ConditionalRender cond={!info && !loadError}>
          <p className="text-base-content/60">Cargando datos del envío...</p>
        </ConditionalRender>
        <ConditionalRender cond={!!loadError}>
          <p role="alert" className="text-error">{loadError}</p>
        </ConditionalRender>
        {info && !info.ready && (
          <div role="alert" className="alert alert-warning alert-soft">
            <span>
              {info.reason ?? "Falta configurar WhatsApp."}{" "}
              {info.canConfigure && (
                <Link href={targetSettingsHref(target)} className="link">
                  Ir a la configuración
                </Link>
              )}
            </span>
          </div>
        )}
        {info?.ready && (
          <>
            <fieldset disabled={disabled} className="flex flex-col gap-2">
              <legend className="mb-1 font-medium">Para *</legend>
              {info.phones.map((item) => (
                <label key={item.phone} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="whatsapp-to"
                    className="radio radio-sm"
                    checked={choice === item.phone}
                    onChange={() => setChoice(item.phone)}
                  />
                  <span>
                    {item.name ? `${item.name} · ` : ""}
                    {item.phone}
                  </span>
                </label>
              ))}
              <label className="flex items-center gap-2">
                <input type="radio" name="whatsapp-to" className="radio radio-sm" checked={choice === OTHER} onChange={() => setChoice(OTHER)} />
                Otro teléfono
              </label>
              <ConditionalRender cond={choice === OTHER}>
                <input
                  className="input input-sm w-full max-w-xs"
                  aria-label="Teléfono"
                  inputMode="tel"
                  maxLength={30}
                  placeholder="33 1234 5678"
                  value={other}
                  onChange={(event) => setOther(event.target.value)}
                />
                <span className="text-base-content/60 text-xs">10 dígitos; de otro país, con su lada (ej. +1 415 555 0100).</span>
              </ConditionalRender>
            </fieldset>
            <p className="text-base-content/60 text-xs">
              Se manda la plantilla que eligió tu empresa. Solo va el PDF; el XML se manda por correo.
            </p>
          </>
        )}
      </div>
      <ConditionalRender cond={!!error}>
        <p role="alert" className="text-error mb-3 text-sm">{error}</p>
      </ConditionalRender>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-sm" onClick={onClose} disabled={sending}>
          Cerrar
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={submit} disabled={disabled}>
          <MessageCircle className="size-4" aria-hidden="true" />
          Enviar
        </button>
      </div>
      {info && info.history.length > 0 && (
        <section className="border-base-300 mt-4 border-t pt-3">
          <h4 className="mb-1 text-sm font-semibold">Envíos por WhatsApp</h4>
          <WhatsappMessages messages={info.history} />
        </section>
      )}
    </FormDialog>
  );
}

/** Botón de WhatsApp de un documento; va junto al de correo y con sus mismas condiciones. */
export default function DocumentWhatsappButton({
  target,
  title,
  className = "btn btn-ghost btn-sm",
  label = "WhatsApp",
  isDirty,
}: {
  target: WhatsappTarget;
  title: string;
  className?: string;
  label?: string;
  isDirty?: () => boolean;
}) {
  // El documento con el que se abrió: así el diálogo no vuelve a cargar si la pantalla se repinta
  const [opened, setOpened] = useState<WhatsappTarget | null>(null);
  const show = () => {
    if (isDirty?.()) return void modalError("Guarda los cambios antes de enviar el documento por WhatsApp.");
    setOpened(target);
  };
  return (
    <>
      <button type="button" className={className} onClick={show}>
        <MessageCircle className="size-4" aria-hidden="true" />
        {label}
      </button>
      {opened && <DocumentWhatsappDialog target={opened} title={title} onClose={() => setOpened(null)} />}
    </>
  );
}
