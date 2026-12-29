"use server";

import { apiRequest, runAction } from "@/lib/api";
import type { ActionResponse } from "@/lib/definitions";
import { PDF_SOURCES, type PdfKind } from "@/lib/documentCanvas/pdfSources";
import type { CanvasLayout, CanvasType, ICanvasFormat, ICanvasGroup, ICanvasImage, IPdfFormat, LabelFormat } from "@/lib/documentCanvas/interface";
import { uploadImageTo } from "@/lib/documentCanvas/upload";

const API = "/tenant/settings/document-canvases";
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
  return uploadImageTo(`${API}/images`, formData);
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
