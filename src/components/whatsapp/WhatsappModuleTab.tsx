"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { fetchWhatsappEvents, fetchWhatsappMessages, fetchWhatsappTemplates } from "@/app/actions/whatsapp-actions";
import StateMessage from "@/components/ui/StateMessage";
import type {
  IWhatsappEvent,
  IWhatsappEvents,
  IWhatsappMessage,
  IWhatsappTemplate,
  WhatsappModule,
  WhatsappScope,
} from "@/lib/whatsapp/interface";
import { WHATSAPP_SETTINGS_PATH } from "@/lib/whatsapp/routes";
import EventsSection from "./EventsSection";
import TemplatesSection from "./TemplatesSection";
import WhatsappMessages from "./WhatsappMessages";

const LOAD_ERROR = "No se pudo cargar WhatsApp. Vuelve a intentarlo.";

/** Últimos 50 envíos: se piden al desplegar la lista. */
function MessagesSection({ scope, module, version }: { scope: WhatsappScope; module: WhatsappModule; version: number }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<IWhatsappMessage[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    let active = true;
    fetchWhatsappMessages(scope, module)
      .then((res) => {
        if (!active) return;
        setError(res.success ? "" : res.message);
        if (res.success) setMessages(res.data ?? []);
      })
      .catch(() => {
        if (active) setError(LOAD_ERROR);
      });
    return () => {
      active = false;
    };
    // version: una prueba nueva vuelve a pedirlos
  }, [open, scope, module, version]);

  return (
    <details className="border-base-300 rounded-box border p-3" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer font-semibold">Últimos envíos</summary>
      <div className="mt-3">
        {error ? (
          <StateMessage variant="error" message={error} />
        ) : !messages ? (
          <p className="text-base-content/60 text-sm">Cargando envíos...</p>
        ) : !messages.length ? (
          <StateMessage message="Todavía no hay envíos." />
        ) : (
          <WhatsappMessages messages={messages} />
        )}
      </div>
    </details>
  );
}

/**
 * WhatsApp de un módulo: qué plantilla sale en cada aviso, las plantillas y los últimos envíos. En las empresas solo se
 * monta para el dueño. Los datos se piden al abrir la pestaña.
 */
export default function WhatsappModuleTab({
  scope,
  module,
  canEdit = true,
  sentVersion = 0,
}: {
  scope: WhatsappScope;
  module: WhatsappModule;
  canEdit?: boolean;
  /** Cambia cuando se manda una prueba desde fuera de la pestaña: vuelve a pedir los últimos envíos. */
  sentVersion?: number;
}) {
  const [events, setEvents] = useState<IWhatsappEvents | null>(null);
  const [templates, setTemplates] = useState<IWhatsappTemplate[]>([]);
  const [error, setError] = useState("");
  const [messagesVersion, setMessagesVersion] = useState(0);

  const load = useCallback(
    () =>
      Promise.all([fetchWhatsappEvents(scope, module), fetchWhatsappTemplates(scope, module)])
        .then(([eventsRes, templatesRes]) => {
          const failed = [eventsRes, templatesRes].find((res) => !res.success);
          if (failed || !eventsRes.data) return setError(failed?.message ?? LOAD_ERROR);
          setError("");
          setEvents(eventsRes.data);
          setTemplates(templatesRes.data ?? []);
        })
        .catch(() => setError(LOAD_ERROR)),
    [scope, module],
  );
  useEffect(() => {
    void load();
  }, [load]);

  const onSaved = (saved: IWhatsappEvent[]) => {
    setEvents((current) =>
      current && { ...current, events: current.events.map((event) => saved.find((item) => item.event === event.event) ?? event) },
    );
    // "Usada en" de las plantillas cambió
    void load();
  };

  if (error) {
    return (
      <StateMessage variant="error" message={error}>
        <button type="button" className="btn btn-sm" onClick={() => void load()}>
          Volver a intentar
        </button>
      </StateMessage>
    );
  }
  if (!events) return <p className="text-base-content/60 text-sm">Cargando WhatsApp...</p>;
  if (!events.configured) {
    return (
      <StateMessage message="Primero configura la cuenta en Ajustes › WhatsApp">
        <Link href={WHATSAPP_SETTINGS_PATH} className="link link-primary text-sm">
          Ir a Ajustes › WhatsApp
        </Link>
      </StateMessage>
    );
  }
  return (
    <div className="flex flex-col gap-8">
      {!events.enabled && (
        <div role="alert" className="alert alert-warning alert-soft text-sm">
          <span>
            WhatsApp está apagado en{" "}
            <Link href={WHATSAPP_SETTINGS_PATH} className="link">
              Ajustes
            </Link>
            : puedes preparar todo, pero no saldrá nada.
          </span>
        </div>
      )}
      <EventsSection scope={scope} data={events} templates={templates} canEdit={canEdit} onSaved={onSaved} />
      <TemplatesSection
        scope={scope}
        module={module}
        templates={templates}
        kinds={events.kinds}
        events={events.events}
        canEdit={canEdit}
        onChanged={() => void load()}
        onSent={() => setMessagesVersion((version) => version + 1)}
      />
      <MessagesSection scope={scope} module={module} version={messagesVersion + sentVersion} />
    </div>
  );
}
