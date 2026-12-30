import { z } from "zod";
import {
  ATTENDANCE_BONUS_RULES,
  DEPARTMENT_ROLES,
  INCIDENCE_TYPES,
  VOUCHER_DISCOUNT_KINDS,
  WEEK_DAYS,
  type IncidenceType,
  type HolidayInput,
  type HolidayWorkerInput,
  type IEmployeeSettingsSections,
  type IHoliday,
  type IPermissionType,
  type IShift,
  type IShiftDayInput,
  type PermissionTypeInput,
  type ShiftInput,
} from "@/lib/adminEmployees/interface";

// Mismas reglas que el validador del back (employee-settings.validator.ts)

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

const int = (min: number, max: number) =>
  z
    .number({ error: "Captura un número" })
    .int("Debe ser un número entero")
    .min(min, `Mínimo ${min}`)
    .max(max, `Máximo ${max}`);

const time = (message = "La hora debe ir como HH:mm (ej. 09:00)") => z.string().regex(TIME, message);

/** Fecha de calendario YYYY-MM-DD que exista (no 2026-02-30). */
export const isBusinessDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

const weekDay = z.enum(WEEK_DAYS);

const prepayrollCode = z
  .string()
  .trim()
  .transform((value) => value.toUpperCase())
  .pipe(z.string().min(1, "Captura la clave").max(10, "Máximo 10 caracteres"));

// ---- Secciones de las reglas: cada una es el formulario de su pestaña ----

export const generalSchema = z.object({
  timezone: z.string().trim().min(1, "Elige la zona horaria"),
  weekStartsOn: weekDay,
});

export const payrollSchema = z.object({
  frequency: z.enum(["weekly", "biweekly", "semimonthly", "monthly"]),
  yearRule: z.enum(["calendarYear", "continuous"]),
  // Vacío = el inicio de semana igual o anterior al 1 de enero
  anchorDate: z
    .string()
    .nullable()
    .refine((value) => !value || isBusinessDate(value), "La fecha no existe"),
});

export const attendanceSchema = z.object({
  bonusEarlyMinutes: int(0, 120),
  lateToleranceMinutes: int(0, 120),
  checkLunch: z.boolean(),
  windows: z.object({
    entryMinutes: int(0, 240),
    exitBeforeMinutes: int(0, 240),
    exitAfterMinutes: int(0, 240),
    lunchMinutes: int(0, 240),
    permissionMinutes: int(0, 240),
  }),
});

export const absencesSchema = z.object({
  runAt: time(),
  workdays: z.array(weekDay),
});

export const vacationsSchema = z
  .object({
    table: z
      .array(z.object({ fromYear: int(1, 60), days: int(1, 365) }))
      .min(1, "La tabla lleva al menos un renglón")
      .max(60, "Máximo 60 renglones"),
    pendingCutoffDays: int(0, 31),
    requireEnjoymentConfirmation: z.boolean(),
    advances: z.object({ enabled: z.boolean(), maxDays: z.number().nullable() }),
  })
  .superRefine((value, ctx) => {
    if (value.table.length && Math.min(...value.table.map((row) => row.fromYear)) !== 1) {
      ctx.addIssue({ code: "custom", path: ["table"], message: "La tabla debe empezar en el año 1" });
    }
    const seen = new Set<number>();
    value.table.forEach((row, index) => {
      if (seen.has(row.fromYear)) {
        ctx.addIssue({ code: "custom", path: ["table", index, "fromYear"], message: "Ese año ya está en la tabla" });
      }
      seen.add(row.fromYear);
    });
    const { enabled, maxDays } = value.advances;
    if (enabled && (maxDays == null || !Number.isInteger(maxDays) || maxDays < 1 || maxDays > 365)) {
      ctx.addIssue({ code: "custom", path: ["advances", "maxDays"], message: "Captura un número entero de 1 a 365" });
    }
  });

export const overtimeSchema = z.object({
  requireManagementSignature: z.boolean(),
  weekStartsOn: weekDay,
});

export const prepayrollSchema = z.object({
  codes: z.object({
    late: prepayrollCode,
    hourlyPermission: prepayrollCode,
    unjustifiedAbsence: prepayrollCode,
    justifiedAbsence: prepayrollCode,
    penalty: prepayrollCode,
    vacation: prepayrollCode,
    overtime: prepayrollCode,
    holidayWorked: prepayrollCode,
  }),
  hoursPerDay: z.number({ error: "Captura un número" }).min(1, "Mínimo 1").max(24, "Máximo 24"),
  halfHourUpToMinutes: int(1, 59),
  exportFormat: z.literal("nomipaq"),
});

export const actsSchema = z.object({
  witnesses: int(0, 10),
  hearingHours: int(1, 720),
});

export const penaltiesSchema = z.object({
  days: int(1, 30),
  lates: z.object({
    count: int(1, 30),
    periodMonths: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(6), z.literal(12)], { error: "Elige el periodo" }),
    thenEach: int(1, 30),
  }),
});

// Artículos del reglamento: sin vacíos ni repetidos (sin importar mayúsculas ni espacios), igual que el back
export const certificatesSchema = z.object({
  requireSignatures: z.boolean(),
  witnesses: int(0, 4),
  articles: z
    .array(z.string().trim().max(300, "Cada artículo: máximo 300 caracteres"))
    .max(200, "Máximo 200 artículos")
    .refine((list) => list.every((article) => article.length > 0), "Hay artículos vacíos: escríbelos o quítalos")
    .refine(
      (list) => new Set(list.map((article) => article.replace(/\s+/g, " ").toLowerCase())).size === list.length,
      "Hay artículos repetidos",
    ),
});

// Un renglón por tipo de incidencia; los empleados se eligen de la lista de activos (el back revisa que lo sigan)
const approverRuleSchema = z.object({
  dohEmployeeId: z.string().nullable(),
  leadersApproverEmployeeId: z.string().nullable(),
  managementEmployeeId: z.string().nullable(),
  alternateEmployeeIds: z.array(z.string()).max(10, "Máximo 10 alternos"),
});

export const approversSchema = z.object(
  Object.fromEntries(INCIDENCE_TYPES.map((type) => [type, approverRuleSchema])) as Record<IncidenceType, typeof approverRuleSchema>,
);

// Montos en pesos con hasta 3 decimales (igual que money() del back)
const money = (label = "el monto") =>
  z
    .number({ error: `Captura ${label}` })
    .min(0, "No puede ser negativo")
    .max(1_000_000, "Máximo $1,000,000")
    .refine((value) => Math.abs(value * 1000 - Math.round(value * 1000)) < 1e-6, "Máximo 3 decimales");

const switches = <K extends string>(keys: readonly K[]) => z.object(Object.fromEntries(keys.map((key) => [key, z.boolean()])) as Record<K, z.ZodBoolean>);

export const vouchersSchema = z.object({
  enabled: z.boolean(),
  amount: money(),
  dayDiscount: money("el valor por día"),
  hourDiscount: money("el descuento"),
  discounts: switches(VOUCHER_DISCOUNT_KINDS),
  employeeAmounts: z
    .array(z.object({ employeeId: z.string({ error: "Elige el empleado" }).min(1, "Elige el empleado"), amount: money() }))
    .max(1000, "Máximo 1000 montos especiales")
    .refine((list) => new Set(list.map((item) => item.employeeId)).size === list.length, "Un empleado está repetido en los montos especiales"),
});

export const attendanceBonusSchema = z.object({
  enabled: z.boolean(),
  amount: money(),
  frequency: z.enum(["monthly", "period"], { error: "Elige la periodicidad" }),
  requiredDays: z.array(weekDay).min(1, "Elige al menos un día"),
  lostBy: switches(ATTENDANCE_BONUS_RULES),
});

// Prima anual: mínimo de la ley (LFT, art. 80), con el mismo mensaje que el back
export const annualPremiumSchema = z.object({
  percent: z
    .number({ error: "Captura el porcentaje" })
    .min(25, "La prima no puede ser menor al 25% que marca la ley")
    .max(500, "Máximo 500%")
    .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, "Máximo 2 decimales"),
});

// Días de aviso: de 1 a 5, de 0 a 365 y sin repetir (mismos mensajes que el back)
export const MAX_EXPIRY_NOTICES = 5;
export const recordSchema = z.object({
  expiryNoticeDays: z
    .array(int(0, 365))
    .min(1, "Agrega al menos un aviso")
    .max(MAX_EXPIRY_NOTICES, "Son máximo 5 avisos")
    .refine((days) => new Set(days).size === days.length, "Hay días de aviso repetidos"),
  noticeAt: time(),
});

/** Los tres cargos en el orden elegido. Un nombre repetido se marca en el de más abajo. */
export const hierarchySchema = z.object({
  levels: z
    .array(
      z.object({
        role: z.enum(DEPARTMENT_ROLES),
        name: z.string().trim().min(2, "Nombre del cargo: mínimo 2 caracteres").max(30, "Nombre del cargo: máximo 30 caracteres"),
        enabled: z.boolean(),
      }),
    )
    .superRefine((levels, ctx) => {
      levels.forEach((level, index) => {
        const name = level.name.toLowerCase();
        if (name && levels.slice(0, index).some((other) => other.name.toLowerCase() === name)) {
          ctx.addIssue({ code: "custom", path: [index, "name"], message: `Hay dos cargos con el nombre "${level.name}"` });
        }
      });
      if (!levels.some((level) => level.enabled)) ctx.addIssue({ code: "custom", message: "Deja al menos un cargo en uso" });
    }),
});

export const settingsSectionSchemas = {
  general: generalSchema,
  hierarchy: hierarchySchema,
  payroll: payrollSchema,
  attendance: attendanceSchema,
  absences: absencesSchema,
  vacations: vacationsSchema,
  overtime: overtimeSchema,
  prepayroll: prepayrollSchema,
  acts: actsSchema,
  penalties: penaltiesSchema,
  certificates: certificatesSchema,
  approvers: approversSchema,
  vouchers: vouchersSchema,
  attendanceBonus: attendanceBonusSchema,
  annualPremium: annualPremiumSchema,
  record: recordSchema,
};

export type VacationsSchemaType = z.output<typeof vacationsSchema>;

/** Vacaciones adelantadas apagadas se mandan sin maxDays (el back guarda null). */
export const toVacationsInput = (values: VacationsSchemaType) => ({
  ...values,
  advances: values.advances.enabled
    ? { enabled: true as const, maxDays: values.advances.maxDays ?? 1 }
    : { enabled: false as const },
});

// ---- Festivos ----

export const holidaySchema = z.object({
  date: z.string().refine(isBusinessDate, "Elige una fecha válida"),
  name: z.string().trim().min(2, "El nombre lleva al menos 2 caracteres").max(80, "Máximo 80 caracteres"),
  active: z.boolean(),
  // Deshabilitado (festivo de ley) llega vacío al enviar: vale false
  chargeToVacation: z.boolean().default(false),
});

export type HolidaySchemaInput = z.input<typeof holidaySchema>;
export type HolidaySchemaType = z.output<typeof holidaySchema>;

export const toHolidayValues = (holiday?: IHoliday | null): HolidaySchemaInput => ({
  date: holiday?.date ?? "",
  name: holiday?.name ?? "",
  active: holiday?.active ?? true,
  chargeToVacation: holiday?.chargeToVacation ?? false,
});

// Los festivos de ley nunca se descuentan de las vacaciones: a ellos no se les manda el campo
export const toHolidayInput = (values: HolidaySchemaType, holiday?: IHoliday | null): HolidayInput => {
  const { chargeToVacation, ...rest } = values;
  return holiday?.source === "lft" ? rest : { ...rest, chargeToVacation };
};

// ---- Quién trabaja un festivo ----

// Mismo máximo que el back. replacementDate vacío = todavía no elige su día de descanso
export const HOLIDAY_WORKERS_MAX = 500;

export const holidayWorkersSchema = z
  .object({
    workers: z
      .array(
        z.object({
          employeeId: z.string({ error: "Elige a la persona" }).min(1, "Elige a la persona"),
          replacementDate: z
            .string()
            .nullish()
            .refine((value) => !value || isBusinessDate(value), "Elige una fecha válida"),
        }),
      )
      .max(HOLIDAY_WORKERS_MAX, `Máximo ${HOLIDAY_WORKERS_MAX} personas`),
  })
  .superRefine(({ workers }, ctx) => {
    const seen = new Set<string>();
    workers.forEach(({ employeeId }, index) => {
      if (!employeeId) return;
      if (seen.has(employeeId)) {
        ctx.addIssue({ code: "custom", path: ["workers", index, "employeeId"], message: "Esta persona ya está en la lista" });
      }
      seen.add(employeeId);
    });
  });

export type HolidayWorkersInput = z.input<typeof holidayWorkersSchema>;
export type HolidayWorkersType = z.output<typeof holidayWorkersSchema>;

export const toHolidayWorkersValues = (holiday: IHoliday): HolidayWorkersInput => ({
  workers: (holiday.workers ?? []).map(({ employeeId, replacementDate }) => ({ employeeId, replacementDate })),
});

// Los de ley no llevan día de reemplazo: siempre null
export const toHolidayWorkersInput = (values: HolidayWorkersType, holiday: IHoliday): HolidayWorkerInput[] =>
  values.workers.map(({ employeeId, replacementDate }) => ({
    employeeId,
    replacementDate: holiday.source === "lft" ? null : replacementDate || null,
  }));

// ---- Turnos ----

/** Minutos desde las 00:00 de una hora HH:mm. */
const minutesOf = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
/** Minutos desde la entrada; lo que es menor que la entrada es del día siguiente (turno nocturno). */
const sinceStart = (start: number, value: string) => {
  const minutes = minutesOf(value);
  return minutes < start ? minutes + 1440 : minutes;
};

/** Horas trabajadas de un día y si cruza la medianoche (mismo cálculo que el back). null si faltan datos. */
export function shiftDayInfo(day: { works: boolean; start: string; end: string; hasLunch: boolean; lunchStart: string; lunchEnd: string }) {
  if (!day.works || !TIME.test(day.start) || !TIME.test(day.end)) return null;
  const start = minutesOf(day.start);
  const end = sinceStart(start, day.end);
  const lunch =
    day.hasLunch && TIME.test(day.lunchStart) && TIME.test(day.lunchEnd)
      ? sinceStart(start, day.lunchEnd) - sinceStart(start, day.lunchStart)
      : 0;
  return { crossesMidnight: minutesOf(day.end) < start, minutes: Math.max(end - start - lunch, 0) };
}

/** Valores de un día en el formulario (la comida en dos horas sueltas para los inputs). */
const shiftDayValueSchema = z.object({
  day: weekDay,
  works: z.boolean(),
  start: z.string(),
  end: z.string(),
  hasLunch: z.boolean(),
  lunchStart: z.string(),
  lunchEnd: z.string(),
});

export type ShiftDayValues = z.input<typeof shiftDayValueSchema>;

/** Reglas de un día (mismas que el back). `path` es dónde está el día en el formulario. */
function checkShiftDay(value: ShiftDayValues, ctx: z.RefinementCtx, path: (string | number)[] = []) {
  if (!value.works) return;
  const issue = (field: string, message: string) => ctx.addIssue({ code: "custom", path: [...path, field], message });
  if (!TIME.test(value.start)) issue("start", "Hora de entrada");
  if (!TIME.test(value.end)) issue("end", "Hora de salida");
  if (!TIME.test(value.start) || !TIME.test(value.end)) return;
  const start = minutesOf(value.start);
  const end = sinceStart(start, value.end);
  if (end === start) {
    issue("end", "La entrada y la salida no pueden ser a la misma hora");
    return;
  }
  if (!value.hasLunch) return;
  if (!TIME.test(value.lunchStart)) issue("lunchStart", "Inicio de comida");
  if (!TIME.test(value.lunchEnd)) issue("lunchEnd", "Fin de comida");
  if (!TIME.test(value.lunchStart) || !TIME.test(value.lunchEnd)) return;
  const lunchStart = sinceStart(start, value.lunchStart);
  const lunchEnd = sinceStart(start, value.lunchEnd);
  if (!(start < lunchStart && lunchStart < lunchEnd && lunchEnd < end)) {
    issue("lunchEnd", "La comida debe quedar dentro del horario");
  }
}

/**
 * Revisa los 7 días de un horario (turno o personalizado) que están en `path`. Lo usa el alta del empleado, que
 * solo lo pide si eligió "Personalizado".
 */
export function checkShiftDays(days: ShiftDayValues[], ctx: z.RefinementCtx, path: (string | number)[], noDaysMessage: string) {
  days.forEach((day, index) => checkShiftDay(day, ctx, [...path, index]));
  if (!days.some((day) => day.works)) ctx.addIssue({ code: "custom", path, message: noDaysMessage });
}

/** Los 7 días con sus reglas: al menos uno laborable. */
export const shiftDaysSchema = (noDaysMessage = "El horario debe tener al menos un día laborable") =>
  z.array(shiftDayValueSchema).superRefine((days, ctx) => checkShiftDays(days, ctx, [], noDaysMessage));

/** Días sin reglas: el alta del empleado las aplica solo si eligió "Personalizado". */
export const shiftDaysValueSchema = z.array(shiftDayValueSchema);

export const shiftSchema = z.object({
  name: z.string().trim().min(2, "El nombre lleva al menos 2 caracteres").max(60, "Máximo 60 caracteres"),
  days: shiftDaysSchema("El turno debe tener al menos un día laborable"),
  // Desde cuándo aplica el horario nuevo; solo se pide al editar los días (se revisa al guardar)
  from: z.string().nullable(),
  active: z.boolean(),
});

export type ShiftSchemaInput = z.input<typeof shiftSchema>;
export type ShiftSchemaType = z.output<typeof shiftSchema>;

const DEFAULT_SHIFT_DAY = (day: (typeof WEEK_DAYS)[number]): ShiftDayValues => {
  const works = day !== "sun";
  return {
    day,
    works,
    start: works ? "09:00" : "",
    end: works ? (day === "sat" ? "14:00" : "18:00") : "",
    hasLunch: works && day !== "sat",
    lunchStart: works && day !== "sat" ? "14:00" : "",
    lunchEnd: works && day !== "sat" ? "15:00" : "",
  };
};

/** Días del back -> los 7 del formulario. Sin días: el horario de ejemplo (L-V 9 a 18 con comida, S 9 a 14). */
export const toShiftDayValues = (days?: IShiftDayInput[] | null): ShiftDayValues[] => {
  if (!days?.length) return WEEK_DAYS.map(DEFAULT_SHIFT_DAY);
  const byDay = new Map(days.map((day) => [day.day, day]));
  return WEEK_DAYS.map((weekDay) => {
    const day = byDay.get(weekDay);
    return {
      day: weekDay,
      works: !!day?.works,
      start: day?.start ?? "",
      end: day?.end ?? "",
      hasLunch: !!day?.lunch,
      lunchStart: day?.lunch?.start ?? "",
      lunchEnd: day?.lunch?.end ?? "",
    };
  });
};

/** Los 7 días del formulario -> los del back (un día de descanso va sin horas). */
export const toShiftDayInputs = (days: ShiftDayValues[]): IShiftDayInput[] =>
  days.map((day) =>
    day.works
      ? {
          day: day.day,
          works: true,
          start: day.start,
          end: day.end,
          lunch: day.hasLunch ? { start: day.lunchStart, end: day.lunchEnd } : null,
        }
      : { day: day.day, works: false, start: null, end: null, lunch: null },
  );

/** Errores del back en la comida (days.0.lunch.start) -> los campos del formulario (days.0.lunchStart). */
export const mapShiftDayField = (field: string) =>
  field.replace(/\.lunch\.start$/, ".lunchStart").replace(/\.lunch(\.end)?$/, ".lunchEnd");

export const toShiftValues = (shift: IShift | null | undefined): ShiftSchemaInput => ({
  name: shift?.name ?? "",
  days: toShiftDayValues(shift?.days),
  from: null,
  active: shift?.active ?? true,
});

export const toShiftInput = (values: ShiftSchemaType): ShiftInput => ({
  name: values.name,
  days: toShiftDayInputs(values.days),
  active: values.active,
});

// ---- Tipos de permiso ----

export const permissionTypeSchema = z.object({
  name: z.string().trim().min(2, "El nombre lleva al menos 2 caracteres").max(60, "Máximo 60 caracteres"),
  withPay: z.boolean(),
  // Vacío = la clave de la configuración
  prepayrollCode: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .pipe(z.string().max(10, "Máximo 10 caracteres")),
  active: z.boolean(),
});

export type PermissionTypeSchemaInput = z.input<typeof permissionTypeSchema>;
export type PermissionTypeSchemaType = z.output<typeof permissionTypeSchema>;

export const toPermissionTypeValues = (type?: IPermissionType | null): PermissionTypeSchemaInput => ({
  name: type?.name ?? "",
  withPay: type?.withPay ?? true,
  prepayrollCode: type?.prepayrollCode ?? "",
  active: type?.active ?? true,
});

export const toPermissionTypeInput = (values: PermissionTypeSchemaType): PermissionTypeInput => values;

/** Valores del formulario de una sección (lo que manejan sus campos). */
export type SettingsSectionValues<K extends keyof IEmployeeSettingsSections> = z.input<(typeof settingsSectionSchemas)[K]>;
