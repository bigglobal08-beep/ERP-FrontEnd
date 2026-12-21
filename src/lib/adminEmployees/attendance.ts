// Checadores (tablets), checadas por día y checadas sin conexión. Mismos campos que IChecker.ts e IAttendance.ts
// del back. Módulo normal (sin "use client" ni "use server"): lo usan las páginas, los componentes y la tablet.
import type { IEmployeeRef } from "./interface";

// ---- Checadores ----

/** Por ahora solo NIP; el rostro llega más adelante. */
export type CheckMethod = "nip";

/** paired = tablet activada; pending = código vigente sin capturar; unpaired = sin tablet ni código. */
export type CheckerStatus = "paired" | "pending" | "unpaired" | "archived";

export interface IChecker {
  id: string;
  name: string;
  description: string | null;
  branchId: string | null;
  branch: { id: string; name: string } | null;
  methods: CheckMethod[];
  active: boolean;
  status: CheckerStatus;
  activationExpiresAt: string | null;
  pairedAt: string | null;
  lastSeenAt: string | null;
  device: { label: string | null; userAgent: string | null } | null;
  // Zona con que trabaja: la de su sucursal o, si no tiene, la de la empresa (se edita en Sucursales).
  // Opcional por si el back aún no la manda
  timezone?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CheckerInput {
  name: string;
  description: string | null;
  branchId: string | null;
  methods: CheckMethod[];
}

/** Lo que la tablet sabe de sí misma (POST /tenant/checker/activate y GET /tenant/checker/me). */
export interface ICheckerSelf {
  id: string;
  name: string;
  branch: { id: string; name: string } | null;
  methods: CheckMethod[];
  company: { tenant: string; nameCompany: string };
  timezone: string;
  serverTime: string;
}

// ---- Checadas ----

export type CheckType = "entry" | "lunchOut" | "lunchIn" | "exit" | "unknown" | "unscheduled";
export type CheckStatus = "bonus" | "onTime" | "late" | "early" | "none";
/** checker = tablet; manual = la agregó RH; approved = checada sin conexión que RH validó. */
export type CheckSource = "checker" | "manual" | "approved";

export interface ICheckView {
  id: string;
  type: CheckType;
  status: CheckStatus;
  /** Minutos contra la hora del turno (negativo = antes). En lunchIn, minutos de más de comida. */
  minutesDifference: number;
  message: string;
  timestamp: string;
  receivedAt: string;
  source: CheckSource;
  checker: { id: string; name: string } | null;
  offline: boolean;
  lateSync: boolean;
  createdBy: string | null;
  note: string | null;
  voided: { at: string; by: string | null; reason: string } | null;
}

export interface IAttendanceSummary {
  entryStatus: CheckStatus | null;
  lateMinutes: number;
  lunchExcessMinutes: number;
  earlyExitMinutes: number;
  unknownChecks: number;
}

/** Un empleado en un día laboral. */
export interface IAttendanceDay {
  id: string;
  date: string;
  employee: IEmployeeRef;
  shiftId: string | null;
  // Zona con que se calculó el día (la de la sucursal del empleado en ese momento). Opcional por si el back aún
  // no la manda: sin ella, la de la empresa
  timezone?: string;
  checks: ICheckView[];
  summary: IAttendanceSummary;
  updatedAt: string;
}

// ---- Checadas sin conexión ----

export type PendingCheckReason = "tooLate" | "periodClosed" | "dayWithAbsence";
export type PendingCheckStatus = "pending" | "approved" | "rejected" | "autoApproved";

export interface IPendingCheck {
  id: string;
  employee: IEmployeeRef;
  employeeNumber: number;
  checker: { id: string; name: string } | null;
  timestamp: string;
  receivedAt: string;
  minutesLate: number;
  /** null en las autoApproved. */
  reason: PendingCheckReason | null;
  status: PendingCheckStatus;
  review: { userId: string | null; name: string; notes: string | null; at: string } | null;
  attendanceId: string | null;
}

/** Respuesta de POST /tenant/checker/checks. */
export interface ICheckResult {
  result: "registered" | "pending";
  employee: { employeeNumber: number; name: string };
  timestamp: string;
  check: { type: CheckType; status: CheckStatus; minutesDifference: number; message: string; date: string } | null;
  pending: { reason: PendingCheckReason; message: string } | null;
}

// ---- Etiquetas ----

export const CHECK_TYPE_LABELS: Record<CheckType, string> = {
  entry: "Entrada",
  lunchOut: "Salida a comer",
  lunchIn: "Regreso de comer",
  exit: "Salida",
  unknown: "Sin clasificar",
  unscheduled: "Fuera de turno",
};

/** Columnas de la lista: una por tipo esperado del día. */
export const DAY_COLUMNS: { type: CheckType; label: string }[] = [
  { type: "entry", label: "Entrada" },
  { type: "lunchOut", label: "Salida a comer" },
  { type: "lunchIn", label: "Regreso" },
  { type: "exit", label: "Salida" },
];

export type Tone = "success" | "info" | "error" | "warning" | "neutral";

/** Etiqueta y color del estado según el tipo. null = no lleva etiqueta. */
export function checkStatusLabel(check: Pick<ICheckView, "type" | "status" | "minutesDifference">): { label: string; tone: Tone } | null {
  const { type, status } = check;
  if (status === "none") return null;
  if (type === "entry") {
    if (status === "bonus") return { label: "Con bono", tone: "success" };
    if (status === "onTime") return { label: "Puntual", tone: "info" };
    if (status === "late") return { label: "Retardo", tone: "error" };
    return null;
  }
  if (type === "lunchOut" || type === "lunchIn") {
    if (status === "onTime") return { label: "A tiempo", tone: "success" };
    if (status === "early") return { label: "Antes", tone: "warning" };
    if (status === "late") {
      return type === "lunchIn" ? { label: `Tardío (+${Math.max(0, check.minutesDifference)} min)`, tone: "error" } : { label: "Tarde", tone: "error" };
    }
    return null;
  }
  if (type === "exit") {
    if (status === "onTime") return { label: "A tiempo", tone: "success" };
    if (status === "early") return { label: "Antes de tiempo", tone: "warning" };
  }
  return null;
}

export const TONE_BADGE: Record<Tone, string> = {
  success: "badge-success",
  info: "badge-info",
  error: "badge-error",
  warning: "badge-warning",
  neutral: "badge-neutral",
};

export const TONE_TEXT: Record<Tone, string> = {
  success: "text-success",
  info: "text-info",
  error: "text-error",
  warning: "text-warning",
  neutral: "text-base-content",
};

export const PENDING_REASON_LABELS: Record<PendingCheckReason, string> = {
  tooLate: "Llegó con más de 24 h de retraso",
  periodClosed: "La prenómina del periodo ya se cerró",
  dayWithAbsence: "El día tenía falta",
};

// Después de validar una checada o agregar una manual: si ese día tenía falta, el back la cancela sola
export const ABSENCE_CANCELLED_TOAST = "Si había falta ese día, se canceló.";

export const PENDING_STATUS_LABELS: Record<PendingCheckStatus, string> = {
  pending: "Por validar",
  approved: "Validadas",
  rejected: "Rechazadas",
  autoApproved: "Se validaron solas",
};

// ---- Fechas y horas en la zona de la empresa ----

/** Si llega una zona que el navegador no conoce, la del back por defecto. */
export const DEFAULT_TIMEZONE = "America/Mexico_City";

/** La zona dada si el navegador la conoce; si no, la del back por defecto. */
export const safeZone = (timeZone: string) => {
  try {
    new Intl.DateTimeFormat("es-MX", { timeZone });
    return timeZone;
  } catch {
    return DEFAULT_TIMEZONE;
  }
};

/** Hora (HH:mm, 24 h) de un instante en la zona dada. */
export const formatTimeIn = (value: string | Date, timeZone: string) =>
  new Intl.DateTimeFormat("es-MX", { timeZone: safeZone(timeZone), hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(value));

/** Fecha y hora cortas (DD/MM/AAAA HH:mm) en la zona dada. */
export const formatDateTimeIn = (value: string | Date, timeZone: string) =>
  new Intl.DateTimeFormat("es-MX", {
    timeZone: safeZone(timeZone),
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(value));

/** Hoy (AAAA-MM-DD) en la zona dada. */
export const todayIn = (timeZone: string, now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: safeZone(timeZone), year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

// Minutos de diferencia con UTC de la zona en ese instante (ej. -360 en Ciudad de México)
function offsetMinutes(timeZone: string, at: Date): number {
  const name = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" }).formatToParts(at).find((part) => part.type === "timeZoneName")?.value;
  const match = /GMT([+-])(\d{2}):?(\d{2})?/.exec(name ?? "");
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3] ?? 0);
  return match[1] === "-" ? -minutes : minutes;
}

/**
 * Fecha y hora de la empresa como ISO con su zona, ej. 2026-12-09T09:02:00-06:00. Se calcula con la zona de la
 * empresa, no con la del navegador: quien captura puede estar en otra ciudad.
 */
export function zonedIso(date: string, time: string, timeZone: string): string {
  const zone = safeZone(timeZone);
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const asUtc = Date.UTC(year, month - 1, day, hour, minute);
  // Dos pasos: el primero aproxima y el segundo corrige si justo cae en un cambio de horario
  const first = offsetMinutes(zone, new Date(asUtc));
  const offset = offsetMinutes(zone, new Date(asUtc - first * 60000));
  const sign = offset < 0 ? "-" : "+";
  const abs = Math.abs(offset);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date}T${pad(hour)}:${pad(minute)}:00${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

const relative = new Intl.RelativeTimeFormat("es-MX", { numeric: "auto", style: "short" });

/** "hace 3 min", "hace 2 h", "hace 5 días". */
export function relativeTime(value: string | Date, now = Date.now()): string {
  const seconds = Math.round((new Date(value).getTime() - now) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 60) return relative.format(seconds, "second");
  if (abs < 3600) return relative.format(Math.round(seconds / 60), "minute");
  if (abs < 86400) return relative.format(Math.round(seconds / 3600), "hour");
  return relative.format(Math.round(seconds / 86400), "day");
}
