import type { AiModule, AiProviderKey, IAiSpend } from "./interface";

export const PROVIDER_LABELS: Record<AiProviderKey, string> = {
  anthropic: "Claude (Anthropic)",
  openai: "ChatGPT (OpenAI)",
  google: "Gemini (Google)",
};

/** Dónde se contrata y se crea la API key. */
export const PROVIDER_CONSOLES: Record<AiProviderKey, { label: string; url: string }> = {
  anthropic: { label: "Abrir la consola de Claude", url: "https://platform.claude.com" },
  openai: { label: "Abrir la consola de OpenAI", url: "https://platform.openai.com/api-keys" },
  google: { label: "Abrir Google AI Studio", url: "https://aistudio.google.com/apikey" },
};

export const MODULE_LABELS: Record<AiModule, string> = {
  clients: "Clientes",
  products: "Productos",
  inventory: "Existencias",
  sales: "Ventas",
};

const MODULE_EXAMPLES: Record<AiModule, string[]> = {
  sales: ["¿Cuánto vendí este mes por cliente?", "¿Qué pedidos siguen abiertos?"],
  inventory: ["¿Qué existencia tengo de…?"],
  clients: ["Busca los datos del cliente…"],
  products: ["¿Qué precio tiene el producto…?"],
};

/** Hasta cuatro preguntas de ejemplo, solo de lo que la persona puede consultar. */
export const exampleQuestions = (modules: AiModule[]): string[] =>
  (["sales", "inventory", "clients", "products"] as const)
    .filter((module) => modules.includes(module))
    .flatMap((module) => MODULE_EXAMPLES[module])
    .slice(0, 4);

const money = (digits: number) => new Intl.NumberFormat("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const cents = money(2);
const fractions = money(4);

/** Con menos de un centavo se ven 4 decimales, para que no parezca gratis. */
export const usd = (value: number): string => `$${(value > 0 && value < 0.01 ? fractions : cents).format(value)}`;

export const spendText = ({ spentUsd, limitUsd }: IAiSpend): string =>
  limitUsd === null ? `${usd(spentUsd)} USD` : `${usd(spentUsd)} de ${usd(limitUsd)} USD`;

export const MAX_AI_MESSAGE = 4000;
export const MAX_AI_TITLE = 100;
