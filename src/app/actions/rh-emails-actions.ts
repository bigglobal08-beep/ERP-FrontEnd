"use server";

import type { IRhEmailPreview, IRhEmailSettings, RhEmailSettingsInput, RhEmailTemplate } from "@/lib/adminEmployees/rhEmails";
import { apiRequest, runAction } from "@/lib/api";

// Correos de RH (Configuración → Correos): campo emails de admin-employees-config. El back valida módulo y permisos.
// La pestaña reemplaza lo que responde el guardado, por eso no se revalida.
const BASE = "/tenant/admin-employees/settings/emails";

export async function fetchRhEmailSettings() {
  return runAction(() => apiRequest<IRhEmailSettings>("GET", BASE));
}

export async function saveRhEmailSettings(data: RhEmailSettingsInput) {
  return runAction(() => apiRequest<IRhEmailSettings>("PATCH", BASE, { body: { ...data } }));
}

/** Vista previa del borrador (sin guardar) con datos de ejemplo. Una variable que no existe es 400. */
export async function previewRhEmail(data: { template: RhEmailTemplate; subject: string; body: string }) {
  return runAction(() => apiRequest<IRhEmailPreview>("POST", `${BASE}/preview`, { body: { ...data } }));
}

/** Manda la plantilla guardada a un correo con el servidor que usará RH. 409 sin servidor listo; 502 si lo rechaza. */
export async function sendRhTestEmail(data: { template: RhEmailTemplate; to: string }) {
  return runAction(() => apiRequest<{ to: string }>("POST", `${BASE}/test`, { body: { ...data } }));
}
