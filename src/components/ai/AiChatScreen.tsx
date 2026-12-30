"use client";

import { MessagesSquare, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import ConditionalRender from "@/components/ui/ConditionalRender";
import StateMessage from "@/components/ui/StateMessage";
import type { IAiStatus } from "@/lib/ai/interface";
import { AI_SETTINGS_PATH } from "@/lib/ai/routes";
import { exampleQuestions, MODULE_LABELS, spendText } from "@/lib/ai/rules";
import ChatComposer from "./ChatComposer";
import ChatMessages from "./ChatMessages";
import ConversationsPanel from "./ConversationsPanel";
import useAiChat, { type ConversationList } from "./useAiChat";

/** Margen para considerar que la persona está hasta abajo. */
const BOTTOM_PX = 60;

function StatusLine({ status }: { status: IAiStatus }) {
  const items = [
    status.provider && [status.provider, status.model].filter(Boolean).join(" · "),
    status.modules.length ? `Consulta: ${status.modules.map((module) => MODULE_LABELS[module] ?? module).join(", ")}` : "No tiene módulos para consultar",
    status.spend && `Este mes: ${spendText(status.spend)}`,
  ].filter(Boolean);
  return (
    <ul className="text-base-content/70 flex min-w-0 flex-wrap gap-x-4 gap-y-0.5 text-xs">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

export default function AiChatScreen({ status: initialStatus, conversations, owner }: {
  status: IAiStatus;
  conversations: ConversationList;
  owner: boolean;
}) {
  const chat = useAiChat(initialStatus, conversations);
  const { status, list, openId, thread, live, draft } = chat;
  const [panelOpen, setPanelOpen] = useState(false);
  const panelRef = useRef<HTMLDialogElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const atBottomRef = useRef(true);

  const liveHere = live && live.conversationId === openId ? live : null;
  const messages = thread?.messages ?? [];
  const loading = !!openId && !thread;
  const empty = !loading && !thread?.error && !messages.length && !liveHere;
  const examples = exampleQuestions(status.modules);

  useEffect(() => {
    const dialog = panelRef.current;
    if (panelOpen && !dialog?.open) dialog?.showModal();
    if (!panelOpen && dialog?.open) dialog.close();
  }, [panelOpen]);

  // Otra conversación se abre en su último mensaje
  useEffect(() => {
    atBottomRef.current = true;
  }, [openId]);

  // Baja sola solo si la persona ya estaba hasta abajo: si subió a leer, no se le mueve
  useEffect(() => {
    const box = scrollRef.current;
    if (box && atBottomRef.current) box.scrollTop = box.scrollHeight;
  }, [thread, liveHere]);

  const send = (text: string) => {
    atBottomRef.current = true;
    void chat.send(text);
  };

  const panel = (
    <ConversationsPanel
      list={list}
      openId={openId}
      answeringId={live?.conversationId ?? null}
      loadingMore={chat.loadingMore}
      onOpen={(id) => {
        chat.open(id);
        setPanelOpen(false);
      }}
      onMore={chat.loadMore}
      onRename={chat.rename}
      onRemove={chat.remove}
    />
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mb-3 flex shrink-0 items-start gap-3">
        <button type="button" className="btn btn-sm lg:hidden" onClick={() => setPanelOpen(true)}>
          <MessagesSquare className="size-4" aria-hidden="true" /> Conversaciones
        </button>
        <StatusLine status={status} />
      </div>

      <div className="flex min-h-0 flex-1 gap-4">
        <aside className="border-base-300 hidden w-64 shrink-0 border-r pr-3 lg:flex">{panel}</aside>

        <section aria-label="Conversación" className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
          <div
            ref={scrollRef}
            className="min-h-0 flex-1 overflow-y-auto pr-1"
            onScroll={(event) => {
              const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
              atBottomRef.current = scrollHeight - scrollTop - clientHeight < BOTTOM_PX;
            }}
          >
            <ConditionalRender cond={loading && !liveHere}>
              <p className="text-base-content/60 flex items-center justify-center gap-2 py-12 text-sm" role="status">
                <span className="loading loading-spinner loading-sm" aria-hidden="true" /> Cargando la conversación…
              </p>
            </ConditionalRender>
            {thread?.error && (
              <StateMessage variant="error" message={thread.error}>
                <button type="button" className="btn btn-sm" onClick={chat.retry}>
                  Reintentar
                </button>
              </StateMessage>
            )}
            {empty && (
              <div className="mx-auto flex max-w-xl flex-col items-center gap-4 py-10 text-center">
                <h2 className="text-lg font-semibold">¿Qué quieres saber?</h2>
                <p className="text-base-content/70 text-sm">La IA solo consulta: no crea ni cambia nada en el ERP.</p>
                <ConditionalRender cond={status.ready}>
                  <ul className="flex flex-wrap justify-center gap-2">
                    {examples.map((example) => (
                      <li key={example}>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline h-auto py-1.5 font-normal"
                          disabled={!!live}
                          onClick={() => {
                            // Las que terminan en … se completan antes de mandarlas
                            if (!example.includes("…")) return send(example);
                            chat.setDraft(example.replace(/…\??$/, " "));
                            composerRef.current?.focus();
                          }}
                        >
                          {example}
                        </button>
                      </li>
                    ))}
                  </ul>
                </ConditionalRender>
              </div>
            )}
            <ConditionalRender cond={!empty && !thread?.error && (!loading || !!liveHere)}>
              <ChatMessages messages={messages} live={liveHere} />
            </ConditionalRender>
          </div>

          <div className="flex shrink-0 flex-col gap-2">
            <ConditionalRender cond={!status.ready}>
              <div className="alert alert-warning mx-auto w-full max-w-3xl py-2 text-sm" role="status">
                <span>{status.reason ?? "El chat no está disponible."}</span>
                <ConditionalRender cond={owner}>
                  <Link href={AI_SETTINGS_PATH} className="btn btn-sm">
                    Ir a Ajustes
                  </Link>
                </ConditionalRender>
              </div>
            </ConditionalRender>
            <ConditionalRender cond={!!live && !liveHere}>
              <p className="text-base-content/70 mx-auto w-full max-w-3xl text-xs">La IA está respondiendo en otra conversación.</p>
            </ConditionalRender>
            <ChatComposer
              ref={composerRef}
              value={draft}
              onChange={chat.setDraft}
              disabled={!status.ready}
              answering={!!live}
              closing={live?.phase === "closing"}
              onSend={() => send(draft)}
              onStop={chat.stop}
            />
            <p className="text-base-content/60 mx-auto w-full max-w-3xl text-center text-xs">
              La IA puede equivocarse. Comprueba los datos importantes. Tus chats no los ve el dueño en el ERP, pero la cuenta del proveedor podría
              conservar registros.
            </p>
          </div>
        </section>
      </div>

      <div className="sr-only" aria-live="polite">
        {chat.announcement}
      </div>

      {/* Pantallas chicas: la lista se abre encima */}
      <dialog ref={panelRef} className="modal modal-start" aria-label="Conversaciones" onClose={() => setPanelOpen(false)}>
        <div className="modal-box flex h-full max-w-80 flex-col p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-semibold">Conversaciones</h2>
            <button type="button" aria-label="Cerrar" className="btn btn-ghost btn-sm btn-circle" onClick={() => setPanelOpen(false)}>
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
          {panelOpen && panel}
        </div>
        <div className="modal-backdrop" onClick={() => setPanelOpen(false)} />
      </dialog>
    </div>
  );
}
