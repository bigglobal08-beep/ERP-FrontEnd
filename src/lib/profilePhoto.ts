import type { ActionResponse } from "@/lib/definitions";

// Mismo tope que el back. La foto ya llega recortada desde el navegador (menos de 200 KB)
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const PHOTO_TYPES = ["image/png", "image/jpeg"];

/** Lo que responden guardar y quitar la foto; photoUrl caduca en 1 hora. */
export interface IProfilePhoto {
  photoUrl: string | null;
}

export type SavePhotoAction = (formData: FormData) => Promise<ActionResponse<IProfilePhoto>>;
export type RemovePhotoAction = () => Promise<ActionResponse<IProfilePhoto>>;

/** Saca "photo" del FormData para mandarla al back tal cual (bytes), o el error que se muestra. */
export async function readPhoto(
  formData: FormData,
): Promise<{ file: { data: ArrayBuffer; contentType: string } } | { error: { success: false; status: number; message: string } }> {
  const file = formData.get("photo");
  if (!(file instanceof File) || !file.size) return { error: { success: false, status: 400, message: "No llegó la foto" } };
  if (!PHOTO_TYPES.includes(file.type)) return { error: { success: false, status: 415, message: "La foto debe ser PNG o JPG" } };
  if (file.size > MAX_PHOTO_BYTES) return { error: { success: false, status: 413, message: "La foto pesa más de 2 MB" } };
  return { file: { data: await file.arrayBuffer(), contentType: file.type } };
}
