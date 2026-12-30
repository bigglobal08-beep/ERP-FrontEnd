"use server";

import type {
  AiProviderKey,
  AiSettingsInput,
  IAiConversation,
  IAiConversationDetail,
  IAiModelOption,
  IAiSettings,
  IAiStatus,
  IAiUsage,
} from "@/lib/ai/interface";
import { apiRequest, pathId, runAction } from "@/lib/api";

const SETTINGS = "/tenant/settings/ai";
const CONVERSATIONS = "/tenant/ai/conversations";
const settingsPage = { path: "/tenant/app/settings/ai", type: "page" } as const;

// ---- Ajustes (solo el dueño; el back lo valida) ----

/** data null = todavía no hay una IA conectada. */
export async function fetchAiSettings() {
  return runAction(() => apiRequest<IAiSettings | null>("GET", SETTINGS));
}

/** Los modelos que da esa key. Sin key usa la guardada, si es del mismo proveedor. No guarda ni cobra. */
export async function checkAiKey(provider: AiProviderKey, apiKey?: string) {
  return runAction(() => apiRequest<IAiModelOption[]>("POST", `${SETTINGS}/check`, { body: { provider, ...(apiKey && { apiKey }) } }));
}

export async function saveAiSettings(body: AiSettingsInput) {
  return runAction(() => apiRequest<IAiSettings>("PUT", SETTINGS, { body: { ...body } }), settingsPage);
}

export async function disconnectAi() {
  return runAction(() => apiRequest<null>("DELETE", SETTINGS), settingsPage);
}

/** month AAAA-MM; sin él, el mes actual de la empresa. */
export async function fetchAiUsage(month?: string) {
  return runAction(() => apiRequest<IAiUsage>("GET", `${SETTINGS}/usage`, { query: { month } }));
}

// ---- Chat (cada quien ve solo sus conversaciones) ----

export async function fetchAiStatus() {
  return runAction(() => apiRequest<IAiStatus>("GET", "/tenant/ai/status"));
}

export async function fetchAiConversations(page = 1, limit = 20) {
  return runAction(() => apiRequest<IAiConversation[]>("GET", CONVERSATIONS, { query: { page, limit } }));
}

export async function createAiConversation() {
  return runAction(() => apiRequest<IAiConversation>("POST", CONVERSATIONS));
}

export async function findAiConversation(id: string) {
  return runAction(() => apiRequest<IAiConversationDetail>("GET", `${CONVERSATIONS}/${pathId(id)}`));
}

export async function renameAiConversation(id: string, title: string) {
  return runAction(() => apiRequest<IAiConversation>("PATCH", `${CONVERSATIONS}/${pathId(id)}`, { body: { title } }));
}

export async function deleteAiConversation(id: string) {
  return runAction(() => apiRequest<{ id: string }>("DELETE", `${CONVERSATIONS}/${pathId(id)}`));
}
