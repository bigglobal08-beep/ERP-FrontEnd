// Expediente del empleado (sección admin-employees-records) y su catálogo de tipos de documento
// (sección admin-employees-config). Misma forma que IEmployeeRecord del back.

import type { IconName } from "lucide-react/dynamic";

export interface IDocType {
  id: string;
  name: string;
  description: string | null;
  // Pide fecha de vencimiento
  expires: boolean;
  // false = archivado: no se puede agregar a un expediente
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DocTypeInput {
  name: string;
  description: string | null;
  expires: boolean;
  active: boolean;
}

export type EmployeeDocStatus = "missing" | "noExpiry" | "expired" | "expiring" | "valid";
export type EmployeeDocAction = "created" | "updated" | "uploaded" | "replaced" | "fileRemoved" | "deleted";

export interface IEmployeeDocFile {
  // Firmada, caduca en 1 hora
  url: string | null;
  contentType: string;
  size: number;
  originalName: string | null;
  uploadedAt: string;
}

export interface IEmployeeDoc {
  id: string;
  employeeId: string;
  type: { id: string; name: string; expires: boolean; active: boolean };
  // YYYY-MM-DD, solo en tipos que vencen
  expiresAt: string | null;
  notes: string | null;
  status: EmployeeDocStatus;
  // Negativo si ya venció; null si no aplica
  daysToExpire: number | null;
  file: IEmployeeDocFile | null;
  history: { action: EmployeeDocAction; fileName: string | null; userId: string | null; name: string; at: string }[];
  createdAt: string;
  updatedAt: string;
}

export type GeneratedDocSource = "absenceAct" | "penalty" | "certificate" | "deviceWaiver" | "deviceWaiverReturn";

/** Etiqueta e ícono de cada fuente de los documentos generados. */
export const GENERATED_DOC_SOURCES: Record<GeneratedDocSource, { label: string; icon: IconName }> = {
  absenceAct: { label: "Acta de inasistencia", icon: "file-text" },
  penalty: { label: "Penalización", icon: "gavel" },
  certificate: { label: "Constancia", icon: "file-text" },
  deviceWaiver: { label: "Responsiva de equipo (entrega)", icon: "monitor-smartphone" },
  deviceWaiverReturn: { label: "Responsiva de equipo (completa)", icon: "package-check" },
};

export const generatedSourceInfo = (type: string) =>
  Object.hasOwn(GENERATED_DOC_SOURCES, type) ? GENERATED_DOC_SOURCES[type as GeneratedDocSource] : null;

/** Documento que generó el sistema (ej. el PDF final de un acta). Solo lectura; no cuenta en el resumen. */
export interface IGeneratedDoc {
  id: string;
  // "Acta de inasistencia - falta del 07/12/2026 (injustificada)"
  title: string;
  // YYYY-MM-DD: día en que se generó (en el acta, el de la determinación)
  date: string;
  // id: el acta, la penalización, la constancia o la asignación del dispositivo
  source: { type: GeneratedDocSource | string; id: string };
  file: IEmployeeDocFile | null;
  createdBy: { userId: string | null; name: string };
  createdAt: string;
}

/** dataExtra.generated del expediente (vacío si no viene o no es una lista). */
export const generatedDocsOf = (extra: Record<string, unknown> | undefined): IGeneratedDoc[] =>
  Array.isArray(extra?.generated) ? (extra.generated as IGeneratedDoc[]) : [];

export type IEmployeeDocsSummary = Record<"total" | EmployeeDocStatus, number>;

export interface EmployeeDocInput {
  typeId: string;
  expiresAt: string | null;
  notes: string | null;
}

export type EmployeeDocUpdate = Partial<Pick<EmployeeDocInput, "expiresAt" | "notes">>;

/** Sección de permisos del expediente (vive dentro del empleado, sin submenú propio). */
export const RECORDS_PERMISSION = "admin-employees-records";

// Mismos topes que el back (helpers/employee-record)
export const EMPLOYEE_DOC_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
export const EMPLOYEE_DOC_ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp";
export const MAX_EMPLOYEE_DOC_BYTES = 10 * 1024 * 1024;
// Las URL de los archivos caducan en 1 hora: pasado este tiempo se vuelve a pedir la lista antes de abrir uno
export const DOC_URL_TTL_MS = 55 * 60 * 1000;

export const EXPIRES_INFO =
  "El expediente pide la fecha de vencimiento y marca el documento como por vencer desde el mayor aviso de Configuración → Expediente (30 días por defecto).";

// ---- Documentos por vencer (toda la empresa) ----

export type ExpiringDocStatus = "expired" | "expiring" | "noExpiry";

/** Documento con archivo de un tipo que vence, de un empleado activo. Misma forma que IExpiringDoc del back. */
export interface IExpiringDoc {
  id: string;
  type: { id: string; name: string };
  // YYYY-MM-DD
  expiresAt: string | null;
  status: ExpiringDocStatus;
  // Negativo = vencido
  daysToExpire: number | null;
  notes: string | null;
  // Quien subió el archivo vigente (a quien le llegan los avisos)
  uploadedBy: { userId: string | null; name: string; at: string } | null;
  // Último aviso enviado
  lastNotice: { days: number; at: string } | null;
  employee: {
    id: string;
    employeeNumber: number;
    name: string;
    department: { id: string; name: string } | null;
    branch: { id: string; name: string } | null;
  };
}

/** dataExtra.summary: conteo por estado con los filtros aplicados (sin el de status). */
export type IExpiringDocsSummary = Record<ExpiringDocStatus, number>;

export const EXPIRING_DOC_STATUSES: ExpiringDocStatus[] = ["expired", "expiring", "noExpiry"];

/** Filtros de la lista que también van al Excel. */
export const EXPIRING_DOCS_FILTERS = ["status", "departmentId", "branchId", "search"] as const;

/** Días de un aviso de vencimiento: "30 días", "1 día" o "El día que vence" (0). */
export const noticeDaysLabel = (days: number) => (days === 0 ? "El día que vence" : days === 1 ? "1 día" : `${days} días`);

/** Chip del estado: "Vence en 5 días", "Venció hace 3 días", "Vence hoy" o "Sin fecha". */
export function expiringDocBadge(doc: Pick<IExpiringDoc, "status" | "daysToExpire">): { label: string; badge: string } {
  const days = doc.daysToExpire ?? 0;
  if (doc.status === "noExpiry") return { label: "Sin fecha", badge: "badge-neutral" };
  if (doc.status === "expired" || days < 0) {
    return { label: -days === 1 ? "Venció hace 1 día" : `Venció hace ${-days} días`, badge: "badge-error" };
  }
  return { label: days === 0 ? "Vence hoy" : days === 1 ? "Vence en 1 día" : `Vence en ${days} días`, badge: "badge-warning" };
}

/** Badge del estado de un documento. */
export function docStatusBadge(doc: Pick<IEmployeeDoc, "status" | "daysToExpire">): { label: string; badge: string } {
  const days = doc.daysToExpire ?? 0;
  switch (doc.status) {
    case "missing":
      return { label: "Sin archivo", badge: "badge-neutral" };
    case "noExpiry":
      return { label: "Falta fecha de vencimiento", badge: "badge-warning" };
    case "expired":
      return { label: -days === 1 ? "Vencido hace 1 día" : `Vencido hace ${-days} días`, badge: "badge-error" };
    case "expiring":
      return { label: days <= 0 ? "Vence hoy" : days === 1 ? "Vence en 1 día" : `Vence en ${days} días`, badge: "badge-warning" };
    default:
      return { label: "Vigente", badge: "badge-success" };
  }
}

/** Texto de una entrada del historial. */
export function docHistoryText(entry: IEmployeeDoc["history"][number]): string {
  const file = entry.fileName ?? "el archivo";
  switch (entry.action) {
    case "created":
      return "Agregado al expediente";
    case "updated":
      return "Editado";
    case "uploaded":
      return `Subió ${file}`;
    case "replaced":
      return `Reemplazó por ${file}`;
    case "fileRemoved":
      return entry.fileName ? `Quitó el archivo ${entry.fileName}` : "Quitó el archivo";
    default:
      return "Sacado del expediente";
  }
}

/** Conteo por estado (el mismo que dataExtra.summary del back), para recalcularlo tras cada acción. */
export function docsSummary(docs: IEmployeeDoc[]): IEmployeeDocsSummary {
  const summary: IEmployeeDocsSummary = { total: docs.length, missing: 0, noExpiry: 0, expired: 0, expiring: 0, valid: 0 };
  for (const doc of docs) summary[doc.status] += 1;
  return summary;
}

/** "1.2 MB", "350 KB". */
export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
