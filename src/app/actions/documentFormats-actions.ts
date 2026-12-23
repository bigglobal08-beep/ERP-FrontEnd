"use server";

import { apiRequest, runAction } from "@/lib/api";
import type { ActionResponse } from "@/lib/definitions";
import type { CommercialFormat, DocumentFormatInput, IDocumentFormats } from "@/lib/documentFormats/interface";

const API = "/tenant/settings/document-formats";
const LOGO_TYPES = ["image/png", "image/jpeg"];
const MAX_LOGO_BYTES = 2 * 1024 * 1024;

export async function fetchDocumentFormats() {
  return runAction(() => apiRequest<IDocumentFormats>("GET", API));
}

export async function saveDocumentFormat(type: CommercialFormat, body: DocumentFormatInput) {
  return runAction(() => apiRequest<IDocumentFormats>("PUT", `${API}/${encodeURIComponent(type)}`, { body: { ...body } }));
}

export async function saveDocumentColor(color: string) {
  return runAction(() => apiRequest<IDocumentFormats>("PATCH", `${API}/brand`, { body: { color } }));
}

// FormData con "image". La imagen va tal cual (bytes)
export async function uploadBrandLogo(formData: FormData): Promise<ActionResponse<IDocumentFormats>> {
  const file = formData.get("image");
  if (!(file instanceof File) || !file.size) return { success: false, status: 400, message: "No llegó la imagen" };
  if (!LOGO_TYPES.includes(file.type)) return { success: false, status: 415, message: "La imagen debe ser PNG o JPG" };
  if (file.size > MAX_LOGO_BYTES) return { success: false, status: 413, message: "La imagen pesa más de 2 MB" };
  const data = await file.arrayBuffer();
  return runAction(() => apiRequest<IDocumentFormats>("PUT", `${API}/logo`, { file: { data, contentType: file.type, name: file.name } }));
}

export async function removeBrandLogo() {
  return runAction(() => apiRequest<IDocumentFormats>("DELETE", `${API}/logo`));
}
