// Horas extras (incidencia con firmas, igual que Permisos y Vacaciones). Misma forma que IOvertime e
// IOvertimeValidationPreview del back. Doble/triple sugeridos, periodo y montos los calcula el back.
import type { IIncidenceHistoryEntry, IIncidencePerson, IncidenceStatus, ISignatureSlot, SignatureSlot } from "./permits";

export type OvertimeCapturedBy = "employee" | "leader";

export interface IOvertimePayPeriod {
  id: string;
  year: number;
  number: number;
  startDate: string;
  endDate: string;
  // El periodo de la fecha ya estaba cerrado: se pagan en el siguiente abierto
  extemporaneous: boolean;
}

export interface IOvertimeValidation {
  doubleHours: number;
  tripleHours: number;
  // Horas fuera del horario que registró el checador ese día
  checkerHours: number;
  suggested: { doubleHours: number; tripleHours: number };
  // Dinero: null en el portal o sin permiso de ver el salario diario
  dailyWage: number | null;
  hourlyRate: number | null;
  doubleRate: number | null;
  tripleRate: number | null;
  amount: number | null;
  validatedBy: { employeeId: string | null; name: string };
  at: string;
}

export interface IOvertime {
  id: string;
  employee: IIncidencePerson;
  department: { id: string; name: string } | null;
  // Día en que se hicieron (YYYY-MM-DD)
  date: string;
  hours: number;
  reason: string;
  capturedBy: OvertimeCapturedBy;
  status: IncidenceStatus;
  requesterIsLeader: boolean;
  // null = todavía no hay periodos generados para esa fecha
  payPeriod: IOvertimePayPeriod | null;
  // Total de la semana del empleado, incluidas estas
  weekHours: number;
  // Avisos de la LFT: no bloquean
  warnings: { overDailyLimit: boolean; overWeeklyTimes: boolean };
  validation: IOvertimeValidation | null;
  signatures: ISignatureSlot[];
  history: IIncidenceHistoryEntry[];
  // Lo que puede hacer quien consulta (en la vista de RH vienen en false/null)
  canSign: SignatureSlot | null;
  canReject: boolean;
  canDelete: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IOvertimeValidationPreview {
  checkerHours: number;
  suggested: { doubleHours: number; tripleHours: number };
  // null = se puede validar; si no, por qué
  problem: string | null;
}

/** Body de POST /tenant/me/overtime (employeeId null = son mías). */
export interface OvertimeRequestInput {
  employeeId: string | null;
  date: string;
  hours: number;
  reason: string;
  secret: string;
}

// Reglas del back (overtime.validator y helpers/overtime)
export const OVERTIME_MIN_HOURS = 0.5;
export const OVERTIME_MAX_HOURS = 16;
export const OVERTIME_PAST_DAYS = 62;
export const OVERTIME_FUTURE_DAYS = 31;
// Tope diario de la LFT: arriba de esto solo se avisa
export const LFT_DAILY_HOURS = 3;

export const HOURS_INFO = "En múltiplos de media hora";
export const LFT_DAILY_WARNING = "La LFT permite hasta 3 horas extras al día";
export const OVER_DAILY_TEXT = "Más de 3 horas en el día (LFT)";
export const OVER_WEEKLY_TEXT = "Más de 3 días con horas extras en la semana (LFT)";
export const SUGGESTED_INFO = "Sugerido por el sistema; puedes ajustarlo";
export const CAPTURED_BY_LEADER_TAG = "Te las capturó tu líder";

/** Botón de firmar según la casilla que le toca. */
export const OVERTIME_SIGN_LABEL: Record<SignatureSlot, string> = {
  employee: "Firmar mis horas extras",
  leader: "Autorizar",
  management: "Firmar como Dirección",
  doh: "Validar",
};

/** "1 h", "2.5 h". */
export const hoursText = (hours: number) => `${Number.isInteger(hours) ? hours : hours.toFixed(1)} h`;

/** "#3". */
export const periodText = (period: IOvertimePayPeriod) => `#${period.number}`;

/** Múltiplo de media hora (las horas llegan como número; se compara en medias horas para evitar decimales). */
export const isHalfHour = (hours: number) => Number.isInteger(hours * 2);

const money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
/** "$1,234.50" o "—". */
export const moneyText = (value: number | null) => (value == null ? "—" : money.format(value));
