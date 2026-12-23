"use server";

import { apiRequest, pathId, runAction } from "@/lib/api";
import type { ActionResponse } from "@/lib/definitions";
import { getCurrentTenantUser } from "@/lib/tenantSession";
import type {
  IWhatsappDocumentInfo,
  IWhatsappEvent,
  IWhatsappEvents,
  IWhatsappMessage,
  IWhatsappSettings,
  IWhatsappTemplate,
  WhatsappEventInput,
  WhatsappModule,
  WhatsappScope,
  WhatsappSettingsInput,
  WhatsappTarget,
  WhatsappTemplateInput,
} from "@/lib/whatsapp/interface";

// Las mismas rutas en GI y en la empresa. El ámbito solo elige la ruta: la sesión sale del host y el back valida
const root = (scope: WhatsappScope) => (scope === "admin" ? "/admin/settings/whatsapp" : "/tenant/settings/whatsapp");
const page = (scope: WhatsappScope) =>
  ({ path: scope === "admin" ? "/app/settings/whatsapp" : "/tenant/app/settings/whatsapp", type: "page" }) as const;

// ---- Cuenta ----

/** data null = todavía no hay cuenta. */
export async function fetchWhatsappSettings(scope: WhatsappScope) {
  return runAction(() => apiRequest<IWhatsappSettings | null>("GET", root(scope)));
}

export async function saveWhatsappSettings(scope: WhatsappScope, body: WhatsappSettingsInput) {
  return runAction(() => apiRequest<IWhatsappSettings>("PUT", root(scope), { body: { ...body } }), page(scope));
}

/** Revisa la cuenta guardada con Meta. No manda mensajes. */
export async function checkWhatsappConnection(scope: WhatsappScope) {
  return runAction(() => apiRequest<IWhatsappSettings>("POST", `${root(scope)}/check`), page(scope));
}

/** Mensaje de prueba de la cuenta: el back elige una plantilla aprobada; to en E.164. */
export async function sendWhatsappTest(scope: WhatsappScope, to: string) {
  return runAction(() =>
    apiRequest<{ to: string; messageId: string | null; template: string }>("POST", `${root(scope)}/test`, { body: { to } }),
  );
}

// ---- Plantillas ----

export async function fetchWhatsappTemplates(scope: WhatsappScope, module: WhatsappModule) {
  return runAction(() => apiRequest<IWhatsappTemplate[]>("GET", `${root(scope)}/templates`, { query: { module } }));
}

/** Vuelve a leerlas de Meta (ahí se ve si ya las aprobó) y regresa la lista. */
export async function syncWhatsappTemplates(scope: WhatsappScope, module: WhatsappModule) {
  return runAction(() => apiRequest<IWhatsappTemplate[]>("POST", `${root(scope)}/templates/sync`, { query: { module } }));
}

export async function createWhatsappTemplate(scope: WhatsappScope, body: WhatsappTemplateInput) {
  return runAction(() => apiRequest<IWhatsappTemplate>("POST", `${root(scope)}/templates`, { body: { ...body } }));
}

export async function deleteWhatsappTemplate(scope: WhatsappScope, id: string) {
  return runAction(() => apiRequest<{ id: string }>("DELETE", `${root(scope)}/templates/${pathId(id)}`));
}

/** Prueba con datos de ejemplo; to en E.164. */
export async function testWhatsappTemplate(scope: WhatsappScope, id: string, to: string) {
  return runAction(() =>
    apiRequest<{ to: string; messageId: string | null }>("POST", `${root(scope)}/templates/${pathId(id)}/test`, { body: { to } }),
  );
}

// ---- Avisos y envíos ----

export async function fetchWhatsappEvents(scope: WhatsappScope, module: WhatsappModule) {
  return runAction(() => apiRequest<IWhatsappEvents>("GET", `${root(scope)}/events`, { query: { module } }));
}

export async function saveWhatsappEvent(scope: WhatsappScope, event: string, body: WhatsappEventInput) {
  return runAction(() => apiRequest<IWhatsappEvent>("PUT", `${root(scope)}/events/${pathId(event)}`, { body: { ...body } }));
}

export async function fetchWhatsappMessages(scope: WhatsappScope, module: WhatsappModule) {
  return runAction(() => apiRequest<IWhatsappMessage[]>("GET", `${root(scope)}/messages`, { query: { module, limit: 50 } }));
}

// ---- Documentos ----

const DOCUMENT_ROOTS: Record<WhatsappTarget["kind"], string> = {
  saleOrder: "/tenant/sales/orders",
  invoice: "/tenant/invoicing/customer-invoices",
  credit_note: "/tenant/invoicing/customer-credit-notes",
  advance: "/tenant/invoicing/customer-advances",
  payment: "/tenant/invoicing/customer-payments",
  statement: "/tenant/invoicing/statements",
};
const documentPath = (target: WhatsappTarget) => `${DOCUMENT_ROOTS[target.kind]}/${pathId(target.id)}/whatsapp`;
const documentQuery = (target: WhatsappTarget) => (target.kind === "statement" ? { from: target.from, to: target.to } : undefined);

/** Si se puede mandar (o qué falta), los teléfonos del cliente y los envíos. canConfigure: es el dueño. */
export async function fetchDocumentWhatsapp(
  target: WhatsappTarget,
): Promise<ActionResponse<IWhatsappDocumentInfo & { canConfigure: boolean }>> {
  const res = await runAction(() => apiRequest<IWhatsappDocumentInfo>("GET", documentPath(target), { query: documentQuery(target) }));
  if (!res.success || !res.data) return { ...res, data: undefined };
  // Solo hace falta saberlo cuando falta configurar algo
  const canConfigure = !res.data.ready && (await getCurrentTenantUser()).user.role === "owner";
  return { ...res, data: { ...res.data, canConfigure } };
}

/** Manda la plantilla del aviso a un teléfono (E.164). Regresa el envío, no el documento. */
export async function sendDocumentWhatsapp(target: WhatsappTarget, to: string) {
  return runAction(() =>
    apiRequest<{ to: string; messageId: string | null }>("POST", documentPath(target), { query: documentQuery(target), body: { to } }),
  );
}
