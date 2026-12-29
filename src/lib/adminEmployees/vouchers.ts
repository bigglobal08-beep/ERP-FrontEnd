// Vales de despensa por periodo de nómina (MUEVEN DINERO). Todo llega calculado del back: aquí solo se muestra.
import type { IBenefitEmployee, IVoucherDetail } from "./benefits";

/** advance = todavía no pasaba al calcular; discounted = lo descuenta una incidencia; notCounted = no participaba. */
export type VoucherDayStatus = "paid" | "advance" | "discounted" | "notCounted";
export interface IVoucherDay {
  date: string;
  status: VoucherDayStatus;
}

export interface IVoucherRow {
  employee: IBenefitEmployee;
  /** null = sin capturar, o uidHidden. */
  voucherUid: string | null;
  /** Monto antes de descuentos. */
  base: number;
  special: boolean;
  /** Lo que vale cada día para este empleado. */
  dayAmount: number | null;
  /** null = periodo cerrado antes de que existiera el detalle por día. */
  days: IVoucherDay[] | null;
  notCountedDays: number;
  notCountedAmount: number;
  discountDays: number;
  discountHours: number;
  discountAmount: number;
  adjustmentAmount: number;
  details: IVoucherDetail[];
  total: number;
}

export interface IVoucherReport {
  /** day = valor por día × días laborables; period = monto fijo por periodo. */
  basis: "day" | "period";
  /** null en periodos cerrados antes del cálculo por día. */
  workdays: number | null;
  amount: number;
  dayDiscount: number;
  hourDiscount: number;
  /** true = quien consulta no puede ver el UID de vales en Empleados. */
  uidHidden: boolean;
  missingUid: number;
  total: number;
  rows: IVoucherRow[];
}

export interface IVouchersView {
  period: { id: string; year: number; number: number; startDate: string; endDate: string; status: "open" | "closed" };
  /** true = prenómina cerrada: ya no cambia. */
  frozen: boolean;
  frozenAt: string | null;
  /** null = vales apagados en Configuración. */
  vouchers: IVoucherReport | null;
}

const plain = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

/** Por nombre (sin importar acentos), número de empleado o UID. */
export function filterVoucherRows(rows: IVoucherRow[], search: string, onlyMissingUid: boolean): IVoucherRow[] {
  const text = plain(search);
  return rows.filter(
    ({ employee, voucherUid }) =>
      (!onlyMissingUid || !voucherUid) && (!text || [employee.name, String(employee.employeeNumber), voucherUid ?? ""].some((value) => plain(value).includes(text))),
  );
}
