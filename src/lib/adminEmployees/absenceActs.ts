// Actas de inasistencia (sección admin-employees-absence-acts). Misma forma que IAbsenceAct del back
import type { IEmployeeRef } from "./interface";

export const ABSENCE_ACT_STATUSES = ["pendingSignatures", "hearing", "concluded", "cancelled"] as const;
export type AbsenceActStatus = (typeof ABSENCE_ACT_STATUSES)[number];

export const ABSENCE_ACT_RESULTS = ["justified", "unjustified"] as const;
export type AbsenceActResult = (typeof ABSENCE_ACT_RESULTS)[number];

export type ActSignatureRole = "employee" | "leader" | "doh" | "witness";
export type AbsenceActAction =
  | "created"
  | "updated"
  | "signed"
  | "refused"
  | "refusalUndone"
  | "hearingStarted"
  | "proofUploaded"
  | "proofRemoved"
  | "determined"
  | "cancelled";

export interface IActFile {
  // Firmada, caduca en 1 hora
  url: string | null;
  contentType: string;
  size: number;
  originalName: string | null;
  uploadedAt: string;
}

export interface IActSignatureSlot {
  id: string;
  role: ActSignatureRole;
  // Testigo 1, 2...
  number: number;
  // "Trabajador", "Líder directo", "Recursos Humanos", "Testigo 2"
  label: string;
  // Trabajador y testigos
  assignedTo: IEmployeeRef | null;
  // Líder y RH: quiénes pueden firmar (solo mientras falta esa firma)
  candidates: IEmployeeRef[];
  signedBy: { id: string; employeeNumber: number; name: string; position: string | null } | null;
  signatureUrl: string | null;
  signedAt: string | null;
  // Solo el trabajador
  refused: boolean;
  done: boolean;
}

/** Casilla de firma de un acta o una penalización (misma forma; las de penalización no tienen número de testigo). */
export type SignatureSlotView = Omit<IActSignatureSlot, "role" | "number"> & { role: string };

export interface IAbsenceActFields {
  workplace: string;
  schedule: string;
  noticeText: string;
  workerStatement: string;
  workerDeclinedStatement: boolean;
}

type Actor = { userId: string | null; name: string };

export interface IAbsenceAct {
  id: string;
  absence: { id: string; date: string; status: string; justified: boolean } | null;
  employee: IEmployeeRef;
  department: { id: string; name: string } | null;
  absenceDate: string;
  employeeName: string;
  employeePosition: string | null;
  fields: IAbsenceActFields;
  signatures: IActSignatureSlot[];
  status: AbsenceActStatus;
  hearingHours: number;
  hearingStartedAt: string | null;
  hearingEndsAt: string | null;
  hearingEnded: boolean;
  // Nadie ha firmado: datos y testigos se pueden cambiar
  editable: boolean;
  proofFile: IActFile | null;
  determination: (Actor & { result: AbsenceActResult; proof: string | null; notes: string | null; at: string }) | null;
  hasDocument: boolean;
  cancellation: (Actor & { reason: string; at: string }) | null;
  history: (Actor & { action: AbsenceActAction; detail: string | null; at: string })[];
  createdBy: Actor;
  createdAt: string;
  updatedAt: string;
}

/** El acta vista desde el portal de un firmante: qué casilla le toca firmar ahora (null si ninguna). */
export interface IAbsenceActForPerson extends IAbsenceAct {
  canSign: { slotId: string; label: string } | null;
}

export interface IActProof {
  name: string;
  uses: number;
}

export interface AbsenceActInput {
  absenceId: string;
  witnessIds: string[];
  fields: Pick<IAbsenceActFields, "noticeText" | "workerStatement" | "workerDeclinedStatement">;
}

export interface AbsenceActUpdate {
  witnessIds?: string[];
  fields?: Partial<IAbsenceActFields>;
}

export interface ActSignInput {
  signerId?: string;
  secret: string;
  // PNG en base64 sin el prefijo data:image/png;base64,
  signature?: string;
}

export interface ActDeterminationInput {
  result: AbsenceActResult;
  proof: string | null;
  notes: string | null;
}

export const ABSENCE_ACT_STATUS: Record<AbsenceActStatus, { label: string; badge: string }> = {
  pendingSignatures: { label: "Pendiente de firmas", badge: "badge-warning" },
  hearing: { label: "En audiencia", badge: "badge-info" },
  concluded: { label: "Concluida", badge: "badge-success" },
  cancelled: { label: "Cancelada", badge: "badge-neutral" },
};

export const ABSENCE_ACT_RESULT_LABELS: Record<AbsenceActResult, string> = {
  justified: "Justificada",
  unjustified: "Injustificada",
};

export const ABSENCE_ACT_ACTION_LABELS: Record<AbsenceActAction, string> = {
  created: "Acta levantada",
  updated: "Acta editada",
  signed: "Firma",
  refused: "Se negó a firmar",
  refusalUndone: "Negativa quitada",
  hearingStarted: "Inicia la audiencia",
  proofUploaded: "Comprobante subido",
  proofRemoved: "Comprobante quitado",
  determined: "Determinación",
  cancelled: "Cancelada",
};

export const ACT_FIELD_LABELS: Record<keyof IAbsenceActFields, string> = {
  workplace: "Centro de trabajo y domicilio",
  schedule: "Horario",
  noticeText: "Aviso del trabajador",
  workerStatement: "Manifestación del trabajador",
  workerDeclinedStatement: "Se negó a declarar",
};

export const NOTICE_INFO = "Si dio aviso: a quién, por qué medio y qué manifestó";
export const WITNESSES_INFO = "Empleados activos, sin el trabajador. Cuántos lo dice Configuración → Actas";
export const NOT_EDITABLE_TEXT = "Ya firmó alguien: el acta ya no se puede cambiar. Si hay un error, cancélala y levanta otra";
export const PENDING_SLOT_TEXT = "Pendiente: puede firmar desde su portal";
export const NEED_PROOF_FILE_TEXT = "Sube primero el archivo del comprobante";
export const HEARING_NOT_ENDED_TEXT = "El plazo de audiencia no ha vencido";
export const JUSTIFY_BY_ACT_TEXT = "Se justifica con la determinación del acta";
export const GENERATED_EMPTY_TEXT = "Aquí aparecerán las actas y otros documentos que genere el sistema";

/** Abierta: todavía se firma o corre la audiencia. */
export const isOpenAct = (status: AbsenceActStatus) => status === "pendingSignatures" || status === "hearing";

/** "5 de 7" (firmadas o con la negativa asentada). */
export const signaturesText = (act: { signatures: { done: boolean }[] }) =>
  `${act.signatures.filter((slot) => slot.done).length} de ${act.signatures.length}`;

/** Lo que falta para que venza el plazo: "5 h 12 min", "3 min" o null si ya venció. */
export function remainingText(endsAt: string, now: number): string | null {
  const minutes = Math.ceil((Date.parse(endsAt) - now) / 60_000);
  if (minutes <= 0) return null;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}
