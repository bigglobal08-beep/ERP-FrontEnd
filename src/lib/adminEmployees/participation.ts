import type { IReportsParticipation } from "./interface";

/**
 * Participación en reportes (admin-employees-participation): incluir o excluir de los cálculos (faltas automáticas,
 * prenómina, vales, bonos y reportes del checador) a varios empleados a la vez. No toca los datos de RH ni el checado.
 * Tipos como IParticipation.ts del back.
 */
export type ParticipationStatus = "participates" | "scheduled" | "excluded";
export const PARTICIPATION_STATUSES: ParticipationStatus[] = ["participates", "scheduled", "excluded"];

export const PARTICIPATION_STATUS_LABELS: Record<ParticipationStatus, string> = {
  participates: "Participa",
  scheduled: "Programado",
  excluded: "Excluido",
};

export interface IParticipationRow {
  id: string;
  employeeNumber: number;
  name: string;
  department: { id: string; name: string } | null;
  position: { id: string; name: string } | null;
  branchId: string | null;
  reportsParticipation: IReportsParticipation;
  status: ParticipationStatus;
}

/** dataExtra de la lista. summary: activos por estado, sin filtros. */
export interface IParticipationExtra {
  summary: Record<ParticipationStatus, number>;
  // Hoy de la empresa (YYYY-MM-DD)
  today: string;
  // Último día de la prenómina cerrada más reciente: incluir solo desde el día siguiente
  lastClosedEnd: string | null;
}

export interface IParticipationFilter {
  search?: string;
  departmentId?: string;
  positionId?: string;
  branchId?: string;
  status?: ParticipationStatus;
}

/** Cuerpo de apply: employeeIds o filter (uno de los dos), máximo 1000. since solo al incluir (sin fecha = hoy). */
export interface SetParticipationInput {
  employeeIds?: string[];
  filter?: IParticipationFilter;
  active: boolean;
  since?: string | null;
}

export interface IParticipationResult {
  updated: number;
  unchanged: number;
  reportsParticipation: IReportsParticipation;
}

/** Día siguiente de una fecha YYYY-MM-DD (sin zona horaria). */
export function nextDay(date: string): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + 1);
  return value.toISOString().slice(0, 10);
}

/** El resumen de dataExtra, con ceros si no llegó. */
export function participationExtra(extra: Record<string, unknown> | undefined): IParticipationExtra {
  const summary = (extra?.summary ?? {}) as Partial<Record<ParticipationStatus, number>>;
  return {
    summary: { participates: summary.participates ?? 0, scheduled: summary.scheduled ?? 0, excluded: summary.excluded ?? 0 },
    today: typeof extra?.today === "string" ? extra.today : "",
    lastClosedEnd: typeof extra?.lastClosedEnd === "string" ? extra.lastClosedEnd : null,
  };
}
