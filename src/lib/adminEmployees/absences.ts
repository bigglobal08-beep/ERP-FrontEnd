// Faltas (sección admin-employees-absences). Misma forma que IAbsence e IAbsenceRun del back.
import type { AbsenceActStatus } from "./absenceActs";
import type { PenaltyStatus } from "./penalties";

export type AbsenceStatus = "active" | "cancelled";
// check = se registró una checada de ese día; manual = RH la canceló; incidence = un permiso autorizado cubre ese día
export type AbsenceCancelCause = "check" | "manual" | "incidence";
export type AbsenceAction = "created" | "justified" | "unjustified" | "cancelled" | "restored" | "reactivated";

// userId null = el sistema
export interface IAbsenceActor {
  userId: string | null;
  name: string;
}

export interface IAbsenceShiftDay {
  day: string;
  works: boolean;
  start: string | null;
  end: string | null;
  lunch: { start: string; end: string } | null;
}

export interface IAbsence {
  id: string;
  // YYYY-MM-DD
  date: string;
  employee: { id: string; employeeNumber: number; name: string };
  shiftDay: IAbsenceShiftDay | null;
  status: AbsenceStatus;
  justified: boolean;
  // Clave de prenómina que le toca (ej. 1FINJ o 1PSS)
  prepayrollCode: string;
  justification: (IAbsenceActor & { reason: string; at: string }) | null;
  cancellation: (IAbsenceActor & { cause: AbsenceCancelCause; reason: string; at: string }) | null;
  history: (IAbsenceActor & { action: AbsenceAction; reason: string | null; at: string })[];
  // Prenómina del periodo cerrada: ya no cambia
  periodClosed: boolean;
  // Acta de inasistencia viva (no cancelada). Abierta: la falta se justifica con su determinación (opcional mientras el back no la mande)
  act?: { id: string; status: AbsenceActStatus } | null;
  // Penalización viva que la incluye: no se justifica ni se cancela hasta cancelar la penalización
  penalty?: { id: string; status: PenaltyStatus } | null;
  createdAt: string;
  updatedAt: string;
}

export type AbsenceDaySkip = "notWorkday" | "holiday" | "periodClosed";

export interface IAbsenceRun {
  id: string;
  // Día procesado
  date: string;
  status: "running" | "done" | "failed";
  trigger: "cron" | "manual";
  by: IAbsenceActor;
  // Cuántas veces se procesó ese día
  runs: number;
  summary: {
    daySkip: AbsenceDaySkip | null;
    employees: number;
    created: number;
    reactivated: number;
    cancelled: number;
    existing: number;
    // permit, vacation y disability: un permiso, vacaciones o una incapacidad cubrían ese día (opcionales mientras el back no los mande).
    // holidayReplacement: descansan ese día en lugar de un festivo que trabajaron
    skipped: {
      checked: number;
      restDay: number;
      notParticipating: number;
      permit?: number;
      vacation?: number;
      disability?: number;
      penalty?: number;
      certificate?: number;
      holidayReplacement?: number;
    };
  } | null;
  error: string | null;
  startedAt: string;
  finishedAt: string | null;
}

// Filtro de estado de la pantalla: "active" es el de por defecto; "all" no manda status
export type AbsenceStatusFilter = AbsenceStatus | "all";
export const ABSENCE_STATUS_FILTERS: { value: AbsenceStatusFilter; label: string }[] = [
  { value: "active", label: "Activas" },
  { value: "cancelled", label: "Canceladas" },
  { value: "all", label: "Todas" },
];

export type AbsenceJustifiedFilter = "" | "true" | "false";
export const ABSENCE_JUSTIFIED_FILTERS: { value: AbsenceJustifiedFilter; label: string }[] = [
  { value: "", label: "Justificación: todas" },
  { value: "true", label: "Justificadas" },
  { value: "false", label: "Injustificadas" },
];

export const ABSENCE_ACTION_LABELS: Record<AbsenceAction, string> = {
  created: "Generada",
  justified: "Justificada",
  unjustified: "Marcada injustificada",
  cancelled: "Cancelada",
  restored: "Restaurada",
  // El motivo dice por qué: se anuló la checada o ese día ya no lo cubre un permiso
  reactivated: "Reactivada",
};

export const CANCEL_CAUSE_LABELS: Record<AbsenceCancelCause, string> = {
  check: "Por checada",
  manual: "Por RH",
  incidence: "Por permiso",
};

export const DAY_SKIP_LABELS: Record<AbsenceDaySkip, string> = {
  notWorkday: "No genera faltas (día no laborable)",
  // Si alguien lo trabaja, el día sí se procesa, solo para esas personas
  holiday: "Festivo (nadie lo trabaja)",
  periodClosed: "Prenómina cerrada",
};

export const RUN_STATUS: Record<IAbsenceRun["status"], { label: string; badge: string }> = {
  done: { label: "Listo", badge: "badge-success" },
  running: { label: "Procesando", badge: "badge-info" },
  failed: { label: "Falló", badge: "badge-error" },
};

export const ABSENCES_INFO =
  "Se generan solas cada día con el día anterior, a la hora de Configuración > Faltas, para quien tenía turno y no checó. Sin turno asignado no hay faltas.";
export const PERIOD_CLOSED_TEXT = "La prenómina de ese periodo ya se cerró";
export const CHECK_CANCEL_TEXT = "Se canceló porque hay una checada de ese día. Si la checada no corresponde, anúlala en Checadas y procesa el día.";
export const RUN_DAY_TEXT =
  "Revisa ese día otra vez: crea las faltas que falten y reactiva las que se cancelaron por una checada que después se anuló. No duplica ni toca las faltas que RH ya justificó o canceló.";
export const PERMIT_CANCEL_TEXT = "Se canceló porque un permiso autorizado cubre ese día. Si el permiso no corresponde, elimínalo en Permisos.";
// Rango máximo del filtro y del botón "Procesar un día" (igual que el back)
export const ABSENCE_MAX_DAYS = 62;

/** Tipo de la falta para su badge: cancelada (con su causa), justificada o injustificada. */
export function absenceKind(absence: Pick<IAbsence, "status" | "justified" | "cancellation">): { label: string; badge: string } {
  if (absence.status === "cancelled") {
    const cause = absence.cancellation ? ` · ${CANCEL_CAUSE_LABELS[absence.cancellation.cause]}` : "";
    return { label: `Cancelada${cause}`, badge: "badge-neutral" };
  }
  return absence.justified ? { label: "Justificada", badge: "badge-warning" } : { label: "Injustificada", badge: "badge-error" };
}

/** "09:00–18:00" o "—" sin turno ese día. */
export const shiftText = (shiftDay: IAbsenceShiftDay | null) => (shiftDay?.start && shiftDay.end ? `${shiftDay.start}–${shiftDay.end}` : "—");

/** Resultado de un día procesado, como lo pide la bitácora. */
export function runResultText(run: IAbsenceRun): string {
  const summary = run.summary;
  if (!summary) return "—";
  if (summary.daySkip) return DAY_SKIP_LABELS[summary.daySkip];
  const parts = [`${summary.created} nuevas`, `${summary.skipped.checked} checaron`, `${summary.skipped.restDay} descanso`];
  if (summary.reactivated > 0) parts.push(`${summary.reactivated} reactivadas`);
  if (summary.cancelled > 0) parts.push(`${summary.cancelled} canceladas`);
  if ((summary.skipped.permit ?? 0) > 0) parts.push(`${summary.skipped.permit} con permiso`);
  if ((summary.skipped.vacation ?? 0) > 0) parts.push(`${summary.skipped.vacation} con vacaciones`);
  if ((summary.skipped.disability ?? 0) > 0) parts.push(`${summary.skipped.disability} con incapacidad`);
  if ((summary.skipped.penalty ?? 0) > 0) parts.push(`${summary.skipped.penalty} ${summary.skipped.penalty === 1 ? "día" : "días"} de castigo`);
  if ((summary.skipped.certificate ?? 0) > 0) {
    parts.push(`${summary.skipped.certificate} ${summary.skipped.certificate === 1 ? "día" : "días"} de suspensión`);
  }
  if ((summary.skipped.holidayReplacement ?? 0) > 0) parts.push(`${summary.skipped.holidayReplacement} con día de descanso por festivo`);
  return parts.join(" · ");
}

/** Suma días a una fecha de negocio (YYYY-MM-DD), sin zona horaria. */
export function addBusinessDays(date: string, days: number): string {
  const value = new Date(`${date.slice(0, 10)}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
