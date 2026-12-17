// Incapacidades del IMSS (sección admin-employees-disabilities). Misma forma que IDisability del back. Solo RH, sin firmas
import type { IEmployeeRef } from "./interface";

export const DISABILITY_CATEGORIES = ["general", "workRisk", "maternity"] as const;
export type DisabilityCategory = (typeof DISABILITY_CATEGORIES)[number];

export const DISABILITY_SHEET_TYPES = ["initial", "subsequent", "relapse"] as const;
export type DisabilitySheetType = (typeof DISABILITY_SHEET_TYPES)[number];

export const DISABILITY_STATUSES = ["notice", "sheet", "accounting", "discharged"] as const;
export type DisabilityStatus = (typeof DISABILITY_STATUSES)[number];

export const DISABILITY_DOCUMENT_KINDS = ["st7Company", "st7Imss", "st2"] as const;
export type DisabilityDocumentKind = (typeof DISABILITY_DOCUMENT_KINDS)[number];

export type DisabilityAction =
  | "created"
  | "updated"
  | "sheetAdded"
  | "sheetUpdated"
  | "sheetRemoved"
  | "fileUploaded"
  | "fileRemoved"
  | "delivered"
  | "discharged"
  | "dischargeUndone"
  | "deleted";

export interface IStoredFileView {
  // Firmada, caduca en 1 hora
  url: string | null;
  contentType: string;
  size: number;
  originalName: string | null;
  uploadedAt: string;
}

export interface IDisabilityActor {
  userId: string | null;
  name: string;
}

export interface IDisabilitySheet {
  id: string;
  folio: string;
  type: DisabilitySheetType;
  // YYYY-MM-DD, incluidos
  from: string;
  to: string;
  days: number;
  file: IStoredFileView | null;
  deliveredAt: string | null;
  deliveredBy: IDisabilityActor | null;
  // Algún día ya está en una prenómina cerrada: no se cambian sus fechas ni se quita
  locked: boolean;
  createdAt: string;
}

export interface IDisability {
  id: string;
  employee: IEmployeeRef;
  department: { id: string; name: string } | null;
  category: DisabilityCategory;
  status: DisabilityStatus;
  notes: string | null;
  from: string;
  to: string;
  days: number;
  // En orden de fecha
  sheets: IDisabilitySheet[];
  documents: Record<DisabilityDocumentKind, IStoredFileView | null>;
  discharge: (IDisabilityActor & { date: string; notes: string | null; at: string }) | null;
  history: (IDisabilityActor & { action: DisabilityAction; detail: string | null; at: string })[];
  createdBy: IDisabilityActor;
  createdAt: string;
  updatedAt: string;
}

export interface DisabilitySheetInput {
  folio: string;
  type: DisabilitySheetType;
  from: string;
  to: string;
}

export interface DisabilityInput {
  employeeId: string;
  category: DisabilityCategory;
  notes: string | null;
  sheet: DisabilitySheetInput;
}

export interface DisabilityUpdate {
  category?: DisabilityCategory;
  notes?: string | null;
}

export interface DisabilityDischargeInput {
  date: string;
  notes: string | null;
}

export const DISABILITY_CATEGORY_LABELS: Record<DisabilityCategory, string> = {
  general: "Enfermedad general",
  workRisk: "Riesgo de trabajo",
  maternity: "Maternidad",
};

export const DISABILITY_SHEET_TYPE_LABELS: Record<DisabilitySheetType, string> = {
  initial: "Inicial",
  subsequent: "Subsecuente",
  relapse: "Recaída",
};

// Colores: amarillo pendiente (falta archivo), azul en proceso, verde entregada y gris cerrada (alta)
export const DISABILITY_STATUS: Record<DisabilityStatus, { label: string; badge: string }> = {
  notice: { label: "Aviso de incapacidad", badge: "badge-warning" },
  sheet: { label: "Posesión de hoja", badge: "badge-info" },
  accounting: { label: "Entregada a contabilidad", badge: "badge-success" },
  discharged: { label: "Alta", badge: "badge-neutral" },
};

export const DISABILITY_DOCUMENT_LABELS: Record<DisabilityDocumentKind, string> = {
  st7Company: "ST-7 de la empresa",
  st7Imss: "ST-7 sellado por el IMSS",
  st2: "ST-2 de alta",
};

export const DISABILITY_ACTION_LABELS: Record<DisabilityAction, string> = {
  created: "Registró",
  updated: "Editó",
  sheetAdded: "Agregó hoja",
  sheetUpdated: "Corrigió hoja",
  sheetRemoved: "Quitó hoja",
  fileUploaded: "Subió archivo",
  fileRemoved: "Quitó archivo",
  delivered: "Entregó a contabilidad",
  discharged: "Dio de alta",
  dischargeUndone: "Quitó el alta",
  deleted: "Eliminó",
};

export const toOptions = <T extends string>(labels: Record<T, string>) =>
  (Object.entries(labels) as [T, string][]).map(([value, label]) => ({ value, label }));

export const CATEGORY_INFO = "Enfermedad general, riesgo de trabajo o maternidad, como viene en la hoja del IMSS";
export const NOTES_INFO = "Ej. el padecimiento: fractura de brazo derecho";
export const FOLIO_INFO = "Folio CITT de la hoja del IMSS";
export const LOCKED_INFO = "Ya está en una prenómina cerrada";
export const REMOVE_FILE_TEXT = "Si ya estaba entregada a contabilidad, se quita la entrega";
export const REMOVE_SHEET_TEXT = "Sus días ya pasados vuelven a llevar falta";
export const DELETE_TEXT = "Sus días ya pasados vuelven a llevar falta y se borran sus archivos";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Días naturales de un rango (incluidos); null si falta una fecha o el rango está al revés. */
export function rangeDays(from: string | null | undefined, to: string | null | undefined): number | null {
  if (!from || !to || !DATE.test(from) || !DATE.test(to)) return null;
  const days = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
  return days > 0 ? days : null;
}

export const daysText = (days: number) => `${days} ${days === 1 ? "día" : "días"}`;
