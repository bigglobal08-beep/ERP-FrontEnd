"use server";

import {
  MAX_NOTICE_IMAGE_BYTES,
  NOTICE_IMAGE_TYPES,
  type CheckerNoticeInput,
  type CheckerNoticeStatus,
  type ICheckerNotice,
} from "@/lib/adminEmployees/checkerNotices";
import { apiRequest, pathId, runAction } from "@/lib/api";
import type { ActionResponse } from "@/lib/definitions";

// Avisos del tablero (sección admin-employees-checker-notices). El back valida módulo y permisos.
// Ruta real en disco: el proxy reescribe /app hacia /tenant/app
const page = { path: "/tenant/app/admin-employees/checker-notices", type: "page" } as const;
const BASE = "/tenant/admin-employees/checker-notices";

/** dataExtra.summary con el conteo por estado. checkerId = los de ese checador y los de "todos". */
export async function fetchCheckerNotices(args: {
  page?: number;
  limit?: number;
  status?: CheckerNoticeStatus;
  checkerId?: string;
  search?: string;
}) {
  return runAction(() => apiRequest<ICheckerNotice[]>("GET", BASE, { query: args }));
}

export async function createCheckerNotice(data: CheckerNoticeInput) {
  return runAction(() => apiRequest<ICheckerNotice>("POST", BASE, { body: { ...data } }), page);
}

/** Solo lo que cambia; { active: false } = pausar. */
export async function updateCheckerNotice(id: string, data: Partial<CheckerNoticeInput>) {
  return runAction(() => apiRequest<ICheckerNotice>("PATCH", `${BASE}/${pathId(id)}`, { body: { ...data } }), page);
}

/** También borra su imagen. */
export async function deleteCheckerNotice(id: string) {
  return runAction(() => apiRequest<unknown>("DELETE", `${BASE}/${pathId(id)}`), page);
}

/** FormData con "image": va tal cual (bytes) con su Content-Type. JPG, PNG o WebP de máximo 2 MB. */
export async function uploadCheckerNoticeImage(id: string, formData: FormData): Promise<ActionResponse<ICheckerNotice>> {
  const file = formData.get("image");
  if (!(file instanceof File) || !file.size) return { success: false, status: 400, message: "No llegó la imagen" };
  if (!NOTICE_IMAGE_TYPES.includes(file.type))
    return { success: false, status: 415, message: "La imagen debe ser JPG, PNG o WebP" };
  if (file.size > MAX_NOTICE_IMAGE_BYTES) return { success: false, status: 413, message: "La imagen pesa más de 2 MB" };
  const data = await file.arrayBuffer();
  return runAction(
    () =>
      apiRequest<ICheckerNotice>("PUT", `${BASE}/${pathId(id)}/image`, {
        file: { data, contentType: file.type, name: file.name },
      }),
    page,
  );
}

export async function removeCheckerNoticeImage(id: string) {
  return runAction(() => apiRequest<ICheckerNotice>("DELETE", `${BASE}/${pathId(id)}/image`), page);
}
