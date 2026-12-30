"use client";

import { Check, CircleX } from "lucide-react";
import ConditionalRender from "@/components/ui/ConditionalRender";
import type { IAiMessage } from "@/lib/ai/interface";
import AiMarkdown from "./AiMarkdown";
import { hasQuestion, type LiveActivity, type LiveAnswer } from "./useAiChat";

function Question({ text }: { text: string }) {
  return (
    <div className="flex justify-end">
      <div className="bg-base-200 rounded-box max-w-[85%] px-3 py-2 text-sm break-words whitespace-pre-wrap">
        <span className="sr-only">Tú: </span>
        {text}
      </div>
    </div>
  );
}

const ICONS = {
  running: <span className="loading loading-spinner loading-xs" aria-hidden="true" />,
  done: <Check className="size-3.5" aria-hidden="true" />,
  error: <CircleX className="text-error size-3.5" aria-hidden="true" />,
};

/** Lo que consultó en el ERP. */
function Activity({ items }: { items: LiveActivity[] }) {
  if (!items.length) return null;
  return (
    <ul className="text-base-content/60 mb-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
      {items.map((item, index) => (
        <li key={index} className="inline-flex items-center gap-1">
          {ICONS[item.status]}
          {item.label}
          {item.status === "error" && " (no se pudo)"}
        </li>
      ))}
    </ul>
  );
}

function Answer({ message }: { message: IAiMessage }) {
  return (
    <div className="min-w-0">
      <span className="sr-only">IA: </span>
      <Activity items={message.activity.map(({ name, label, ok }) => ({ name, label, status: ok ? "done" : "error" }))} />
      {message.text && <AiMarkdown text={message.text} />}
      {message.notice ? (
        <p className={`mt-1 text-sm ${message.status === "error" ? "text-error" : "text-base-content/70"}`}>{message.notice}</p>
      ) : (
        !message.text && <p className="text-base-content/60 text-sm">La IA no escribió una respuesta.</p>
      )}
    </div>
  );
}

/** Mensajes de la conversación abierta. live: la respuesta en curso, si es de esta conversación. */
export default function ChatMessages({ messages, live }: { messages: IAiMessage[]; live: LiveAnswer | null }) {
  const thinking = live?.phase === "answering" && !live.activity.some(({ status }) => status === "running");
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      {messages.map((message) => (message.role === "user" ? <Question key={message.id} text={message.text} /> : <Answer key={message.id} message={message} />))}
      {live && (
        <>
          <ConditionalRender cond={!hasQuestion(messages, live.question)}>
            <Question text={live.question} />
          </ConditionalRender>
          <div className="min-w-0" aria-busy="true">
            <Activity items={live.activity} />
            {live.text && <AiMarkdown text={live.text} />}
            <ConditionalRender cond={thinking}>
              <span className="loading loading-dots loading-sm text-base-content/50" aria-hidden="true" />
            </ConditionalRender>
          </div>
        </>
      )}
    </div>
  );
}
