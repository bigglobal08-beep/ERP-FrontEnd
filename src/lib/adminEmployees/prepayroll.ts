// Prenómina (admin-employees-prepayroll): vaciado de las incidencias de un periodo de nómina, un renglón por
// incidencia y por día. Las claves y los cálculos los pone el back; el front solo los muestra.
import type { IPayPeriod } from "./interface";

export const PREPAYROLL_SOURCES = [
  "late",
  "absence",
  "permit",
  "vacation",
  "holiday",
  "disability",
  "penalty",
  "overtime",
  "holidayWorked",
] as const;
export type PrepayrollSource = (typeof PREPAYROLL_SOURCES)[number];

export const PREPAYROLL_SOURCE_LABELS: Record<PrepayrollSource, string> = {
  late: "Retardo",
  absence: "Falta",
  permit: "Permiso",
  vacation: "Vacaciones",
  holiday: "Festivo a cuenta de vacaciones",
  disability: "Incapacidad",
  penalty: "Día de castigo",
  overtime: "Horas extras",
  holidayWorked: "Festivo laborado",
};

export const isPrepayrollSource = (value: string | undefined): value is PrepayrollSource =>
  !!value && (PREPAYROLL_SOURCES as readonly string[]).includes(value);

export type PrepayrollIssue = "missingDate" | "conflict";

export interface IPrepayrollPeriodRef {
  id: string;
  year: number;
  number: number;
}

/** Periodo del selector (GET ?year=): pendingLeft = pendientes de firma que quedaron fuera al cerrar (null si abierta). */
export type IPrepayrollPeriod = IPayPeriod & { pendingLeft?: number | null };

export interface IPrepayrollRow {
  /** Identifica el renglón; se manda tal cual al cambiar la fecha o pasarlo a otra prenómina. */
  key: string;
  source: PrepayrollSource;
  sourceId: string;
  employeeId: string;
  employee: {
    id: string;
    employeeNumber: number;
    name: string;
    payrollKey: string | null;
  };
  department: { id: string; name: string } | null;
  incidenceDate: string;
  payrollDate: string | null;
  code: string;
  hours: number;
  detail: string;
  pending: boolean;
  extemporaneous: boolean;
  originPeriod: IPrepayrollPeriodRef | null;
  dateChanged: boolean;
  /** Vacío en las cerradas. */
  issues: PrepayrollIssue[];
}

export interface IPrepayrollTransfer {
  key: string;
  employeeId: string;
  incidenceDate: string;
  code: string;
  payrollDate: string;
  toPeriod: IPrepayrollPeriodRef;
  by: { userId: string | null; name: string };
  at: string;
}

export interface IPrepayroll {
  period: IPrepayrollPeriodRef & {
    startDate: string;
    endDate: string;
    status: "open" | "closed";
  };
  /** Ya filtrados por la consulta. */
  rows: IPrepayrollRow[];
  /** De toda la prenómina, sin filtros. */
  summary: {
    rows: number;
    employees: number;
    pending: number;
    extemporaneous: number;
    missingDate: number;
    conflicts: number;
  };
  canClose: boolean;
  closedAt: string | null;
  closedBy: { userId: string | null; name: string } | null;
  transferred: IPrepayrollTransfer[];
}

export interface PrepayrollQuery {
  employeeId?: string;
  departmentId?: string;
  source?: PrepayrollSource;
  onlyIssues?: boolean;
  search?: string;
}

export const CANT_CLOSE_TEXT = "Resuelve los renglones sin fecha y los choques";
export const PAYROLL_DATE_INFO =
  "Puede ser de este periodo o de uno abierto posterior; la persona no puede tener otra incidencia ese día.";
export const TRANSFER_DATE_INFO = "Elige una fecha de una prenómina abierta; la persona no puede tener otra incidencia ese día.";
export const PENDING_DATE_TEXT = "Lleva fecha cuando se autorice";
export const PENDING_SIGN_TEXT = "Avisa a quien le falta firmar";

/** "Periodo 25 · 07/12/2026 – 20/12/2026". */
export const periodLabel = (period: { number: number; startDate: string; endDate: string }, format: (value: string) => string) =>
  `Periodo ${period.number} · ${format(period.startDate)} – ${format(period.endDate)}`;

/** Horas sin ceros de más: 1, 1.5, 0.25. */
export const prepayrollHours = (hours: number) => (hours ? String(Math.round(hours * 100) / 100) : "—");

/** Periodo que se abre: el de la URL si es de este año; si no, el actual; si no, el primero abierto; si no, el último. */
export function pickPeriod(periods: IPrepayrollPeriod[], requested: string | undefined) {
  return (
    periods.find((period) => period.id === requested) ??
    periods.find((period) => period.isCurrent) ??
    periods.find((period) => period.status === "open") ??
    periods.at(-1) ??
    null
  );
}
