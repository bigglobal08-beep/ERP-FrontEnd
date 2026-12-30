"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import ConditionalRender from "@/components/ui/ConditionalRender";
import type { IAiConversation } from "@/lib/ai/interface";
import type { ConversationList } from "./useAiChat";

const dateText = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** Nueva conversación y la lista, la más reciente primero. */
export default function ConversationsPanel({ list, openId, answeringId, loadingMore, onOpen, onMore, onRename, onRemove }: {
  list: ConversationList;
  openId: string | null;
  /** Donde la IA está respondiendo. */
  answeringId: string | null;
  loadingMore: boolean;
  onOpen: (id: string | null) => void;
  onMore: () => void;
  onRename: (conversation: IAiConversation) => void;
  onRemove: (conversation: IAiConversation) => void;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <button type="button" className="btn btn-primary btn-sm shrink-0" onClick={() => onOpen(null)}>
        <Plus className="size-4" aria-hidden="true" /> Nueva conversación
      </button>
      <nav aria-label="Conversaciones" className="min-h-0 flex-1 overflow-y-auto">
        <ConditionalRender cond={!list.items.length}>
          <p className="text-base-content/60 px-2 py-4 text-center text-sm">Todavía no tienes conversaciones.</p>
        </ConditionalRender>
        <ul className="flex flex-col gap-0.5">
          {list.items.map((item) => (
            <li key={item.id} className={`rounded-field flex items-center ${item.id === openId ? "bg-base-200" : "hover:bg-base-200/60"}`}>
              <button
                type="button"
                className="min-w-0 flex-1 cursor-pointer px-2 py-1.5 text-left"
                aria-current={item.id === openId ? "page" : undefined}
                title={item.title}
                onClick={() => onOpen(item.id)}
              >
                <span className="block truncate text-sm">{item.title}</span>
                <span className="text-base-content/60 block text-xs">
                  {item.id === answeringId ? "Respondiendo…" : dateText.format(new Date(item.updatedAt))}
                </span>
              </button>
              <button type="button" className="btn btn-ghost btn-xs btn-square text-base-content/60" aria-label={`Renombrar ${item.title}`} onClick={() => onRename(item)}>
                <Pencil className="size-3.5" aria-hidden="true" />
              </button>
              <button type="button" className="btn btn-ghost btn-xs btn-square text-base-content/60 mr-1" aria-label={`Eliminar ${item.title}`} onClick={() => onRemove(item)}>
                <Trash2 className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        <ConditionalRender cond={list.items.length < list.total}>
          <button type="button" className="btn btn-ghost btn-sm mt-1 w-full" disabled={loadingMore} onClick={onMore}>
            {loadingMore && <span className="loading loading-spinner loading-xs" />}
            Cargar más
          </button>
        </ConditionalRender>
      </nav>
    </div>
  );
}
