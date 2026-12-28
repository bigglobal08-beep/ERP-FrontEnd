"use server";

import { apiRequest, runAction } from "@/lib/api";
import type { ActionResponse } from "@/lib/definitions";
import { PDF_SOURCES, type PdfKind } from "@/lib/documentCanvas/pdfSources";
import type { CanvasLayout, CanvasType, ICanvasFormat, ICanvasGroup, ICanvasImage, IPdfFormat, LabelFormat } from "@/lib/documentCanvas/interface";

const API = "/tenant/settings/document-canvases";
const IMAGE_TYPES = ["image/png", "image/jpeg"];
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const revalidate = { path: "/tenant/app/settings/document-formats", type: "page" } as const;

export async function fetchCanvasFormats() {
  return runAction(() => apiRequest<ICanvasGroup[]>("GET", API));
}

export async function createCanvasFormat(type: CanvasType, body: { name: string; layout: CanvasLayout }) {
  return runAction(() => apiRequest<ICanvasFormat>("POST", API, { body: { type, ...body } }), revalidate);
}

export async function updateCanvasFormat(id: string, body: { name?: string; layout?: CanvasLayout; active?: boolean }) {
  return runAction(() => apiRequest<ICanvasFormat>("PATCH", `${API}/${encodeURIComponent(id)}`, { body: { ...body } }), revalidate);
}

/** El que sale en los PDF; id null = el del sistema. */
export async function setDefaultCanvasFormat(type: CanvasType, id: string | null) {
  return runAction(() => apiRequest<unknown>("PUT", `${API}/default`, { body: { type, id } }), revalidate);
}

// FormData con "image". La imagen va tal cual (bytes)
export async function uploadCanvasImage(formData: FormData): Promise<ActionResponse<ICanvasImage>> {
  const file = formData.get("image");
  if (!(file instanceof File) || !file.size) return { success: false, status: 400, message: "No llegó la imagen" };
  if (!IMAGE_TYPES.includes(file.type)) return { success: false, status: 415, message: "La imagen debe ser PNG o JPG" };
  if (file.size > MAX_IMAGE_BYTES) return { success: false, status: 413, message: "La imagen pesa más de 2 MB" };
  const data = await file.arrayBuffer();
  return runAction(() => apiRequest<ICanvasImage>("POST", `${API}/images`, { file: { data, contentType: file.type, name: file.name } }));
}

/** Descarta una imagen subida que no quedó en ningún formato. */
export async function discardCanvasImage(key: string) {
  return runAction(() => apiRequest<unknown>("DELETE", `${API}/images`, { body: { key } }));
}

/** Formatos con los que se puede abrir el PDF de un documento. */
export async function fetchPdfFormats(kind: PdfKind, id: string) {
  return runAction(() => apiRequest<IPdfFormat[]>("GET", `${PDF_SOURCES[kind].api}/${encodeURIComponent(id)}/pdf-formats`));
}

/** Diseños con los que se pueden imprimir etiquetas de productos o ubicaciones. */
export async function fetchLabelFormats(type: LabelFormat) {
  return runAction(() => apiRequest<IPdfFormat[]>("GET", `/tenant/labels/${type}/formats`));
}
