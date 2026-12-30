"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  createAiConversation,
  deleteAiConversation,
  fetchAiConversations,
  fetchAiStatus,
  findAiConversation,
  renameAiConversation,
} from "@/app/actions/ai-actions";
import { handleSessionExpired, modalConfirm, modalPrompt, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import type { ActionResponse } from "@/lib/definitions";
import type { IAiActivity, IAiConversation, IAiMessage, IAiStatus } from "@/lib/ai/interface";
import { AI_CHAT_PATH, aiStreamPath } from "@/lib/ai/routes";
import { MAX_AI_TITLE } from "@/lib/ai/rules";
import { readAiStream } from "@/lib/ai/stream";

const PAGE_SIZE = 20;
/** Lo que tarda el back en guardar una respuesta detenida o cortada. */
const SAVE_WAIT_MS = 1000;
/** Cada cuánto se pinta lo que va llegando: pintar cada pedazo traba las respuestas largas. */
const PAINT_MS = 60;

export type LiveActivity = Omit<IAiActivity, "ok"> & { status: "running" | "done" | "error" };

/** Respuesta en curso. Hay una a la vez por persona (el back no deja más). */
export interface LiveAnswer {
  conversationId: string | null;
  question: string;
  text: string;
  activity: LiveActivity[];
  /** closing: ya se detuvo o se cortó; se espera a que el back guarde lo que alcanzó a decir. */
  phase: "answering" | "closing";
}

interface Thread {
  id: string;
  messages: IAiMessage[];
  error: string | null;
}

export interface ConversationList {
  items: IAiConversation[];
  total: number;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const localMessage = (role: IAiMessage["role"], text: string, rest: Partial<IAiMessage> = {}): IAiMessage => ({
  id: `local-${crypto.randomUUID()}`,
  role,
  text,
  status: "complete",
  notice: null,
  activity: [],
  createdAt: new Date().toISOString(),
  ...rest,
});

/** La pregunta ya viene en la conversación: el back la guarda antes de responder. */
export const hasQuestion = (messages: IAiMessage[], question: string) => {
  const last = messages.at(-1);
  return last?.role === "user" && last.text === question;
};

/** Conversaciones, mensajes y respuesta en vivo de /app/ai-chat. La conversación abierta va en la URL (?c=). */
export default function useAiChat(initialStatus: IAiStatus, initialList: ConversationList) {
  const urlId = useSearchParams().get("c");
  const showError = useActionError();

  const [status, setStatus] = useState(initialStatus);
  const [list, setList] = useState(initialList);
  const [openId, setOpenId] = useState(urlId);
  const [thread, setThread] = useState<Thread | null>(null);
  const [live, setLive] = useState<LiveAnswer | null>(null);
  const [draft, setDraft] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);
  // Cambia para volver a pedir la conversación abierta
  const [reload, setReload] = useState(0);
  // Lo último que se anuncia a los lectores de pantalla: la respuesta completa, no cada pedazo
  const [announcement, setAnnouncement] = useState("");

  // Atrás y adelante del navegador cambian la conversación abierta
  const [seenUrlId, setSeenUrlId] = useState(urlId);
  if (urlId !== seenUrlId) {
    setSeenUrlId(urlId);
    setOpenId(urlId);
  }
  // Next conserva el estado de la pantalla: al volver a ella llegan datos nuevos del servidor
  const [seenStatus, setSeenStatus] = useState(initialStatus);
  if (initialStatus !== seenStatus) {
    setSeenStatus(initialStatus);
    setStatus(initialStatus);
  }
  const [seenList, setSeenList] = useState(initialList);
  if (initialList !== seenList) {
    setSeenList(initialList);
    setList(initialList);
  }

  const abortRef = useRef<AbortController | null>(null);
  // Sube cuando la pantalla agrega mensajes: una lectura que empezó antes ya es vieja y se repite
  const versionRef = useRef(0);

  useEffect(() => {
    if (!openId) return;
    let alive = true;
    const load = async () => {
      for (;;) {
        const version = versionRef.current;
        const res = await handleSessionExpired(await findAiConversation(openId));
        if (!alive) return;
        if (version !== versionRef.current) continue;
        // Si ya se veía, un fallo al actualizarla no la quita
        if (res.success && res.data) setThread({ id: openId, messages: res.data.messages, error: null });
        else setThread((current) => (current?.id === openId && !current.error ? current : { id: openId, messages: [], error: res.message }));
        return;
      }
    };
    void load();
    return () => {
      alive = false;
    };
  }, [openId, reload]);

  const open = (id: string | null) => {
    if (id === openId) return;
    setOpenId(id);
    // Sin pasar por el servidor: la lista y el estado no cambian
    window.history.pushState(null, "", id ? `${AI_CHAT_PATH}?c=${encodeURIComponent(id)}` : AI_CHAT_PATH);
  };

  const refreshStatus = async () => {
    const res = await fetchAiStatus();
    if (res.success && res.data) setStatus(res.data);
  };

  /** Sube la conversación al principio, con su título. */
  const touch = (id: string, title?: string) =>
    setList((current) => {
      const found = current.items.find((item) => item.id === id);
      if (!found) return current;
      const updated = { ...found, title: title ?? found.title, updatedAt: new Date().toISOString() };
      return { ...current, items: [updated, ...current.items.filter((item) => item.id !== id)] };
    });

  const forget = (id: string) => {
    setList((current) =>
      current.items.some((item) => item.id === id)
        ? { items: current.items.filter((item) => item.id !== id), total: Math.max(current.total - 1, 0) }
        : current,
    );
    setThread((current) => (current?.id === id ? null : current));
  };

  /** Pasa la respuesta terminada (o lo que alcanzó a decir) a la conversación. */
  const settle = (id: string, question: string, answer: IAiMessage) => {
    versionRef.current += 1;
    setThread((current) => {
      if (current?.id !== id || current.messages.some((message) => message.id === answer.id)) return current;
      const asked = hasQuestion(current.messages, question) ? [] : [localMessage("user", question)];
      return { ...current, error: null, messages: [...current.messages, ...asked, answer] };
    });
  };

  const send = async (raw: string) => {
    const question = raw.trim();
    if (!question || live) return;
    const startedAt = openId;
    setDraft("");
    setAnnouncement("");
    setLive({ conversationId: startedAt, question, text: "", activity: [], phase: "answering" });
    const abort = new AbortController();
    abortRef.current = abort;

    /** No empezó: el texto regresa al cuadro, antes de lo que se haya escrito mientras. */
    const giveBack = async (res: ActionResponse<unknown>) => {
      setLive(null);
      setDraft((current) => (current.trim() ? `${question}\n${current}` : question));
      await showError(res);
      void refreshStatus();
    };

    // La conversación se crea hasta el primer mensaje
    let id = startedAt;
    if (!id) {
      const res = await createAiConversation();
      if (!res.success || !res.data) return giveBack(res);
      const created = res.data;
      id = created.id;
      setList((current) => ({ items: [created, ...current.items], total: current.total + 1 }));
      setThread({ id, messages: [], error: null });
      setLive((current) => current && { ...current, conversationId: created.id });
      open(id);
    }
    const conversationId = id;

    let text = "";
    let activity: LiveActivity[] = [];
    let paint: ReturnType<typeof setTimeout> | undefined;
    const paintNow = () => {
      clearTimeout(paint);
      paint = undefined;
      setLive((current) => current && { ...current, text, activity });
    };
    const paintSoon = () => {
      paint ??= setTimeout(paintNow, PAINT_MS);
    };
    /** Lo que se alcanzó a ver, por si el back no lo tiene. */
    const partial = (status: IAiMessage["status"], notice: string) =>
      localMessage("assistant", text, { status, notice, activity: activity.map(({ name, label, status: result }) => ({ name, label, ok: result !== "error" })) });

    /** Se detuvo o se cortó: se conserva lo que se ve y después se toma lo que guardó el back. */
    const recover = async (status: IAiMessage["status"], notice: string) => {
      paintNow();
      setLive((current) => current && { ...current, phase: "closing" });
      for (let attempt = 0; attempt < 3; attempt++) {
        await wait(SAVE_WAIT_MS);
        const res = await findAiConversation(conversationId);
        if (res.status === 404) {
          forget(conversationId);
          setLive(null);
          return;
        }
        const messages = res.data?.messages;
        // Mientras lo último sea la pregunta, el back todavía no guarda la respuesta
        if (res.success && messages?.length && messages.at(-1)?.role === "assistant") {
          versionRef.current += 1;
          setThread((current) => (current?.id === conversationId ? { id: conversationId, messages, error: null } : current));
          touch(conversationId, res.data?.title);
          setLive(null);
          setAnnouncement(notice);
          return;
        }
      }
      settle(conversationId, question, partial(status, notice));
      setLive(null);
      setAnnouncement(notice);
    };

    try {
      const response = await fetch(aiStreamPath(conversationId), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: question }),
        signal: abort.signal,
        cache: "no-store",
      });
      // Lo que falla antes de empezar llega como JSON normal
      if (!response.ok || !response.body || !response.headers.get("content-type")?.includes("text/event-stream")) {
        const payload = (await response.json().catch(() => null)) as Partial<ActionResponse> & { error?: ActionResponse["fieldErrors"] } | null;
        return await giveBack({
          success: false,
          status: response.ok ? 500 : response.status,
          message: payload?.error?.[0]?.message ?? payload?.message ?? "No se pudo mandar el mensaje. Intenta de nuevo.",
          dataExtra: payload?.dataExtra,
        });
      }

      for await (const event of readAiStream(response.body)) {
        if (event.event === "text") {
          text += event.data.delta;
          paintSoon();
        } else if (event.event === "tool") {
          const { name, label, status: result } = event.data;
          // done y error cierran la consulta que sigue corriendo
          const running = result === "running" ? -1 : activity.findIndex((item) => item.name === name && item.status === "running");
          activity = running < 0 ? [...activity, { name, label, status: result }] : activity.map((item, index) => (index === running ? { ...item, status: result } : item));
          paintSoon();
        } else if (event.event === "done") {
          const { message, title, spend } = event.data;
          clearTimeout(paint);
          if (message) {
            settle(conversationId, question, message);
            touch(conversationId, title);
            setAnnouncement([message.text, message.notice].filter(Boolean).join(". ") || "La IA terminó sin una respuesta.");
          } else forget(conversationId);
          setLive(null);
          setStatus((current) => ({ ...current, spend }));
          // Con esta respuesta pudo llegar a su tope
          void refreshStatus();
          return;
        } else {
          clearTimeout(paint);
          settle(conversationId, question, partial("error", event.data.message));
          touch(conversationId);
          setLive(null);
          setAnnouncement(event.data.message);
          void refreshStatus();
          return;
        }
      }
      await recover("error", "La conexión se cortó antes de terminar la respuesta.");
    } catch {
      if (abort.signal.aborted) await recover("stopped", "Respuesta detenida");
      else if (text || activity.length) await recover("error", "La conexión se cortó antes de terminar la respuesta.");
      else return await giveBack({ success: false, status: 503, message: "No se pudo conectar con el servidor. Revisa tu conexión e intenta de nuevo." });
    } finally {
      clearTimeout(paint);
      if (abortRef.current === abort) abortRef.current = null;
    }
    void refreshStatus();
  };

  const stop = () => abortRef.current?.abort();

  const loadMore = async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    // Si se eliminaron algunas, la página se recorre: se vuelve a pedir la última incompleta y se quitan las repetidas
    const res = await fetchAiConversations(Math.floor(list.items.length / PAGE_SIZE) + 1, PAGE_SIZE);
    setLoadingMore(false);
    if (!res.success || !res.data) return showError(res);
    const next = res.data;
    setList((current) => ({
      items: [...current.items, ...next.filter((item) => !current.items.some(({ id }) => id === item.id))],
      total: res.total ?? current.total,
    }));
  };

  const rename = async (conversation: IAiConversation) => {
    const title = await modalPrompt("Escribe el nuevo nombre de la conversación.", {
      title: "Renombrar conversación",
      label: "Nombre",
      maxLength: MAX_AI_TITLE,
      defaultValue: conversation.title,
      confirmText: "Guardar",
    });
    if (title === null || title === conversation.title) return;
    const res = await withLoading(renameAiConversation(conversation.id, title), "Guardando…");
    if (!res.success) return showError(res);
    setList((current) => ({ ...current, items: current.items.map((item) => (item.id === conversation.id ? { ...item, title: res.data?.title ?? title } : item)) }));
  };

  const remove = async (conversation: IAiConversation) => {
    const confirmed = await modalConfirm(`Se elimina «${conversation.title}» con todos sus mensajes. No se puede recuperar.`, {
      title: "¿Eliminar la conversación?",
      confirmText: "Eliminar",
      danger: true,
    });
    if (!confirmed) return;
    const res = await withLoading(deleteAiConversation(conversation.id), "Eliminando…");
    if (!res.success && res.status !== 404) return showError(res);
    // Si la IA estaba respondiendo ahí, ya no tiene caso que siga gastando
    if (live?.conversationId === conversation.id) stop();
    forget(conversation.id);
    if (openId === conversation.id) open(null);
  };

  return {
    status,
    list,
    openId,
    // null mientras se carga
    thread: thread && thread.id === openId ? thread : null,
    live,
    draft,
    setDraft,
    announcement,
    loadingMore,
    open,
    send,
    stop,
    loadMore,
    rename,
    remove,
    retry: () => setReload((current) => current + 1),
  };
}
