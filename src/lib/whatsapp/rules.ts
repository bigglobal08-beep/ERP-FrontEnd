// Textos y reglas de WhatsApp en pantalla. Son las mismas del back (helpers/whatsapp-rules.ts), que siempre revisa
import { formatDateTimeIn } from "@/lib/adminEmployees/attendance";
import type { ActionResponse } from "@/lib/definitions";
import { toPhone } from "@/schemas/employee.schema";
import type { IWhatsappEvent, IWhatsappSettings, IWhatsappTemplate, IWhatsappVariable } from "./interface";

export const BODY_MAX = 1024;
export const FOOTER_MAX = 60;

const TIME_ZONE = "America/Mexico_City";
export const whatsappDateTime = (value: string) => formatDateTimeIn(value, TIME_ZONE);

/** Lo que se muestra de un error: el detalle por campo si viene; si no, el mensaje (el de Meta llega ahí). */
export const actionErrorText = (res: ActionResponse<unknown>) =>
  res.fieldErrors?.length ? [...new Set(res.fieldErrors.map((error) => error.message))].join(" ") : res.message;

// ---- Token ----

const DAY = 24 * 60 * 60 * 1000;
const dayFormat = new Intl.DateTimeFormat("es-MX", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: TIME_ZONE });

/** Vencimiento del token: advertencia si faltan 7 días o menos, error si ya pasó. */
export function tokenExpiry(settings: Pick<IWhatsappSettings, "tokenExpiresAt" | "tokenExpiryKnown">): { text: string; className: string } {
  if (!settings.tokenExpiresAt) {
    return { text: settings.tokenExpiryKnown ? "El token no vence" : "Meta no dijo cuándo vence el token", className: "" };
  }
  const expires = new Date(settings.tokenExpiresAt);
  const left = expires.getTime() - Date.now();
  const day = dayFormat.format(expires);
  if (left <= 0) return { text: `El token venció el ${day}`, className: "text-error font-medium" };
  return { text: `El token vence el ${day}`, className: left <= 7 * DAY ? "text-warning font-medium" : "" };
}

// ---- Teléfono ----

/** "33 3455 4627" (México) o "+1 415 555 0100" a E.164. null = no es válido. */
export function toE164(text: string): string | null {
  const value = text.trim();
  if (value.startsWith("+")) {
    const phone = `+${value.replace(/\D/g, "")}`;
    // De México, 10 dígitos después del 52 (o el "1" viejo de los celulares)
    if (phone.startsWith("+52")) return /^\+521?\d{10}$/.test(phone) ? phone : null;
    return /^\+[1-9]\d{6,14}$/.test(phone) ? phone : null;
  }
  return value.replace(/\D/g, "").length === 10 ? (toPhone(value, null)?.e164Number ?? null) : null;
}
export const PHONE_ERROR = "Escribe un teléfono de 10 dígitos, o con lada internacional (ej. +1 415 555 0100).";

// ---- Plantillas ----

export const TEMPLATE_STATUS: Record<string, { label: string; badge: string }> = {
  APPROVED: { label: "Aprobada", badge: "badge-success" },
  PENDING: { label: "En revisión", badge: "badge-warning" },
  REJECTED: { label: "Rechazada", badge: "badge-error" },
  PAUSED: { label: "Pausada", badge: "badge-warning" },
  DISABLED: { label: "Deshabilitada", badge: "badge-ghost" },
};

export const CATEGORY_LABELS: Record<string, string> = {
  UTILITY: "Utilidad",
  MARKETING: "Marketing",
  AUTHENTICATION: "Autenticación",
};

export const LANGUAGE_OPTIONS = [
  { value: "es_MX", label: "Español (México)" },
  { value: "es", label: "Español" },
  { value: "en_US", label: "Inglés" },
];
export const languageLabel = (code: string) => LANGUAGE_OPTIONS.find((option) => option.value === code)?.label ?? code;

/** Mientras se escribe: minúsculas, sin acentos y con guion bajo en lugar de espacios. */
export const cleanTemplateName = (value: string) =>
  value
    .normalize("NFD")
    .toLowerCase()
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9_]/g, "");

const VARIABLE = /\{([^{}]*)\}/g;

/** El texto como lo recibe Meta ({cliente} -> {{1}}): con esto se cuenta el máximo de caracteres. */
const compiled = (body: string) => {
  let index = 0;
  return body.replace(/\r\n/g, "\n").trim().replace(VARIABLE, () => `{{${++index}}}`);
};
export const bodyLength = (body: string) => compiled(body).length;

/** Los datos agrupados por origen, en el orden en que los manda el back. */
export function variablesBySource(variables: IWhatsappVariable[]): { source: string; variables: IWhatsappVariable[] }[] {
  const groups = new Map<string, IWhatsappVariable[]>();
  for (const variable of variables) groups.set(variable.source, [...(groups.get(variable.source) ?? []), variable]);
  return [...groups].map(([source, items]) => ({ source, variables: items }));
}

/** Los datos que ese aviso no tiene (ej. días de vacaciones en Horas extra). */
export const missingVariables = (event: IWhatsappEvent, keys: string[], variables: IWhatsappVariable[]) =>
  variables.filter((variable) => keys.includes(variable.key) && !!variable.events && !variable.events.includes(event.event));

/** ¿Hay al menos un aviso que tenga todos esos datos? */
function fitSomeEvent(keys: string[], variables: IWhatsappVariable[]): boolean {
  const limits = variables.flatMap((variable) => (keys.includes(variable.key) && variable.events ? [variable.events] : []));
  return !limits.length || limits[0].some((event) => limits.every((events) => events.includes(event)));
}

/** Por qué no se aceptaría el texto (reglas de Meta y del ERP); null = está bien. */
export function bodyError(body: string, variables: IWhatsappVariable[]): string | null {
  const text = compiled(body);
  if (!text) return "Escribe el texto de la plantilla.";
  const keys = [...new Set([...body.matchAll(VARIABLE)].map((match) => match[1]))];
  const unknown = keys.filter((key) => !variables.some((variable) => variable.key === key));
  if (unknown.length) return `Variable desconocida: ${unknown.map((key) => `{${key}}`).join(", ")}. Usa las de los botones.`;
  if (/[{}]/.test(text.replace(/\{\{\d+\}\}/g, ""))) return "Hay una llave sin cerrar en el texto.";
  if (/^\{\{\d+\}\}|\{\{\d+\}\}$/.test(text)) return "El texto no puede empezar ni terminar con una variable (regla de Meta).";
  if (/\}\}\s*\{\{/.test(text)) return "Escribe texto entre una variable y otra (regla de Meta).";
  if (!fitSomeEvent(keys, variables)) return "Ningún aviso tiene todos esos datos juntos. Haz una plantilla para cada uno.";
  if (text.length > BODY_MAX) return `El texto puede tener como máximo ${BODY_MAX} caracteres.`;
  return null;
}

/** El texto con los ejemplos en lugar de las variables. */
export const bodyPreview = (body: string, variables: IWhatsappVariable[]) =>
  body.replace(VARIABLE, (whole, key: string) => variables.find((variable) => variable.key === key)?.example ?? whole);

/** Plantillas que se pueden elegir en un aviso: las de su tipo cuyos datos tiene, y las creadas en Meta. */
export const templatesFor = (event: IWhatsappEvent, templates: IWhatsappTemplate[], variables: IWhatsappVariable[]) =>
  templates.filter(
    (template) =>
      template.sendable &&
      (template.kind
        ? template.kind === event.kind && !missingVariables(event, template.params ?? [], variables).length
        : event.document || template.header !== "document"),
  );

/** Creada en Meta con variables: hay que decir qué dato va en cada {{n}}. */
export const needsParams = (template: IWhatsappTemplate | undefined) => !!template && !template.kind && template.paramCount > 0;
