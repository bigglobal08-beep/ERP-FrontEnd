"use server";

import type { DocumentFormat } from "@/lib/adminEmployees/documentSettings";
import type { IEmployeeCanvases } from "@/lib/adminEmployees/documentCanvases";
import { apiRequest, pathId, runAction } from "@/lib/api";
import type { ActionResponse } from "@/lib/definitions";
import type { CanvasLayout, ICanvasFormat, ICanvasImage } from "@/lib/documentCanvas/interface";
import { uploadImageTo } from "@/lib/documentCanvas/upload";

// Formatos de RH diseñados en el lienzo (Empleados › Configuración › Formatos). Aparte de los de Ajustes: otra ruta,
// otro permiso y otras imágenes. La pestaña vuelve a pedir la lista después de cada cambio
const API = "/tenant/admin-employees/document-canvases";

export async function fetchEmployeeCanvases() {
  return runAction(() => apiRequest<IEmployeeCanvases>("GET", API));
}

export async function createEmployeeCanvas(type: DocumentFormat, body: { name: string; layout: CanvasLayout }) {
  return runAction(() => apiRequest<ICanvasFormat>("POST", API, { body: { type, ...body } }));
}

export async function updateEmployeeCanvas(id: string, body: { name?: string; layout?: CanvasLayout; active?: boolean }) {
  return runAction(() => apiRequest<ICanvasFormat>("PATCH", `${API}/${pathId(id)}`, { body: { ...body } }));
}

/** El que sale en los PDF; id null = el del sistema. */
export async function setDefaultEmployeeCanvas(type: DocumentFormat, id: string | null) {
  return runAction(() => apiRequest<unknown>("PUT", `${API}/default`, { body: { type, id } }));
}

// FormData con "image"
export async function uploadEmployeeCanvasImage(formData: FormData): Promise<ActionResponse<ICanvasImage>> {
  return uploadImageTo(`${API}/images`, formData);
}

/** Descarta una imagen subida que no quedó en ningún formato. */
export async function discardEmployeeCanvasImage(key: string) {
  return runAction(() => apiRequest<unknown>("DELETE", `${API}/images`, { body: { key } }));
}
