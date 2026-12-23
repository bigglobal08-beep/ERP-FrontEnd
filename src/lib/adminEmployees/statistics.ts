/**
 * Estadísticas: panel de la empresa (GET /tenant/admin-employees/statistics) y las personales del portal
 * (GET /tenant/me/statistics). Solo totales, nunca nombres. Misma forma que IStatistics del back.
 */

export const INCIDENCE_KEYS = [
  "permits",
  "vacations",
  "disabilities",
  "overtime",
  "penalties",
  "justifiedAbsences",
  "unjustifiedAbsences",
] as const;
export type IncidenceKey = (typeof INCIDENCE_KEYS)[number];

export const INCIDENCE_LABELS: Record<IncidenceKey, string> = {
  permits: "Permisos",
  vacations: "Vacaciones",
  disabilities: "Incapacidades",
  overtime: "Horas extras",
  penalties: "Penalizaciones",
  justifiedAbsences: "Faltas justificadas",
  unjustifiedAbsences: "Faltas injustificadas",
};

/** count = incidencias (una de varios días cuenta una vez); days = días que abarcan. */
export type IIncidenceTotals = Record<IncidenceKey, { count: number; days: number }>;

export interface IAttendanceTotals {
  daysWorked: number;
  absences: number;
  // Porcentajes ya calculados (96.4). null = sin días que contar: se muestra "—", nunca 0
  attendanceRate: number | null;
  lates: number;
  lateMinutes: number;
  lateRate: number | null;
  lunchExcessTimes: number;
  lunchExcessMinutes: number;
}

export const TERMINATION_KEYS = ["resignation", "dismissal", "contractEnd", "other"] as const;
export type TerminationKey = (typeof TERMINATION_KEYS)[number];
export const TERMINATION_LABELS: Record<TerminationKey, string> = {
  resignation: "Renuncia",
  dismissal: "Despido",
  contractEnd: "Fin de contrato",
  other: "Otro",
};

export interface IStatisticsMonth {
  // 1 a 12
  month: number;
  // Todavía no empieza: no se dibuja
  future: boolean;
  attendance: IAttendanceTotals;
  incidences: IIncidenceTotals;
  hires: number;
  terminations: number;
  headcount: number | null;
}

export interface ILunchExcessPeriod {
  id: string;
  number: number;
  startDate: string;
  endDate: string;
  minutes: number;
  times: number;
  employees: number;
}

export interface IStatisticsDepartment {
  // null = "Sin departamento"
  id: string | null;
  name: string;
  headcount: number;
  terminations: number;
  attendance: IAttendanceTotals;
  incidences: IIncidenceTotals;
}

export interface IStatistics {
  year: number;
  // null = el año todavía no empieza
  range: { from: string; to: string } | null;
  summary: {
    attendance: IAttendanceTotals;
    incidences: IIncidenceTotals;
    headcount: number;
    hires: number;
    terminations: number;
    turnoverRate: number | null;
    terminationsByType: Record<TerminationKey, number>;
  };
  months: IStatisticsMonth[];
  lunchExcessByPeriod: ILunchExcessPeriod[];
  byDepartment: IStatisticsDepartment[];
}

export interface IStatisticsFilters {
  year?: number;
  departmentId?: string;
  branchId?: string;
}

export interface IPersonalTotals {
  from: string;
  to: string;
  attendance: IAttendanceTotals;
  incidences: IIncidenceTotals;
}

export interface IMyStatistics {
  year: number;
  // false = hoy no participa en los cálculos o no tiene horario
  counted: boolean;
  yearTotals: IPersonalTotals;
  period: (IPersonalTotals & { id: string; number: number; endDate: string }) | null;
}

export const MONTHS_SHORT = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
export const MONTHS_LONG = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];
/** Trimestres (0 a 3). */
export const QUARTER_LABELS = ["Ene–Mar", "Abr–Jun", "Jul–Sep", "Oct–Dic"];

/**
 * Trimestre (0 a 3) de un periodo de nómina según su primer día. Se lee del texto, sin Date, para no recorrer el día.
 * El primer periodo puede empezar en diciembre del año anterior: va en el primer trimestre.
 */
export function quarterOfPeriod(startDate: string, year: number): number {
  const startYear = Number(startDate.slice(0, 4));
  if (startYear < year) return 0;
  if (startYear > year) return 3;
  return Math.floor((Number(startDate.slice(5, 7)) - 1) / 3);
}

const number = new Intl.NumberFormat("es-MX", { maximumFractionDigits: 1 });
export const formatNumber = (value: number) => number.format(value);
export const formatPercent = (value: number | null) => (value === null ? "—" : `${number.format(value)} %`);
export const formatMinutes = (value: number) => `${number.format(value)} min`;
