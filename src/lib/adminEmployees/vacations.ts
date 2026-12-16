// Vacaciones (incidencia con firmas, igual que Permisos). Misma forma que IVacation, IVacationBalance e
// IVacationPreview del back. Los días, el regreso y el saldo los calcula el back: aquí no se calculan.
import type { IIncidenceHistoryEntry, IIncidencePerson, IncidenceStatus, ISignatureSlot } from "./permits";

export interface IVacation {
  id: string;
  employee: IIncidencePerson;
  department: { id: string; name: string } | null;
  // YYYY-MM-DD
  startDate: string;
  endDate: string;
  // Primer día laboral después del último
  returnDate: string;
  // Días que cuentan (laborales del turno, sin festivos)
  days: number;
  dates: string[];
  // De esos, cuántos salieron adelantados del siguiente aniversario
  advanceDays: number;
  reason: string | null;
  status: IncidenceStatus;
  requesterIsLeader: boolean;
  // Confirmación de disfrute: la imagen de la firma caduca en 1 hora
  enjoyment: { at: string; signatureUrl: string | null } | null;
  // La empresa pide confirmación y todavía no la tiene
  enjoymentPending: boolean;
  // Quien consulta es quien las pidió y ya puede confirmar que las disfrutó
  canConfirmEnjoyment: boolean;
  signatures: ISignatureSlot[];
  history: IIncidenceHistoryEntry[];
  // Lo que puede hacer quien consulta (en la vista de RH vienen en false/null)
  canSign: "leader" | "doh" | null;
  canReject: boolean;
  canDelete: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IVacationPeriod {
  // 1 = primer aniversario
  number: number;
  earnedOn: string;
  until: string;
  days: number;
  taken: number;
  remaining: number;
  // Ya se cumplió el aniversario
  earned: boolean;
}

export type VacationMovementKind = "vacation" | "holiday" | "adjustment";

export interface IVacationMovement {
  kind: VacationMovementKind;
  // Id de la vacación, del festivo o del ajuste
  refId: string;
  date: string;
  label: string;
  // Días descontados (un ajuste puede ser negativo)
  days: number;
  advanceDays: number;
  // Festivo a cuenta de vacaciones que no se descontó
  courtesy: boolean;
  status: IncidenceStatus | null;
}

export interface IVacationBalance {
  employee: IIncidencePerson;
  seniorityFrom: string;
  yearsOfService: number;
  available: number;
  advanced: number;
  // null = sin tope; 0 = no se permite o ya usó el tope
  advanceAvailable: number | null;
  next: { number: number; earnedOn: string; days: number };
  periods: IVacationPeriod[];
  movements: IVacationMovement[];
}

export interface IVacationPreview {
  startDate: string;
  endDate: string;
  returnDate: string;
  days: number;
  dates: string[];
  available: number;
  advanceDays: number;
  // null = sí se puede pedir; si no, por qué
  problem: string | null;
}

/** Body de POST /tenant/me/vacations (secret = NIP o contraseña). */
export interface VacationRequestInput {
  startDate: string;
  endDate: string;
  reason: string | null;
  secret: string;
}

/** Body de POST /tenant/admin-employees/vacations/adjustments. */
export interface VacationAdjustmentInput {
  employeeId: string;
  periodNumber: number;
  days: number;
  reason: string;
}

// Tope de los ajustes de RH (validador del back)
export const ADJUSTMENT_MAX_DAYS = 60;

export const ADJUSTMENT_DAYS_INFO = "Positivo descuenta días; negativo los regresa";
export const DELETE_VACATION_TEXT = "Los días regresan al saldo y, si ya pasaron, vuelven a llevar falta.";
export const ENJOYMENT_PENDING_TEXT = "Falta que el empleado confirme que las disfrutó";

const dayMonth = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;
/** dd/MM/yyyy */
export const fullDate = (date: string) => `${dayMonth(date)}/${date.slice(0, 4)}`;

/** "15/12/2026" o "15/12 al 19/12/2026". */
export function vacationWhen(vacation: Pick<IVacation, "startDate" | "endDate">): string {
  if (vacation.startDate === vacation.endDate) return fullDate(vacation.startDate);
  // Mismo año: el año solo al final
  const start = vacation.startDate.slice(0, 4) === vacation.endDate.slice(0, 4) ? dayMonth(vacation.startDate) : fullDate(vacation.startDate);
  return `${start} al ${fullDate(vacation.endDate)}`;
}

/** "1 día" o "5 días". */
export const daysText = (days: number) => `${days} ${Math.abs(days) === 1 ? "día" : "días"}`;
