import { z } from "zod";
import {
  INCIDENCE_TYPES,
  WEEK_DAYS,
  type IncidenceType,
  type HolidayInput,
  type IEmployeeSettingsSections,
  type IHoliday,
  type IPermissionType,
  type IShift,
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

export const settingsSectionSchemas = {
  general: generalSchema,
  payroll: payrollSchema,
  attendance: attendanceSchema,
  absences: absencesSchema,
  vacations: vacationsSchema,
  overtime: overtimeSchema,
  prepayroll: prepayrollSchema,
  acts: actsSchema,
  penalties: penaltiesSchema,
  approvers: approversSchema,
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

const shiftDaySchema = z
  .object({
    day: weekDay,
    works: z.boolean(),
    start: z.string(),
    end: z.string(),
    hasLunch: z.boolean(),
    lunchStart: z.string(),
    lunchEnd: z.string(),
  })
  .superRefine((value, ctx) => {
    if (!value.works) return;
    if (!TIME.test(value.start)) ctx.addIssue({ code: "custom", path: ["start"], message: "Hora de entrada" });
    if (!TIME.test(value.end)) ctx.addIssue({ code: "custom", path: ["end"], message: "Hora de salida" });
    if (!TIME.test(value.start) || !TIME.test(value.end)) return;
    const start = minutesOf(value.start);
    const end = sinceStart(start, value.end);
    if (end === start) {
      ctx.addIssue({ code: "custom", path: ["end"], message: "La entrada y la salida no pueden ser a la misma hora" });
      return;
    }
    if (!value.hasLunch) return;
    if (!TIME.test(value.lunchStart)) ctx.addIssue({ code: "custom", path: ["lunchStart"], message: "Inicio de comida" });
    if (!TIME.test(value.lunchEnd)) ctx.addIssue({ code: "custom", path: ["lunchEnd"], message: "Fin de comida" });
    if (!TIME.test(value.lunchStart) || !TIME.test(value.lunchEnd)) return;
    const lunchStart = sinceStart(start, value.lunchStart);
    const lunchEnd = sinceStart(start, value.lunchEnd);
    if (!(start < lunchStart && lunchStart < lunchEnd && lunchEnd < end)) {
      ctx.addIssue({ code: "custom", path: ["lunchEnd"], message: "La comida debe quedar dentro del turno" });
    }
  });

export const shiftSchema = z
  .object({
    name: z.string().trim().min(2, "El nombre lleva al menos 2 caracteres").max(60, "Máximo 60 caracteres"),
    days: z.array(shiftDaySchema),
    // Apagado = usa las tolerancias de la pestaña Checador
    ownTolerances: z.boolean(),
    tolerances: z.object({ bonusEarlyMinutes: int(0, 120), lateToleranceMinutes: int(0, 120) }),
    active: z.boolean(),
  })
  .superRefine((value, ctx) => {
    if (!value.days.some((day) => day.works)) {
      ctx.addIssue({ code: "custom", path: ["days"], message: "El turno debe tener al menos un día laborable" });
    }
  });

export type ShiftSchemaInput = z.input<typeof shiftSchema>;
export type ShiftSchemaType = z.output<typeof shiftSchema>;

const DEFAULT_SHIFT_DAY = (day: (typeof WEEK_DAYS)[number]) => {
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

export const toShiftValues = (shift: IShift | null | undefined, defaults: { bonusEarlyMinutes: number; lateToleranceMinutes: number }): ShiftSchemaInput => {
  const byDay = new Map((shift?.days ?? []).map((day) => [day.day, day]));
  return {
    name: shift?.name ?? "",
    days: WEEK_DAYS.map((weekDay) => {
      if (!shift) return DEFAULT_SHIFT_DAY(weekDay);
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
    }),
    ownTolerances: !!shift?.tolerances,
    tolerances: shift?.tolerances ?? defaults,
    active: shift?.active ?? true,
  };
};

export const toShiftInput = (values: ShiftSchemaType): ShiftInput => ({
  name: values.name,
  days: values.days.map((day) =>
    day.works
      ? {
          day: day.day,
          works: true,
          start: day.start,
          end: day.end,
          lunch: day.hasLunch ? { start: day.lunchStart, end: day.lunchEnd } : null,
        }
      : { day: day.day, works: false, start: null, end: null, lunch: null },
  ),
  tolerances: values.ownTolerances ? values.tolerances : null,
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
