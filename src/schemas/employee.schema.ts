import { z } from "zod";
import type {
  DepartmentInput,
  EmployeeInput,
  EmployeeScheduleInput,
  IDepartment,
  IEmployee,
  IEmployeeAddress,
  IPosition,
  PositionInput,
} from "@/lib/adminEmployees/interface";
import {
  ANNIVERSARY_LETTER_STATUSES,
  BLOOD_TYPES,
  DEPARTMENT_ROLE_FIELDS,
  DEPARTMENT_ROLES,
  roleInText,
  type IHierarchyLevel,
} from "@/lib/adminEmployees/interface";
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

const optionalText = (label: string, max: number) => z.string().trim().max(max, `${label}: máximo ${max} caracteres`);

const optionalEmail = (label: string, message: string) =>
  optionalText(label, 254).refine((value) => value === "" || z.email().safeParse(value).success, message);

// Como texto: vacío (sin dato) no es lo mismo que 0
const childCount = (label: string) =>
  z
    .string()
    .trim()
    .refine((value) => value === "" || (/^\d{1,2}$/.test(value) && Number(value) <= 30), `${label}: captura un número entero de 0 a 30`);

const DEFAULT_COUNTRY = "México";

// Domicilio particular: se captura por partes (el de Empresas y Sucursales, address.schema, pide casi todo)
const employeeAddressSchema = z.object({
  street: optionalText("Calle", 160),
  exteriorNumber: optionalText("No. exterior", 20),
  interiorNumber: optionalText("No. interior", 20),
  neighborhood: optionalText("Colonia", 120),
  zipCode: z
    .string()
    .trim()
    .refine((value) => value === "" || /^\d{5}$/.test(value), "El código postal debe tener 5 dígitos"),
  city: optionalText("Municipio", 120),
  state: optionalText("Estado", 120),
  country: optionalText("País", 80),
});

const CHECKER_PASSWORD_PATTERN = /^\d{4,8}$/;
const CHECKER_PASSWORD_MESSAGE = "La contraseña de checador debe tener de 4 a 8 dígitos";

/** Capturar o cambiar la contraseña de checador desde la ficha. */
export const checkerPasswordSchema = z.object({
  checkerPassword: z.string().trim().regex(CHECKER_PASSWORD_PATTERN, CHECKER_PASSWORD_MESSAGE),
});

export type CheckerPasswordSchemaType = z.output<typeof checkerPasswordSchema>;

export const employeeSchema = z
  .object({
    // Vacío = el siguiente disponible
    employeeNumber: z
      .string()
      .trim()
      .refine((value) => value === "" || /^\d{1,9}$/.test(value), "El número de empleado debe tener de 1 a 9 dígitos")
      .refine((value) => value === "" || Number(value) >= 1, "El número de empleado debe ser mayor a 0"),
    // Solo en el alta (en la ficha se cambia con su botón). Vacía = checa con su NIP
    checkerPassword: z
      .string()
      .trim()
      .refine((value) => value === "" || CHECKER_PASSWORD_PATTERN.test(value), CHECKER_PASSWORD_MESSAGE),
    firstName: z.string().trim().min(1, "Captura el nombre").max(80, "Nombre: máximo 80 caracteres"),
    lastName: z.string().trim().min(1, "Captura los apellidos").max(80, "Apellidos: máximo 80 caracteres"),
    email: optionalEmail("Correo personal", "Ingresa un correo personal válido"),
    ...phoneFields,
    homePhone: z.string().trim(),
    homePhoneOriginal: z.custom<IPhone | null>(),
    nationality: optionalText("Nacionalidad", 50),
    address: employeeAddressSchema,
    bloodType: z.enum(BLOOD_TYPES).nullable(),
    healthStatus: optionalText("Estado de salud", 200),
    education: optionalText("Formación académica", 300),
    skills: optionalText("Habilidades", 500),
    sons: childCount("Hijos"),
    daughters: childCount("Hijas"),
    comments: optionalText("Observaciones", 1000),
    companyPhone: z.string().trim(),
    companyPhoneOriginal: z.custom<IPhone | null>(),
    companyPhoneExtension: z
      .string()
      .trim()
      .refine((value) => value === "" || /^\d{1,10}$/.test(value), "La extensión debe tener de 1 a 10 dígitos"),
    companyEmail: optionalEmail("Correo de la empresa", "Ingresa un correo de la empresa válido"),
    aspelNoiKey: optionalText("Clave Aspel NOI", 50),
    anniversaryLetter: z.enum(ANNIVERSARY_LETTER_STATUSES).nullable(),
    voucherUid: optionalText("UID", 50),
    voucherCardNumber: z
      .string()
      .transform((value) => value.replace(/[\s-]/g, ""))
      .refine((value) => value === "" || /^\d{4,20}$/.test(value), "El número de tarjeta debe tener de 4 a 20 dígitos"),
    birthDate: optionalDate,
    gender: z.enum(["female", "male", "other"]).nullable(),
    curp: upper(CURP_PATTERN, "La CURP no tiene un formato válido (18 caracteres)"),
    rfc: upper(RFC_PERSON_PATTERN, "El RFC no tiene un formato válido (persona física, 13 caracteres)"),
    nss: z
      .string()
      .trim()
      .refine((value) => value === "" || /^\d{5,11}$/.test(value), "El número de seguridad social debe tener de 5 a 11 dígitos"),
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
  .refine(checkPhone, { path: ["phone"], message: "El celular debe tener 10 dígitos" })
  .refine((value) => checkPhone({ phone: value.homePhone, phoneOriginal: value.homePhoneOriginal }), {
    path: ["homePhone"],
    message: "El teléfono fijo debe tener 10 dígitos",
  })
  .refine((value) => checkPhone({ phone: value.companyPhone, phoneOriginal: value.companyPhoneOriginal }), {
    path: ["companyPhone"],
    message: "El teléfono de oficina debe tener 10 dígitos",
  })
  .superRefine((value, ctx) => checkSchedule(value, value.customDays, "customDays", ctx));

export type EmployeeSchemaInput = z.input<typeof employeeSchema>;
export type EmployeeSchemaType = z.output<typeof employeeSchema>;

// Obligatorios que llegan en null si están ocultos: un valor de relleno para que el formulario se pueda guardar
// (no se mandan: los campos restringidos se quitan del body)
const HIDDEN_FILLERS = { firstName: "-", lastName: "-", hireDate: "2000-01-01" } as const;

const toAddressValues = (address?: IEmployeeAddress | null): z.input<typeof employeeAddressSchema> => ({
  street: address?.street ?? "",
  exteriorNumber: address?.exteriorNumber ?? "",
  interiorNumber: address?.interiorNumber ?? "",
  neighborhood: address?.neighborhood ?? "",
  zipCode: address?.zipCode ?? "",
  city: address?.city ?? "",
  state: address?.state ?? "",
  country: address ? (address.country ?? "") : DEFAULT_COUNTRY,
});

export const toEmployeeValues = (employee?: IEmployee | null, access: Record<string, string> = {}): EmployeeSchemaInput => ({
  employeeNumber: employee?.employeeNumber != null ? String(employee.employeeNumber) : "",
  checkerPassword: "",
  firstName: employee?.firstName ?? (employee && access.firstName === "hidden" ? HIDDEN_FILLERS.firstName : ""),
  lastName: employee?.lastName ?? (employee && access.lastName === "hidden" ? HIDDEN_FILLERS.lastName : ""),
  email: employee?.email ?? "",
  phone: phoneText(employee?.phone),
  phoneOriginal: employee?.phone ?? null,
  homePhone: phoneText(employee?.homePhone),
  homePhoneOriginal: employee?.homePhone ?? null,
  nationality: employee?.nationality ?? "",
  address: toAddressValues(employee?.address),
  bloodType: employee?.bloodType ?? null,
  healthStatus: employee?.healthStatus ?? "",
  education: employee?.education ?? "",
  skills: employee?.skills ?? "",
  sons: employee?.sons != null ? String(employee.sons) : "",
  daughters: employee?.daughters != null ? String(employee.daughters) : "",
  comments: employee?.comments ?? "",
  companyPhone: phoneText(employee?.companyPhone),
  companyPhoneOriginal: employee?.companyPhone ?? null,
  companyPhoneExtension: employee?.companyPhoneExtension ?? "",
  companyEmail: employee?.companyEmail ?? "",
  aspelNoiKey: employee?.aspelNoiKey ?? "",
  anniversaryLetter: employee?.anniversaryLetter ?? null,
  voucherUid: employee?.voucherUid ?? "",
  voucherCardNumber: employee?.voucherCardNumber ?? "",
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
const numberOrNull = (value: string) => (value === "" ? null : Number(value));

/** Va completo (lo que falte queda en null). El país solo no cuenta: viene puesto aunque no haya domicilio. */
function toAddressInput({ country, ...parts }: z.output<typeof employeeAddressSchema>): IEmployeeAddress | null {
  if (!Object.values(parts).some(Boolean)) return null;
  return {
    street: orNull(parts.street),
    exteriorNumber: orNull(parts.exteriorNumber),
    interiorNumber: orNull(parts.interiorNumber),
    neighborhood: orNull(parts.neighborhood),
    zipCode: orNull(parts.zipCode),
    city: orNull(parts.city),
    state: orNull(parts.state),
    country: orNull(country),
  };
}

export const toEmployeeInput = (values: EmployeeSchemaType): EmployeeInput => ({
  ...(values.employeeNumber ? { employeeNumber: Number(values.employeeNumber) } : {}),
  ...(values.checkerPassword ? { checkerPassword: values.checkerPassword } : {}),
  firstName: values.firstName,
  lastName: values.lastName,
  email: orNull(values.email),
  phone: toPhone(values.phone, values.phoneOriginal),
  homePhone: toPhone(values.homePhone, values.homePhoneOriginal),
  nationality: orNull(values.nationality),
  address: toAddressInput(values.address),
  bloodType: values.bloodType,
  healthStatus: orNull(values.healthStatus),
  education: orNull(values.education),
  skills: orNull(values.skills),
  sons: numberOrNull(values.sons),
  daughters: numberOrNull(values.daughters),
  comments: orNull(values.comments),
  companyPhone: toPhone(values.companyPhone, values.companyPhoneOriginal),
  companyPhoneExtension: orNull(values.companyPhoneExtension),
  companyEmail: orNull(values.companyEmail),
  aspelNoiKey: orNull(values.aspelNoiKey),
  anniversaryLetter: values.anniversaryLetter,
  voucherUid: orNull(values.voucherUid),
  voucherCardNumber: orNull(values.voucherCardNumber),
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

/** levels: los cargos en uso del departamento, de arriba hacia abajo (departmentLevels). */
export const departmentSchema = (levels: IHierarchyLevel[]) => z
  .object({
    name: z.string().trim().min(2, "Nombre: mínimo 2 caracteres").max(80, "Nombre: máximo 80 caracteres"),
    description,
    leaderEmployeeId: optionalId,
    managerEmployeeId: optionalId,
    subManagerEmployeeId: optionalId,
  })
  // Una persona distinta en cada cargo. El error va en el cargo más bajo que choca (como el back)
  .superRefine((value, ctx) => {
    levels.forEach((level, index) => {
      const id = value[DEPARTMENT_ROLE_FIELDS[level.role]];
      const above = levels.slice(0, index).find((other) => id && value[DEPARTMENT_ROLE_FIELDS[other.role]] === id);
      if (above) {
        ctx.addIssue({
          code: "custom",
          path: [DEPARTMENT_ROLE_FIELDS[level.role]],
          message: `El ${roleInText(level)} no puede ser la misma persona que el ${roleInText(above)}`,
        });
      }
    });
  });

export type DepartmentSchemaInput = z.input<ReturnType<typeof departmentSchema>>;
export type DepartmentSchemaType = z.output<ReturnType<typeof departmentSchema>>;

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
