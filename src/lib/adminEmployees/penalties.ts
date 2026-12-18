// Penalizaciones (sección admin-employees-penalties). Misma forma que IPenalty del back
import type { AbsenceActStatus, SignatureSlotView } from "./absenceActs";
import type { IEmployeeRef } from "./interface";
import { formatShortDate } from "./interface";

export const PENALTY_TYPES = ["absences", "lates"] as const;
export type PenaltyType = (typeof PENALTY_TYPES)[number];

export const PENALTY_STATUSES = ["pendingSignatures", "signed", "cancelled"] as const;
export type PenaltyStatus = (typeof PENALTY_STATUSES)[number];

export type PenaltyAction = "created" | "signed" | "refused" | "refusalUndone" | "completed" | "cancelled";

type Actor = { userId: string | null; name: string };

export type PenaltySlot = SignatureSlotView & { role: "employee" | "leader" | "doh" };

export interface IPenalty {
  id: string;
  employee: IEmployeeRef;
  department: { id: string; name: string } | null;
  employeeName: string;
  employeePosition: string | null;
  type: PenaltyType;
  absences: { id: string; date: string }[];
  lateDates: string[];
  latePeriod: { start: string; end: string } | null;
  // Días de castigo
  days: string[];
  reason: string;
  notes: string | null;
  signatures: PenaltySlot[];
  status: PenaltyStatus;
  signedAt: string | null;
  hasDocument: boolean;
  // La prenómina de algún día de castigo ya se cerró: ya no se cancela
  periodClosed: boolean;
  cancellation: (Actor & { reason: string; at: string }) | null;
  history: (Actor & { action: PenaltyAction; detail: string | null; at: string })[];
  createdBy: Actor;
  createdAt: string;
  updatedAt: string;
}

/** La penalización vista desde el portal de un firmante. */
export interface IPenaltyForPerson extends IPenalty {
  canSign: { slotId: string; label: string } | null;
}

export interface IAbsenceCandidate {
  employee: IEmployeeRef;
  absences: { id: string; date: string; act: { id: string; status: AbsenceActStatus } | null }[];
}

export interface ILateCandidate {
  employee: IEmployeeRef;
  period: { start: string; end: string };
  // Penalizaciones por retardos que ya lleva ese periodo
  penalties: number;
  // Retardos que pide la siguiente
  required: number;
  // Retardos sin penalizar
  dates: string[];
  ready: boolean;
  // Los primeros `required` (los más antiguos)
  suggested: string[];
}

export interface IPenaltyCandidates {
  absences: IAbsenceCandidate[];
  lates: ILateCandidate[];
}

export interface PenaltyInput {
  employeeId: string;
  type: PenaltyType;
  absenceIds?: string[];
  lateDates?: string[];
  days: string[];
  reason: string | null;
  notes: string | null;
}

export const PENALTY_STATUS: Record<PenaltyStatus, { label: string; badge: string }> = {
  pendingSignatures: { label: "Pendiente de firmas", badge: "badge-warning" },
  signed: { label: "Firmada", badge: "badge-success" },
  cancelled: { label: "Cancelada", badge: "badge-neutral" },
};

export const PENALTY_TYPE_LABELS: Record<PenaltyType, string> = {
  absences: "Por faltas",
  lates: "Por retardos",
};

export const PENALTY_ACTION_LABELS: Record<PenaltyAction, string> = {
  created: "Penalización creada",
  signed: "Firma",
  refused: "Se negó a firmar",
  refusalUndone: "Negativa quitada",
  completed: "Firmaron todos",
  cancelled: "Cancelada",
};

export const PENALIZED_TEXT = "La falta está en una penalización: para cambiarla, primero cancela la penalización";
export const CANCEL_PENALTY_TEXT = "Las faltas dejan de estar penalizadas, los días de castigo vuelven a ser normales y el PDF sale del expediente";
export const REASON_PLACEHOLDER = "Si lo dejas vacío se arma con las fechas";
export const DAYS_INFO = "Días que el empleado trabaja según su turno, de hoy en adelante, no festivos, con la prenómina abierta y sin falta, permiso, vacaciones ni incapacidad";

/** "07/12/2026, 08/12/2026". */
export const datesText = (dates: string[]) => dates.map(formatShortDate).join(", ");

/** "07/12/2026 – 31/03/2027". */
export const periodText = (period: { start: string; end: string }) => `${formatShortDate(period.start)} – ${formatShortDate(period.end)}`;

/** Faltas o retardos de la penalización, en fechas. */
export const penaltyDatesText = (penalty: Pick<IPenalty, "type" | "absences" | "lateDates">) =>
  datesText(penalty.type === "absences" ? penalty.absences.map((absence) => absence.date) : penalty.lateDates);

/** "N retardo(s)". */
export const latesText = (count: number) => `${count} ${count === 1 ? "retardo" : "retardos"}`;
