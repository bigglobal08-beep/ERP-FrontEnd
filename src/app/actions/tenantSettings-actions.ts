"use server";

import { apiRequest, runAction } from "@/lib/api";
import type { IInvoicingEmailSettings } from "@/lib/invoices/interface";

type EmailInput = Omit<IInvoicingEmailSettings, "hasPassword"> & { password?: string | null };
const path = "/tenant/settings/email";

export async function fetchTenantEmailSettings() {
  return runAction(() => apiRequest<IInvoicingEmailSettings>("GET", path));
}

export async function saveTenantEmailSettings(body: EmailInput) {
  return runAction(() => apiRequest<IInvoicingEmailSettings>("PATCH", path, { body: { ...body } }), { path: "/tenant/app/settings/email", type: "page" });
}

export async function sendTenantTestEmail(to: string) {
  return runAction(() => apiRequest<{ to: string }>("POST", `${path}/test`, { body: { to } }));
}
