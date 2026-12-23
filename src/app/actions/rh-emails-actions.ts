"use server";

import {
  MAX_SIGNATURE_IMAGE_BYTES,
  SIGNATURE_IMAGE_TYPES,
  type IRhEmailPreview,
  type IRhEmailSettings,
  type IRhSignatureImage,
  type RhEmailSettingsInput,
  type RhEmailTemplate,
} from "@/lib/adminEmployees/rhEmails";
import { apiRequest, pathId, runAction } from "@/lib/api";
import type { ActionResponse } from "@/lib/definitions";

// Correos de RH (Configuración → Correos): campo emails de admin-employees-config. El back valida módulo y permisos.
// La pestaña reemplaza lo que responde el guardado, por eso no se revalida.
const BASE = "/tenant/admin-employees/settings/emails";

export async function fetchRhEmailSettings() {
  return runAction(() => apiRequest<IRhEmailSettings>("GET", BASE));
}

export async function saveRhEmailSettings(data: RhEmailSettingsInput) {
  return runAction(() => apiRequest<IRhEmailSettings>("PATCH", BASE, { body: { ...data } }));
}

/** Vista previa del borrador (sin guardar) con datos de ejemplo. Una variable que no existe es 400. Las imágenes de la firma son las guardadas. */
export async function previewRhEmail(data: { template: RhEmailTemplate; subject: string; body: string; signatureText: string }) {
  return runAction(() => apiRequest<IRhEmailPreview>("POST", `${BASE}/preview`, { body: { ...data } }));
}

// ---- Imágenes de la firma ----
// Se guardan de inmediato y regresan la lista completa

const IMAGES = `${BASE}/signature-images`;

/** FormData con "image"; va tal cual (bytes). Sin ancho, el back usa el de la imagen hasta 200. */
export async function uploadRhSignatureImage(formData: FormData): Promise<ActionResponse<IRhSignatureImage[]>> {
  const file = formData.get("image");
  if (!(file instanceof File) || !file.size) return { success: false, status: 400, message: "No llegó la imagen" };
  if (!SIGNATURE_IMAGE_TYPES.includes(file.type)) return { success: false, status: 415, message: "La imagen debe ser PNG o JPG" };
  if (file.size > MAX_SIGNATURE_IMAGE_BYTES) return { success: false, status: 413, message: "La imagen pesa más de 2 MB" };

  const data = await file.arrayBuffer();
  return runAction(() => apiRequest<IRhSignatureImage[]>("POST", IMAGES, { file: { data, contentType: file.type, name: file.name } }));
}

export async function resizeRhSignatureImage(id: string, width: number) {
  return runAction(() => apiRequest<IRhSignatureImage[]>("PATCH", `${IMAGES}/${pathId(id)}`, { body: { width } }));
}

export async function removeRhSignatureImage(id: string) {
  return runAction(() => apiRequest<IRhSignatureImage[]>("DELETE", `${IMAGES}/${pathId(id)}`));
}

/** Manda la plantilla guardada a un correo con el servidor que usará RH. 409 sin servidor listo; 502 si lo rechaza. */
export async function sendRhTestEmail(data: { template: RhEmailTemplate; to: string }) {
  return runAction(() => apiRequest<{ to: string }>("POST", `${BASE}/test`, { body: { ...data } }));
}
