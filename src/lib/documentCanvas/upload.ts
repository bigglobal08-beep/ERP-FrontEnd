import { apiRequest, runAction } from "@/lib/api";
import type { ActionResponse } from "@/lib/definitions";
import type { ICanvasImage } from "./interface";

const IMAGE_TYPES = ["image/png", "image/jpeg"];
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

/** Sube la imagen de un diseño (FormData con "image") tal cual, en bytes. Solo servidor: lo usan las server actions. */
export async function uploadImageTo(path: string, formData: FormData): Promise<ActionResponse<ICanvasImage>> {
  const file = formData.get("image");
  if (!(file instanceof File) || !file.size) return { success: false, status: 400, message: "No llegó la imagen" };
  if (!IMAGE_TYPES.includes(file.type)) return { success: false, status: 415, message: "La imagen debe ser PNG o JPG" };
  if (file.size > MAX_IMAGE_BYTES) return { success: false, status: 413, message: "La imagen pesa más de 2 MB" };
  const data = await file.arrayBuffer();
  return runAction(() => apiRequest<ICanvasImage>("POST", path, { file: { data, contentType: file.type, name: file.name } }));
}
