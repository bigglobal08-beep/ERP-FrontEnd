import type { FieldRestriction } from "@/lib/tenantAuth/interface";

/**
 * Salarios (admin-employees-wages): el salario diario de uno o varios empleados a la vez, con historial. Tipos como
 * IWage.ts del back. Nunca baja un salario y es todo o nada: si alguno se bloquea, no se aplica a nadie.
 */
export type WageMode = "set" | "percent" | "amount";
export type WageSource = "wages" | "record" | "create" | "import";
export type WageRowStatus = "change" | "same" | "decrease" | "noWage" | "tooHigh";

export const WAGE_SOURCES: WageSource[] = ["wages", "record", "create", "import"];
export const WAGE_REASON_MIN = 3;
export const WAGE_REASON_MAX = 300;
export const WAGE_MAX = 1_000_000;
export const WAGE_MAX_SELECTION = 1000;
// Estimación de la catorcena (no es el cálculo de nómina)
export const PAY_PERIOD_DAYS = 14;

export interface IWageRow {
  id: string;
  employeeNumber: number;
  name: string;
  department: { id: string; name: string } | null;
  position: { id: string; name: string } | null;
  branchId: string | null;
  dailyWage: number | null;
  lastChange: { at: string; reason: string | null; source: WageSource } | null;
}

export interface IWageFilter {
  search?: string;
  departmentId?: string;
  positionId?: string;
  branchId?: string;
}

/** Cuerpo de la vista previa y de aplicar: employeeIds o filter (uno de los dos), máximo 1000 empleados. */
export interface WageChangeInput {
  employeeIds?: string[];
  filter?: IWageFilter;
  mode: WageMode;
  value: number;
  reason: string;
}

export interface IWagePreviewRow {
  employee: { id: string; employeeNumber: number; name: string; department: string | null; position: string | null };
  before: number | null;
  after: number | null;
  difference: number | null;
  status: WageRowStatus;
}

export interface IWagePreview {
  mode: WageMode;
  value: number;
  reason: string;
  rows: IWagePreviewRow[];
  summary: {
    selected: number;
    changes: number;
    same: number;
    // Mayor que 0: no se puede aplicar
    blocked: number;
    // Suma diaria de los que cambian
    totalBefore: number;
    totalAfter: number;
    totalDifference: number;
  };
}

export interface IWageApplyResult {
  batchId: string;
  changed: number;
  same: number;
}

export interface IWageChange {
  id: string;
  employee: { id: string; employeeNumber: number; name: string } | null;
  before: number | null;
  after: number | null;
  difference: number | null;
  source: WageSource;
  // Solo desde Salarios
  reason: string | null;
  mode: WageMode | null;
  value: number | null;
  // Los cambios de una misma aplicación comparten batchId
  batchId: string | null;
  by: { id: string | null; name: string };
  at: string;
}

export const WAGE_SOURCE_LABELS: Record<WageSource, string> = {
  wages: "Salarios",
  record: "Expediente",
  create: "Alta",
  import: "Carga masiva",
};

export const WAGE_SOURCE_BADGE: Record<WageSource, string> = {
  wages: "badge-primary",
  record: "badge-info",
  create: "badge-success",
  import: "badge-neutral",
};

export const WAGE_MODE_OPTIONS: { value: WageMode; label: string }[] = [
  { value: "set", label: "Mismo salario para todos" },
  { value: "percent", label: "Subir un porcentaje" },
  { value: "amount", label: "Subir una cantidad" },
];

/** Estados que impiden aplicar, con su texto en la vista previa. */
export const WAGE_BLOCKED_LABELS: Partial<Record<WageRowStatus, string>> = {
  decrease: "Le bajaría: corrígelo en su expediente",
  noWage: "Sin salario capturado",
  tooHigh: "Pasa del máximo",
};
export const isBlockedStatus = (status: WageRowStatus) => status in WAGE_BLOCKED_LABELS;

const money = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const formatWage = (value: number) => money.format(value);

/** Diferencia con signo: +$25.00 / -$10.00. */
export const formatWageDifference = (value: number) =>
  `${value > 0 ? "+" : value < 0 ? "-" : ""}${money.format(Math.abs(value))}`;

/** Cómo se aplicó un cambio de Salarios (ej. "Subió 5%"). */
export function wageModeText(mode: WageMode | null, value: number | null): string | null {
  if (!mode || value == null) return null;
  if (mode === "percent") return `Subió ${value}%`;
  if (mode === "amount") return `Subió ${formatWage(value)} por día`;
  return `Salario de ${formatWage(value)}`;
}

/** El salario diario es un campo de Empleados: oculto = no ve Salarios; solo lectura = no lo cambia. */
export const wageFieldVisible = (restriction: FieldRestriction | undefined) => restriction !== "hidden";
export const wageFieldEditable = (restriction: FieldRestriction | undefined) => !restriction;
