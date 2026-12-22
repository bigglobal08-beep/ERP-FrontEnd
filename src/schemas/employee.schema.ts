import { z } from "zod";
import type {
  DepartmentInput,
  EmployeeInput,
  EmployeeScheduleInput,
  IDepartment,
  IEmployee,
  IPosition,
  PositionInput,
} from "@/lib/adminEmployees/interface";
import { DEPARTMENT_ROLE_FIELDS, DEPARTMENT_ROLE_NAMES, DEPARTMENT_ROLES } from "@/lib/adminEmployees/interface";
import type { IPhone } from "@/lib/companies/interface";
import {
  checkShiftDays,
  isBusinessDate,
  shiftDaysValueSchema,
  toShiftDayInputs,
  toShiftDayValues,
  type ShiftDayValues,
} from "./employee-settings.schema";

// Mismas reglas que el validador del back (employees.validator.ts)

const CURP_PATTERN = /^[A-Z]{4}\d{6}[HMX][A-Z]{5}[A-Z\d]\d$/;
const RFC_PERSON_PATTERN = /^[A-ZÑ&]{4}\d{6}[A-Z\d]{3}$/;

/** "Sin usuario" en el select del usuario ligado (el campo guarda null). */
export const NO_USER = "none";

/** "Ninguno" en el select del cargo en su departamento (se manda null). */
export const NO_DEPARTMENT_ROLE = "none";

const onlyDigits = (value: string) => value.replace(/\D/g, "");

const optionalId = z.string().nullable();

const requiredDate = (message: string) => z.string({ error: message }).refine(isBusinessDate, message);
const optionalDate = z
  .string()
  .nullable()
  .refine((value) => value === null || isBusinessDate(value), "La fecha no es válida");

const upper = (pattern: RegExp, message: string) =>
  z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .refine((value) => value === "" || pattern.test(value), message);

// Teléfono de 10 dígitos; se conserva el original para no alterar números de otros países (igual que en Empresas)
const phoneFields = {
  phone: z.string().trim(),
  phoneOriginal: z.custom<IPhone | null>(),
};

export const checkPhone = (value: { phone: string; phoneOriginal: IPhone | null }) => {
  const digits = onlyDigits(value.phone);
  const original = onlyDigits(value.phoneOriginal?.nationalNumber || value.phoneOriginal?.number || "");
  return !digits || digits === original || digits.length === 10;
};

/** Texto del formulario -> IPhone del back (México si es nuevo). */
export function toPhone(text: string, original: IPhone | null): IPhone | null {
  const digits = onlyDigits(text);
  if (!digits) return null;
  if (original && onlyDigits(original.nationalNumber || original.number) === digits) {
    // Solo los campos del contrato: el back rechaza cualquier otro
    return {
      number: original.number,
      internationalNumber: original.internationalNumber ?? "",
      nationalNumber: original.nationalNumber ?? "",
      e164Number: original.e164Number,
      countryCode: original.countryCode,
      dialCode: original.dialCode,
    };
  }
  const national = `${digits.slice(0, 2)} ${digits.slice(2, 6)} ${digits.slice(6)}`;
  return {
    number: national,
    internationalNumber: `+52 ${national}`,
    nationalNumber: national,
    e164Number: `+52${digits}`,
    countryCode: "MX",
    dialCode: "+52",
  };
}

export const phoneText = (phone: IPhone | null | undefined) => phone?.nationalNumber || phone?.number || "";

const emergencyContactSchema = z
  .object({
    name: z.string().trim().min(2, "Nombre: mínimo 2 caracteres").max(100, "Nombre: máximo 100 caracteres"),
    kinship: z.string().trim().min(2, "Parentesco: mínimo 2 caracteres").max(40, "Parentesco: máximo 40 caracteres"),
    ...phoneFields,
  })
  .refine(checkPhone, { path: ["phone"], message: "El teléfono debe tener 10 dígitos" });

// ---- Horario (turno o personalizado) ----

/** shift = sigue un turno; custom = horario personalizado; none = no se captura aquí (edición del empleado). */
export const SCHEDULE_MODES = ["shift", "custom", "none"] as const;
export type ScheduleMode = (typeof SCHEDULE_MODES)[number];

export const SCHEDULE_MODE_OPTIONS = [
  { value: "shift", label: "Turno" },
  { value: "custom", label: "Personalizado" },
];

export const SCHEDULE_REQUIRED = "Asígnale un horario: elige un turno o captura un horario personalizado";

/** Con turno pide el turno; personalizado, las reglas de los días. `daysField` es donde están los días. */
function checkSchedule(
  value: { scheduleMode: ScheduleMode; shiftId: string | null },
  days: ShiftDayValues[],
  daysField: string,
  ctx: z.RefinementCtx,
) {
  if (value.scheduleMode === "shift" && !value.shiftId) {
    ctx.addIssue({ code: "custom", path: ["shiftId"], message: SCHEDULE_REQUIRED });
  }
  if (value.scheduleMode === "custom") checkShiftDays(days, ctx, [daysField], "El horario debe tener al menos un día laborable");
}

/** Cambio de horario de un empleado (PUT /employees/{id}/schedule): desde hoy o después. */
export const scheduleChangeSchema = (today: string) =>
  z
    .object({
      from: requiredDate("Indica desde cuándo aplica").refine((value) => value >= today, "El cambio de horario aplica de hoy en adelante"),
      scheduleMode: z.enum(SCHEDULE_MODES),
      shiftId: optionalId,
      days: shiftDaysValueSchema,
    })
    .superRefine((value, ctx) => checkSchedule(value, value.days, "days", ctx));

export type ScheduleChangeSchemaInput = z.input<ReturnType<typeof scheduleChangeSchema>>;
export type ScheduleChangeSchemaType = z.output<ReturnType<typeof scheduleChangeSchema>>;

export const toScheduleChangeInput = (values: ScheduleChangeSchemaType): EmployeeScheduleInput => ({
  from: values.from,
  shiftId: values.scheduleMode === "shift" ? values.shiftId : null,
  days: values.scheduleMode === "custom" ? toShiftDayInputs(values.days) : null,
});

// ---- Empleado ----

export const employeeSchema = z
  .object({
    // Vacío = el siguiente disponible
    employeeNumber: z
      .string()
      .trim()
      .refine((value) => value === "" || /^\d{1,9}$/.test(value), "El número de empleado debe tener de 1 a 9 dígitos")
      .refine((value) => value === "" || Number(value) >= 1, "El número de empleado debe ser mayor a 0"),
    firstName: z.string().trim().min(1, "Captura el nombre").max(80, "Nombre: máximo 80 caracteres"),
    lastName: z.string().trim().min(1, "Captura los apellidos").max(80, "Apellidos: máximo 80 caracteres"),
    email: z
      .string()
      .trim()
      .max(254, "Correo: máximo 254 caracteres")
      .refine((value) => value === "" || z.email().safeParse(value).success, "Ingresa un correo válido"),
    ...phoneFields,
    birthDate: optionalDate,
    gender: z.enum(["female", "male", "other"]).nullable(),
    curp: upper(CURP_PATTERN, "La CURP no tiene un formato válido (18 caracteres)"),
    rfc: upper(RFC_PERSON_PATTERN, "El RFC no tiene un formato válido (persona física, 13 caracteres)"),
    nss: z
      .string()
      .trim()
      .refine((value) => value === "" || /^\d{11}$/.test(value), "El número de seguridad social debe tener 11 dígitos"),
    departmentId: optionalId,
    positionId: optionalId,
    // Cargo en su departamento; "none" = Ninguno (se manda null)
    departmentRole: z.enum([NO_DEPARTMENT_ROLE, ...DEPARTMENT_ROLES]),
    branchId: optionalId,
    shiftId: optionalId,
    // Solo en el alta (en la edición es "none": el horario se cambia en su pestaña)
    scheduleMode: z.enum(SCHEDULE_MODES),
    customDays: shiftDaysValueSchema,
    hireDate: requiredDate("Captura la fecha de ingreso"),
    dailyWage: z
      .number({ error: "Captura un número" })
      .min(0, "El salario no puede ser negativo")
      .max(1_000_000, "Máximo 1,000,000")
      .nullable(),
    payrollKey: z.string().trim().max(20, "Clave de nómina: máximo 20 caracteres"),
    emergencyContacts: z.array(emergencyContactSchema).max(5, "Máximo 5 contactos de emergencia"),
    reportsParticipation: z.object({ active: z.boolean(), since: optionalDate }),
    userId: z.string(),
  })
  .refine(checkPhone, { path: ["phone"], message: "El teléfono debe tener 10 dígitos" })
  .superRefine((value, ctx) => checkSchedule(value, value.customDays, "customDays", ctx));

export type EmployeeSchemaInput = z.input<typeof employeeSchema>;
export type EmployeeSchemaType = z.output<typeof employeeSchema>;

// Obligatorios que llegan en null si están ocultos: un valor de relleno para que el formulario se pueda guardar
// (no se mandan: los campos restringidos se quitan del body)
const HIDDEN_FILLERS = { firstName: "-", lastName: "-", hireDate: "2000-01-01" } as const;

export const toEmployeeValues = (employee?: IEmployee | null, access: Record<string, string> = {}): EmployeeSchemaInput => ({
  employeeNumber: employee?.employeeNumber != null ? String(employee.employeeNumber) : "",
  firstName: employee?.firstName ?? (employee && access.firstName === "hidden" ? HIDDEN_FILLERS.firstName : ""),
  lastName: employee?.lastName ?? (employee && access.lastName === "hidden" ? HIDDEN_FILLERS.lastName : ""),
  email: employee?.email ?? "",
  phone: phoneText(employee?.phone),
  phoneOriginal: employee?.phone ?? null,
  birthDate: employee?.birthDate ?? null,
  gender: employee?.gender ?? null,
  curp: employee?.curp ?? "",
  rfc: employee?.rfc ?? "",
  nss: employee?.nss ?? "",
  departmentId: employee?.departmentId ?? null,
  positionId: employee?.positionId ?? null,
  departmentRole: employee?.departmentRole ?? NO_DEPARTMENT_ROLE,
  branchId: employee?.branchId ?? null,
  shiftId: employee?.shiftId ?? null,
  scheduleMode: employee ? "none" : "shift",
  customDays: toShiftDayValues(null),
  hireDate: employee?.hireDate ?? (employee && access.hireDate === "hidden" ? HIDDEN_FILLERS.hireDate : ""),
  dailyWage: employee?.dailyWage ?? null,
  payrollKey: employee?.payrollKey ?? "",
  emergencyContacts: (employee?.emergencyContacts ?? []).map((contact) => ({
    name: contact.name,
    kinship: contact.kinship,
    phone: phoneText(contact.phone),
    phoneOriginal: contact.phone ?? null,
  })),
  reportsParticipation: employee?.reportsParticipation ?? { active: true, since: null },
  userId: employee?.userId ?? NO_USER,
});

const orNull = (value: string) => value || null;

export const toEmployeeInput = (values: EmployeeSchemaType): EmployeeInput => ({
  ...(values.employeeNumber ? { employeeNumber: Number(values.employeeNumber) } : {}),
  firstName: values.firstName,
  lastName: values.lastName,
  email: orNull(values.email),
  phone: toPhone(values.phone, values.phoneOriginal),
  birthDate: values.birthDate,
  gender: values.gender,
  curp: orNull(values.curp),
  rfc: orNull(values.rfc),
  nss: orNull(values.nss),
  departmentId: values.departmentId,
  positionId: values.positionId,
  departmentRole: values.departmentRole === NO_DEPARTMENT_ROLE ? null : values.departmentRole,
  branchId: values.branchId,
  shiftId: values.scheduleMode === "shift" ? values.shiftId : null,
  customDays: values.scheduleMode === "custom" ? toShiftDayInputs(values.customDays) : null,
  hireDate: values.hireDate,
  dailyWage: values.dailyWage,
  payrollKey: orNull(values.payrollKey),
  emergencyContacts: values.emergencyContacts.map((contact) => ({
    name: contact.name,
    kinship: contact.kinship,
    phone: toPhone(contact.phone, contact.phoneOriginal),
  })),
  // Apagado no lleva fecha (oculta en el formulario): así no queda guardada una que nadie ve
  reportsParticipation: values.reportsParticipation.active ? values.reportsParticipation : { active: false, since: null },
  userId: values.userId === NO_USER ? null : values.userId || null,
});

// ---- Baja y reingreso ----

export const terminateSchema = z.object({
  date: requiredDate("Captura la fecha de baja"),
  type: z.enum(["resignation", "dismissal", "contractEnd", "other"], { error: "Elige el tipo de baja" }),
  reason: z.string().trim().min(3, "Motivo: mínimo 3 caracteres").max(500, "Motivo: máximo 500 caracteres"),
});

export type TerminateSchemaInput = z.input<typeof terminateSchema>;
export type TerminateSchemaType = z.output<typeof terminateSchema>;

export const rehireSchema = z.object({ hireDate: requiredDate("Captura la fecha de reingreso") });

export type RehireSchemaInput = z.input<typeof rehireSchema>;
export type RehireSchemaType = z.output<typeof rehireSchema>;

// ---- Departamentos y puestos ----

const description = z.string().trim().max(250, "Descripción: máximo 250 caracteres");

export const departmentSchema = z
  .object({
    name: z.string().trim().min(2, "Nombre: mínimo 2 caracteres").max(80, "Nombre: máximo 80 caracteres"),
    description,
    leaderEmployeeId: optionalId,
    managerEmployeeId: optionalId,
    subManagerEmployeeId: optionalId,
  })
  // Líder > gerente > subgerente: tres personas distintas. El error va en el cargo más bajo que choca (como el back)
  .superRefine((value, ctx) => {
    DEPARTMENT_ROLES.forEach((role, index) => {
      const id = value[DEPARTMENT_ROLE_FIELDS[role]];
      const above = DEPARTMENT_ROLES.slice(0, index).find((other) => id && value[DEPARTMENT_ROLE_FIELDS[other]] === id);
      if (above) {
        ctx.addIssue({
          code: "custom",
          path: [DEPARTMENT_ROLE_FIELDS[role]],
          message: `El ${DEPARTMENT_ROLE_NAMES[role]} no puede ser la misma persona que el ${DEPARTMENT_ROLE_NAMES[above]}`,
        });
      }
    });
  });

export type DepartmentSchemaInput = z.input<typeof departmentSchema>;
export type DepartmentSchemaType = z.output<typeof departmentSchema>;

export const toDepartmentValues = (department?: IDepartment | null): DepartmentSchemaInput => ({
  name: department?.name ?? "",
  description: department?.description ?? "",
  leaderEmployeeId: department?.leaderEmployeeId ?? null,
  managerEmployeeId: department?.managerEmployeeId ?? null,
  subManagerEmployeeId: department?.subManagerEmployeeId ?? null,
});

export const toDepartmentInput = (values: DepartmentSchemaType): DepartmentInput => ({
  ...values,
  description: values.description || null,
});

export const positionSchema = z.object({
  name: z.string().trim().min(2, "Nombre: mínimo 2 caracteres").max(80, "Nombre: máximo 80 caracteres"),
  departmentId: z.string({ error: "Elige el departamento" }).min(1, "Elige el departamento"),
  description,
});

export type PositionSchemaInput = z.input<typeof positionSchema>;
export type PositionSchemaType = z.output<typeof positionSchema>;

export const toPositionValues = (position?: IPosition | null): PositionSchemaInput => ({
  name: position?.name ?? "",
  // Sin elegir: null hace que el esquema pida el departamento
  departmentId: position?.departmentId ?? (null as unknown as string),
  description: position?.description ?? "",
});

export const toPositionInput = (values: PositionSchemaType): PositionInput => ({
  ...values,
  description: values.description || null,
});

/**
 * Solo lo que cambió respecto a lo guardado (PATCH) y sin los campos que el usuario no puede tocar (ocultos o de
 * solo lectura; el back también los quita). Así un campo oculto, que llega en null, no se vuelve a mandar.
 * Sin previous (alta) van todos menos los restringidos.
 */
export function changedFields<T extends object>(next: T, previous: T | null, restricted: string[]): Partial<T> {
  const changes: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(next)) {
    if (restricted.includes(key)) continue;
    const before = previous ? (previous as Record<string, unknown>)[key] : undefined;
    if (!previous || JSON.stringify(value) !== JSON.stringify(before)) changes[key] = value;
  }
  return changes as Partial<T>;
}
