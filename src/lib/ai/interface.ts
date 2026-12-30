// Chat IA: cada empresa conecta su propia IA y la paga con su proveedor. Contrato de /tenant/settings/ai y /tenant/ai

export const AI_PROVIDERS = ["anthropic", "openai", "google"] as const;
export type AiProviderKey = (typeof AI_PROVIDERS)[number];

export type AiModule = "clients" | "products" | "inventory" | "sales";

/** USD por millón de tokens. */
export interface IAiPrices {
  input: number;
  output: number;
  /** Entrada que el proveedor ya tenía en caché. */
  cachedInput: number;
}

export interface IAiUserLimit {
  userId: string;
  /** USD al mes; 0 = no puede usarla. */
  limitUsd: number;
}

/** Lo que ve el dueño. La API key nunca llega: solo sus últimos 4 caracteres. */
export interface IAiSettings {
  enabled: boolean;
  provider: AiProviderKey;
  authType: "apiKey";
  hasKey: boolean;
  keyHint: string;
  model: string;
  prices: IAiPrices;
  companyLimitUsd: number;
  /** null = solo el tope de la empresa. */
  defaultUserLimitUsd: number | null;
  userLimits: IAiUserLimit[];
  noticeAcceptedAt: string;
  noticeAcceptedBy: string;
  verifiedAt: string;
  updatedBy: string;
  updatedAt: string;
}

export interface AiSettingsInput {
  enabled: boolean;
  provider: AiProviderKey;
  /** Vacía = conservar la guardada (solo con el mismo proveedor). */
  apiKey?: string;
  model: string;
  prices: IAiPrices;
  companyLimitUsd: number;
  defaultUserLimitUsd: number | null;
  userLimits: IAiUserLimit[];
  acceptNotice: boolean;
}

export interface IAiModelOption {
  id: string;
  name: string;
  /** null = los captura el dueño. */
  suggestedPrices: IAiPrices | null;
}

export interface IAiUsageRow {
  calls: number;
  costUsd: number;
  inputTokens: number;
  outputTokens: number;
}

export interface IAiUsage {
  /** AAAA-MM, en la zona horaria de la empresa. */
  month: string;
  totals: IAiUsageRow;
  /** null = ya no hay una IA conectada. */
  companyLimitUsd: number | null;
  users: (IAiUsageRow & { userId: string; name: string; limitUsd: number | null })[];
  days: (IAiUsageRow & { day: string })[];
  models: (IAiUsageRow & { provider: AiProviderKey; model: string })[];
}

/** Consumo del mes de la persona; limitUsd null = sin tope propio. */
export interface IAiSpend {
  month: string;
  spentUsd: number;
  limitUsd: number | null;
}

export interface IAiStatus {
  ready: boolean;
  /** Por qué no se puede usar. */
  reason: string | null;
  /** Nombre para mostrar; null = la empresa no ha conectado su IA. */
  provider: string | null;
  model: string | null;
  modules: AiModule[];
  spend: IAiSpend | null;
}

export interface IAiConversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

/** stopped: la detuvo la persona. limited: tope, tiempo o largo. */
export type AiMessageStatus = "complete" | "stopped" | "limited" | "error";

export interface IAiActivity {
  name: string;
  label: string;
  ok: boolean;
}

export interface IAiMessage {
  id: string;
  role: "user" | "assistant";
  /** Markdown en las respuestas. Puede venir vacío. */
  text: string;
  status: AiMessageStatus;
  /** Por qué no terminó: va debajo de la respuesta. */
  notice: string | null;
  activity: IAiActivity[];
  createdAt: string;
}

export type IAiConversationDetail = IAiConversation & { messages: IAiMessage[] };

/** Eventos de la respuesta en vivo. */
export type AiStreamEvent =
  | { event: "text"; data: { delta: string } }
  | { event: "tool"; data: { name: string; label: string; status: "running" | "done" | "error" } }
  | { event: "done"; data: { message: IAiMessage | null; title: string; spend: IAiSpend } }
  | { event: "error"; data: { message: string } };
