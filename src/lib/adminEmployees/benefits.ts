// Bonos y vales (MUEVEN DINERO): vales de despensa, bono de asistencia perfecta y bonos fijos por periodo de nómina.
// Todo lo calcula el back; el front solo muestra los montos con formato de pesos.
import type { AttendanceBonusRule, PayFrequency, VoucherDiscountKind } from "./interface";
import type { PrepayrollSource } from "./prepayroll";

// ---- Configuración ----

/** Casillas "Qué descuenta" de los vales, en el orden del pedido. */
export const VOUCHER_DISCOUNT_OPTIONS: { key: VoucherDiscountKind; label: string }[] = [
  { key: "late", label: "Retardo (por hora)" },
  { key: "hourlyPermit", label: "Permiso por horas (por hora)" },
  { key: "absence", label: "Falta (por día)" },
  { key: "dayPermit", label: "Permiso por día (por día)" },
  { key: "disability", label: "Incapacidad (por día)" },
  { key: "penalty", label: "Día de castigo (por día)" },
  { key: "vacation", label: "Vacaciones (por día)" },
];

/** Casillas "Lo quita" del bono de asistencia. */
export const ATTENDANCE_BONUS_RULE_OPTIONS: { key: AttendanceBonusRule; label: string }[] = [
  { key: "absence", label: "Falta" },
  { key: "penalty", label: "Día de castigo" },
  { key: "late", label: "Retardo" },
  { key: "notEarly", label: "Entrada sin la anticipación del bono" },
  { key: "vacation", label: "Vacaciones" },
  { key: "disability", label: "Incapacidad" },
  { key: "permit", label: "Permiso por día" },
];

/** "Por catorcena": el monto de los vales es por periodo de nómina. */
export const PER_PERIOD_LABELS: Record<PayFrequency, string> = {
  weekly: "Por semana",
  biweekly: "Por catorcena",
  semimonthly: "Por quincena",
  monthly: "Por mes",
};

// ---- Bonos fijos (catálogo) ----

export interface IBenefitEmployee {
  id: string;
  employeeNumber: number;
  name: string;
  payrollKey: string | null;
}

export interface IFixedBonusAssignment {
  employeeId: string;
  // null si el empleado ya no se pudo leer
  employee: IBenefitEmployee | null;
  /** null = el monto del bono. */
  amount: number | null;
  location: string | null;
}

export interface IFixedBonus {
  id: string;
  name: string;
  /** Por periodo de nómina. */
  amount: number;
  requiresLocation: boolean;
  active: boolean;
  assignments: IFixedBonusAssignment[];
  createdAt: string;
  updatedAt: string;
}

export interface FixedBonusInput {
  name: string;
  amount: number;
  requiresLocation: boolean;
  active: boolean;
}

export interface FixedBonusAssignmentInput {
  employeeId: string;
  amount: number | null;
  location: string | null;
}

// ---- Reporte del periodo ----

export interface IVoucherDetail {
  key: string;
  source: PrepayrollSource;
  code: string;
  incidenceDate: string;
  payrollDate: string | null;
  unit: "day" | "hours";
  quantity: number;
  amount: number;
  /** De un periodo anterior: va en "Ajuste de periodos anteriores". */
  adjustment: boolean;
}

export interface IVoucherRow {
  employee: IBenefitEmployee;
  base: number;
  special: boolean;
  notCountedDays: number;
  notCountedAmount: number;
  discountDays: number;
  discountHours: number;
  discountAmount: number;
  adjustmentAmount: number;
  details: IVoucherDetail[];
  total: number;
}

export interface IAttendanceBonusReport {
  frequency: "monthly" | "period";
  from: string;
  to: string;
  /** "Noviembre 2026" o "Periodo 24". */
  label: string;
  /** false = todavía faltan días del rango. */
  complete: boolean;
  amount: number;
  rows: { employee: IBenefitEmployee; won: boolean; amount: number; reasons: string[] }[];
  winners: number;
  total: number;
}

export interface IFixedBonusReport {
  bonusId: string;
  name: string;
  requiresLocation: boolean;
  rows: { employee: IBenefitEmployee; location: string | null; amount: number }[];
  total: number;
}

/** Prima anual (vacacional): un renglón por quien cumple 1 año o más de antigüedad en el periodo. */
export interface IAnnualPremiumRow {
  employee: IBenefitEmployee;
  position: string | null;
  /** Ingreso o reingreso, desde donde cuenta la antigüedad. */
  hireDate: string;
  anniversaryDate: string;
  years: number;
  vacationDays: number;
  /** Baja posterior al aniversario. */
  terminationDate: string | null;
  /** El que tenía el día de su aniversario. */
  dailyWage: number | null;
  /** null = sin salario capturado, o moneyHidden. */
  amount: number | null;
}

export interface IAnnualPremiumReport {
  percent: number;
  rows: IAnnualPremiumRow[];
  /** Cuántos no tienen salario capturado. */
  missingWage: number;
  total: number | null;
  /** true = el usuario no ve salarios. */
  moneyHidden: boolean;
}

export interface IBenefits {
  period: { id: string; year: number; number: number; startDate: string; endDate: string; status: "open" | "closed" };
  /** true = prenómina cerrada: ya no cambia. */
  frozen: boolean;
  frozenAt: string | null;
  /** null = vales apagados en Configuración. */
  vouchers: null | { amount: number; dayDiscount: number; hourDiscount: number; rows: IVoucherRow[]; total: number };
  /** null = apagado, o mensual y en este periodo no termina ningún mes. */
  attendanceBonus: IAttendanceBonusReport | null;
  fixedBonuses: IFixedBonusReport[];
  /** null = periodo cerrado antes de que existiera la prima. undefined = el back todavía no la manda. */
  annualPremium?: IAnnualPremiumReport | null;
}

const money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
/** "$1,234.56". */
export const pesos = (value: number) => money.format(value);

/** "1 día", "3 días", "1.5 h". */
export const quantityText = (unit: "day" | "hours", quantity: number) => {
  const value = Math.round(quantity * 100) / 100;
  return unit === "hours" ? `${value} h` : `${value} ${value === 1 ? "día" : "días"}`;
};
