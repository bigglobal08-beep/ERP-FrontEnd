// Solo se importa desde server actions ("use server"): usa Buffer y recibe los archivos del CSD
import type { ActionResponse } from "@/lib/definitions";

// Un CSD pesa unos cuantos KB; el tope evita mandar archivos equivocados al back
const MAX_CSD_FILE_BYTES = 15 * 1024;

async function toBase64(file: FormDataEntryValue | null, label: string) {
  if (!(file instanceof File) || !file.size) throw new Error(`Falta ${label}`);
  if (file.size > MAX_CSD_FILE_BYTES) throw new Error(`${label} es demasiado grande para ser un CSD`);
  return Buffer.from(await file.arrayBuffer()).toString("base64");
}

export type CsdBody = { b64Cer: string; b64Key: string; password: string };

// Convierte el FormData del formulario (certificate, privateKey, keyPassword) al body que espera el back.
// Se usa solo en server actions: los archivos nunca se guardan, solo pasan al back y de ahí al proveedor
export async function csdBodyFromFormData(
  formData: FormData,
): Promise<{ body: CsdBody } | { error: ActionResponse<never> }> {
  try {
    return {
      body: {
        b64Cer: await toBase64(formData.get("certificate"), "el certificado (.cer)"),
        b64Key: await toBase64(formData.get("privateKey"), "la llave privada (.key)"),
        password: String(formData.get("keyPassword") ?? ""),
      },
    };
  } catch (error) {
    return {
      error: {
        success: false,
        status: 400,
        message: error instanceof Error ? error.message : "Archivos no válidos",
      },
    };
  }
}
