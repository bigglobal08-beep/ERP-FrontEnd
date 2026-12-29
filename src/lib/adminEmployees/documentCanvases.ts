import type { ICanvasGroup } from "@/lib/documentCanvas/interface";

// Formatos de RH diseñados en el lienzo: GET /tenant/admin-employees/document-canvases
export interface IEmployeeCanvases {
  // Las ligas de los logos caducan en 1 hora
  brand: { color: string; logoUrl: string | null; secondaryLogoUrl: string | null };
  groups: ICanvasGroup[];
}

// Route handler que regresa el PDF de ejemplo con la sesión de la cookie
export const EMPLOYEE_CANVAS_PREVIEW_PATH = "/app/admin-employees/configSystem/canvas-preview";
