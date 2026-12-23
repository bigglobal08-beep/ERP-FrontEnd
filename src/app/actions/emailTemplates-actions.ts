"use server";

import { apiRequest, runAction } from "@/lib/api";
import type { EmailTemplateText, EmailTemplateType, IEmailTemplate, IEmailTemplateGroup } from "@/lib/emailTemplates/interface";

const API = "/tenant/settings/email-templates";
const revalidate = { path: "/tenant/app/settings/email-templates", type: "page" } as const;

export async function fetchEmailTemplates() {
  return runAction(() => apiRequest<IEmailTemplateGroup[]>("GET", API));
}

export async function createEmailTemplate(body: EmailTemplateText & { name: string }) {
  return runAction(() => apiRequest<IEmailTemplate>("POST", API, { body: { ...body } }), revalidate);
}

export async function updateEmailTemplate(id: string, body: { name?: string; subject?: string; body?: string; active?: boolean }) {
  return runAction(() => apiRequest<IEmailTemplate>("PATCH", `${API}/${encodeURIComponent(id)}`, { body: { ...body } }), revalidate);
}

/** id null = la original del sistema. */
export async function setDefaultEmailTemplate(type: EmailTemplateType, id: string | null) {
  return runAction(() => apiRequest<unknown>("PUT", `${API}/default`, { body: { type, id } }), revalidate);
}

export async function previewEmailTemplate(body: EmailTemplateText) {
  return runAction(() => apiRequest<{ subject: string; html: string }>("POST", `${API}/preview`, { body: { ...body } }));
}

export async function sendEmailTemplateTest(body: EmailTemplateText & { to: string }) {
  return runAction(() => apiRequest<{ to: string }>("POST", `${API}/test`, { body: { ...body } }));
}
