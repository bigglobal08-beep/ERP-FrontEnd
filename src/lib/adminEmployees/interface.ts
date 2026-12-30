import type { WeekDay } from "@/lib/branches/interface";
import type { IPhone } from "@/lib/companies/interface";

export type { WeekDay };

export type PayFrequency = "weekly" | "biweekly" | "semimonthly" | "monthly";
export type PeriodYearRule = "calendarYear" | "continuous";

export interface IVacationTableRow {
  fromYear: number;
  days: number;
}

/** Secciones de las reglas (GET y PATCH /tenant/admin-employees/settings). */
export interface IEmployeeSettingsSections {
  general: { timezone: string; weekStartsOn: WeekDay };
  payroll: { frequency: PayFrequency; yearRule: PeriodYearRule; anchorDate: string | null };
  attendance: {
    bonusEarlyMinutes: number;
    lateToleranceMinutes: number;
    checkLunch: boolean;
    windows: {
      entryMinutes: number;
      exitBeforeMinutes: number;
      exitAfterMinutes: number;
      lunchMinutes: number;
      permissionMinutes: number;
    };
  };
  absences: { runAt: string; workdays: WeekDay[] };
  vacations: {
    table: IVacationTableRow[];
    pendingCutoffDays: number;
    requireEnjoymentConfirmation: boolean;
    advances: { enabled: boolean; maxDays: number | null };
  };
  overtime: { requireManagementSignature: boolean; weekStartsOn: WeekDay };
  prepayroll: {
    codes: {
      late: string;
      hourlyPermission: string;
      unjustifiedAbsence: string;
      justifiedAbsence: string;
      penalty: string;
      vacation: string;
      overtime: string;
      holidayWorked: string;
    };
    hoursPerDay: number;
    halfHourUpToMinutes: number;
    exportFormat: "nomipaq";
  };
  acts: { witnesses: number; hearingHours: number };
  // Días de castigo de cada penalización y regla de retardos por periodo de calendario (meses)
  penalties: { days: number; lates: { count: number; periodMonths: PenaltyPeriodMonths; thenEach: number } };
  // Constancias: si llevan firmas (se toma al crearla), testigos que elige RH y catálogo de artículos del reglamento
  certificates: { requireSignatures: boolean; witnesses: number; articles: string[] };
  // Firmantes por tipo de incidencia; se guarda completa con los 6 tipos
  approvers: IApprovers;
  // Vales de despensa: monto por periodo y descuentos fijos por día u hora de las incidencias de la prenómina
  vouchers: {
    enabled: boolean;
    amount: number;
    dayDiscount: number;
    hourDiscount: number;
    discounts: Record<VoucherDiscountKind, boolean>;
    // Montos especiales: sus descuentos van en proporción; 0 = no recibe vales
    employeeAmounts: { employeeId: string; amount: number }[];
  };
  // Bono de asistencia y puntualidad perfecta
  attendanceBonus: {
    enabled: boolean;
    amount: number;
    frequency: AttendanceBonusFrequency;
    requiredDays: WeekDay[];
    lostBy: Record<AttendanceBonusRule, boolean>;
  };
  // Prima anual (vacacional): porcentaje sobre el salario de los días de vacaciones; la ley pide al menos 25
  annualPremium: { percent: number };
  // Avisos de documentos del expediente por vencer: días antes (0 = el día que vence; el back los guarda de mayor a
  // menor y el mayor marca desde cuándo sale "Por vencer") y hora (zona de la empresa) desde la que salen
  record: { expiryNoticeDays: number[]; noticeAt: string };
  // Cargos de los departamentos, de arriba hacia abajo: siempre los tres. Quién firma no cambia
  hierarchy: { levels: IHierarchyLevel[] };
}

export const VOUCHER_DISCOUNT_KINDS = ["late", "absence", "dayPermit", "hourlyPermit", "vacation", "disability", "penalty"] as const;
export type VoucherDiscountKind = (typeof VOUCHER_DISCOUNT_KINDS)[number];
export const ATTENDANCE_BONUS_RULES = ["absence", "penalty", "late", "notEarly", "vacation", "disability", "permit"] as const;
export type AttendanceBonusRule = (typeof ATTENDANCE_BONUS_RULES)[number];
export type AttendanceBonusFrequency = "monthly" | "period";

export type EmployeeSettingsSection = keyof IEmployeeSettingsSections;

export type PenaltyPeriodMonths = 1 | 2 | 3 | 4 | 6 | 12;
export const PENALTY_PERIOD_OPTIONS: { value: PenaltyPeriodMonths; label: string; noun: string }[] = [
  { value: 1, label: "Mensual", noun: "mes" },
  { value: 2, label: "Bimestral", noun: "bimestre" },
  { value: 3, label: "Trimestral", noun: "trimestre" },
  { value: 4, label: "Cuatrimestral", noun: "cuatrimestre" },
  { value: 6, label: "Semestral", noun: "semestre" },
  { value: 12, label: "Anual", noun: "año" },
];

/** Configuración tal como la manda el back. Una sección oculta por permisos llega como null. */
export type IEmployeeSettings = { [K in EmployeeSettingsSection]: IEmployeeSettingsSections[K] | null } & {
  updatedAt: string;
  // Mínimo de ley (solo lectura)
  lftVacationTable: IVacationTableRow[];
};

/** Body del PATCH: una o varias secciones, cada una completa. advances apagado va sin maxDays. */
export type EmployeeSettingsInput = Partial<
  Omit<IEmployeeSettingsSections, "vacations"> & {
    vacations: Omit<IEmployeeSettingsSections["vacations"], "advances"> & {
      advances: { enabled: true; maxDays: number } | { enabled: false };
    };
  }
>;

/** dataExtra.periods del PATCH cuando se reprogramaron los periodos. */
export interface IPeriodsRescheduled {
  removed: number;
  created: number;
}

export interface IPayPeriod {
  id: string;
  year: number;
  number: number;
  startDate: string;
  endDate: string;
  days: number;
  frequency: PayFrequency;
  status: "open" | "closed";
  closedAt: string | null;
  isCurrent: boolean;
  createdAt: string;
}

export interface IHoliday {
  id: string;
  date: string;
  name: string;
  source: "lft" | "company";
  active: boolean;
  // true = nadie trabaja ese día pero se descuenta de las vacaciones (solo festivos de la empresa).
  // Opcional por si el back aún no lo manda: sin el dato es un día otorgado
  chargeToVacation?: boolean;
  // Quién sí lo trabaja. Opcional por si el back aún no lo manda: sin el dato, nadie
  workers?: IHolidayWorker[];
  createdAt: string;
  updatedAt: string;
}

/** Persona que trabaja un festivo. replacementDate = día que descansa en su lugar (siempre null en los de ley). */
export interface IHolidayWorker {
  employeeId: string;
  employee: IEmployeeRef;
  replacementDate: string | null;
}

export interface HolidayWorkerInput {
  employeeId: string;
  replacementDate: string | null;
}

export interface HolidayInput {
  date: string;
  name: string;
  active?: boolean;
  chargeToVacation?: boolean;
}

export interface IShiftDayInput {
  day: WeekDay;
  works: boolean;
  start: string | null;
  end: string | null;
  lunch: { start: string; end: string } | null;
}

export type IShiftDayView = IShiftDayInput & { crossesMidnight: boolean; minutes: number };

/** Cambio programado de un turno: su horario desde `from` (YYYY-MM-DD, de mañana en adelante). */
export interface IShiftUpcoming {
  from: string;
  days: IShiftDayView[];
  weeklyHours: number;
}

/** Turno = plantilla de horario. Las tolerancias son siempre las de la pestaña Checador. */
export interface IShift {
  id: string;
  name: string;
  // El horario vigente hoy
  days: IShiftDayView[];
  weeklyHours: number;
  // Opcional por si el back aún no lo manda
  upcoming?: IShiftUpcoming[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ShiftInput {
  name: string;
  days: IShiftDayInput[];
  active: boolean;
}

/** PATCH del turno: al cambiar days, `from` dice desde cuándo aplica (hoy o después). Sin days no va `from`. */
export type ShiftUpdateInput = Partial<ShiftInput> & { from?: string };

export interface IPermissionType {
  id: string;
  name: string;
  withPay: boolean;
  // null = la clave de la configuración
  prepayrollCode: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PermissionTypeInput {
  name: string;
  withPay: boolean;
  // '' = quitar la clave propia
  prepayrollCode: string;
  active: boolean;
}

// ---- Catálogos de la pantalla ----

export const WEEK_DAYS: WeekDay[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

export const WEEK_DAY_NAMES: Record<WeekDay, string> = {
  mon: "Lunes",
  tue: "Martes",
  wed: "Miércoles",
  thu: "Jueves",
  fri: "Viernes",
  sat: "Sábado",
  sun: "Domingo",
};

export const WEEK_DAY_SHORT: Record<WeekDay, string> = {
  mon: "L",
  tue: "M",
  wed: "Mi",
  thu: "J",
  fri: "V",
  sat: "S",
  sun: "D",
};

export const WEEK_DAY_OPTIONS = WEEK_DAYS.map((day) => ({ value: day, label: WEEK_DAY_NAMES[day] }));

export const PAY_FREQUENCIES: { value: PayFrequency; label: string }[] = [
  { value: "weekly", label: "Semanal" },
  { value: "biweekly", label: "Catorcenal" },
  { value: "semimonthly", label: "Quincenal" },
  { value: "monthly", label: "Mensual" },
];

/** Semanal y catorcenal van en cuadrícula de 7 o 14 días: son las que eligen cómo se cortan por año. */
export const GRID_FREQUENCIES: PayFrequency[] = ["weekly", "biweekly"];

// Zonas de México; el valor es el que guarda el back
export const TIMEZONES: { value: string; label: string }[] = [
  { value: "America/Mexico_City", label: "Ciudad de México (Centro)" },
  { value: "America/Monterrey", label: "Monterrey" },
  { value: "America/Merida", label: "Mérida" },
  { value: "America/Cancun", label: "Cancún (Sureste)" },
  { value: "America/Chihuahua", label: "Chihuahua" },
  { value: "America/Ciudad_Juarez", label: "Ciudad Juárez" },
  { value: "America/Mazatlan", label: "Mazatlán (Pacífico)" },
  { value: "America/Hermosillo", label: "Hermosillo (Sonora)" },
  { value: "America/Tijuana", label: "Tijuana (Noroeste)" },
];

/** "Ciudad de México (Centro)"; una zona fuera de la lista, tal cual. */
export const timezoneLabel = (value: string) => TIMEZONES.find((zone) => zone.value === value)?.label ?? value;

/** Nombre corto para chips: "Cancún" (sin el paréntesis); fuera de la lista, la ciudad de la zona ("Mexico City"). */
export const timezoneShortLabel = (value: string) => {
  const known = TIMEZONES.find((zone) => zone.value === value);
  if (known) return known.label.replace(/\s*\(.*\)$/, "");
  return (value.split("/").pop() ?? value).replace(/_/g, " ");
};

export const PREPAYROLL_CODES: { key: keyof IEmployeeSettingsSections["prepayroll"]["codes"]; label: string; info: string }[] = [
  { key: "late", label: "Retardo", info: "Clave de un retardo (1 hora de descuento)." },
  { key: "hourlyPermission", label: "Permiso por horas", info: "Prefijo de los permisos por horas: sale con las horas delante, por ejemplo 1.5RET." },
  { key: "unjustifiedAbsence", label: "Falta injustificada", info: "Falta sin justificar (un día)." },
  {
    key: "justifiedAbsence",
    label: "Falta justificada",
    info: "Falta justificada, o permiso por día con goce, cuando el tipo de permiso no tiene clave propia.",
  },
  { key: "penalty", label: "Penalización", info: "Días de castigo por penalización." },
  { key: "vacation", label: "Vacaciones", info: "Cada día de vacaciones." },
  { key: "overtime", label: "Horas extras", info: "Prefijo de las horas extras: sale con las horas delante, por ejemplo 3HE." },
  {
    key: "holidayWorked",
    label: "Festivo laborado",
    info: "Festivo de ley que el empleado trabajó (se paga el doble adicional, art. 74 y 75 LFT).",
  },
];

/** Días que corresponden con esos años cumplidos (misma regla que el back): después del último renglón, +2 cada 5 años. */
export function vacationDaysFor(table: IVacationTableRow[], years: number): number {
  const rows = [...table].sort((a, b) => a.fromYear - b.fromYear);
  const row = rows.filter((item) => item.fromYear <= years).pop();
  if (!row) return 0;
  const last = rows[rows.length - 1];
  if (row !== last) return row.days;
  return last.days + Math.floor((years - last.fromYear) / 5) * 2;
}

// Fechas de negocio: texto YYYY-MM-DD, sin zona horaria. Se arma en UTC solo para leer el día de la semana
const dateFormatter = new Intl.DateTimeFormat("es-MX", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const weekdayFormatter = new Intl.DateTimeFormat("es-MX", { weekday: "long", timeZone: "UTC" });

const utcDate = (value: string) => new Date(`${value.slice(0, 10)}T00:00:00Z`);

export const formatBusinessDate = (value: string) => dateFormatter.format(utcDate(value));
export const businessWeekday = (value: string) => weekdayFormatter.format(utcDate(value));

/** "2026-01-15" -> "15/01/2026" (fecha de negocio, sin zona horaria). */
export const formatShortDate = (value: string | null | undefined) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? "");
  return match ? `${match[3]}/${match[2]}/${match[1]}` : "-";
};

// ---- Aprobadores (sección approvers de la configuración) ----

/** Tipos de incidencia con flujo de firmas, en el orden de la tabla. */
export const INCIDENCE_TYPES = ["permissions", "vacations", "overtime", "penalties", "certificates", "absences"] as const;
export type IncidenceType = (typeof INCIDENCE_TYPES)[number];

export const INCIDENCE_TYPE_LABELS: Record<IncidenceType, string> = {
  permissions: "Permisos",
  vacations: "Vacaciones",
  overtime: "Horas extras",
  penalties: "Penalizaciones",
  certificates: "Constancias",
  absences: "Faltas",
};

/** Firmantes de un tipo de incidencia (ids de empleados). */
export interface IApproverRule {
  dohEmployeeId: string | null;
  leadersApproverEmployeeId: string | null;
  managementEmployeeId: string | null;
  // Hasta 10
  alternateEmployeeIds: string[];
}

export type IApprovers = Record<IncidenceType, IApproverRule>;

// ---- Departamentos, puestos y empleados ----

/** Empleado para mostrar o elegir (GET /employees/options y líder/subgerente de un departamento). */
export interface IEmployeeRef {
  id: string;
  employeeNumber: number;
  name: string;
}

/** Cargos de un departamento, de arriba hacia abajo. Los tres firman "Jefe inmediato" de las incidencias. */
export const DEPARTMENT_ROLES = ["leader", "manager", "subManager"] as const;
export type DepartmentRole = (typeof DEPARTMENT_ROLES)[number];
/** Campo del departamento donde se guarda cada cargo. */
export const DEPARTMENT_ROLE_FIELDS = {
  leader: "leaderEmployeeId",
  manager: "managerEmployeeId",
  subManager: "subManagerEmployeeId",
} as const satisfies Record<DepartmentRole, string>;

/** Un cargo en la jerarquía de la empresa (Configuración → Jerarquía): su lugar es el de la lista. */
export interface IHierarchyLevel {
  role: DepartmentRole;
  name: string;
  enabled: boolean;
}

/** La de fábrica: también se usa si no se pudo leer la de la empresa. */
export const DEFAULT_HIERARCHY: IHierarchyLevel[] = [
  { role: "leader", name: "Líder", enabled: true },
  { role: "manager", name: "Gerente", enabled: true },
  { role: "subManager", name: "Subgerente", enabled: true },
];

/** Nombre original del cargo, aunque la empresa lo haya cambiado. */
export const defaultRoleName = (role: DepartmentRole) => DEFAULT_HIERARCHY.find((level) => level.role === role)?.name ?? "";

/** El departamento de Dirección (sin importar mayúsculas ni acentos): su líder es el director. */
export const isDirectionDepartment = (name: string | null | undefined) =>
  (name ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase() === "direccion";

/** Etiqueta del cargo con el nombre de la empresa: el líder de Dirección se muestra como Director. */
export const departmentRoleLabel = (role: DepartmentRole, levels: IHierarchyLevel[], departmentName?: string | null) =>
  role === "leader" && isDirectionDepartment(departmentName)
    ? "Director"
    : (levels.find((level) => level.role === role)?.name ?? defaultRoleName(role));

/** Cargo dentro de una frase, como el back: el de fábrica en minúsculas ("gerente"); el propio, como lo escribió la empresa. */
export const roleInText = ({ role, name }: Pick<IHierarchyLevel, "role" | "name">) => (name === defaultRoleName(role) ? name.toLowerCase() : name);

/** Cargos en uso de un departamento, de arriba hacia abajo. En Dirección el líder es el Director y va siempre primero. */
export function departmentLevels(levels: IHierarchyLevel[], departmentName?: string | null): IHierarchyLevel[] {
  const used = levels
    .filter((level) => level.enabled)
    .map((level) => ({ ...level, name: departmentRoleLabel(level.role, levels, departmentName) }));
  if (!isDirectionDepartment(departmentName)) return used;
  return [...used.filter((level) => level.role === "leader"), ...used.filter((level) => level.role !== "leader")];
}

export interface IDepartment {
  id: string;
  name: string;
  description: string | null;
  leaderEmployeeId: string | null;
  managerEmployeeId: string | null;
  subManagerEmployeeId: string | null;
  leader: IEmployeeRef | null;
  manager: IEmployeeRef | null;
  subManager: IEmployeeRef | null;
  active: boolean;
  // Empleados activos del departamento
  employees: number;
  createdAt: string;
  updatedAt: string;
}

export interface DepartmentInput {
  name: string;
  description: string | null;
  leaderEmployeeId: string | null;
  managerEmployeeId: string | null;
  subManagerEmployeeId: string | null;
  active?: boolean;
}

export interface IPosition {
  id: string;
  name: string;
  departmentId: string;
  departmentName: string | null;
  description: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PositionInput {
  name: string;
  departmentId: string;
  description: string | null;
  active?: boolean;
}

export type EmployeeGender = "female" | "male" | "other";
export type EmployeeStatus = "active" | "terminated";
export type TerminationType = "resignation" | "dismissal" | "contractEnd" | "other";

export const GENDER_OPTIONS: { value: EmployeeGender; label: string }[] = [
  { value: "female", label: "Mujer" },
  { value: "male", label: "Hombre" },
  { value: "other", label: "Otro" },
];

export const TERMINATION_TYPE_LABELS: Record<TerminationType, string> = {
  resignation: "Renuncia",
  dismissal: "Despido",
  contractEnd: "Fin de contrato",
  other: "Otro",
};

export interface ITermination {
  date: string;
  type: TerminationType;
  reason: string;
}

/** Periodo laboral anterior (antes de un reingreso). */
export interface IEmploymentHistory {
  hireDate: string;
  termination: ITermination;
}

export interface IEmergencyContact {
  name: string;
  kinship: string;
  phone: IPhone | null;
}

/** Participación en faltas automáticas, prenómina, vales, bonos y reportes del checador. */
export interface IReportsParticipation {
  active: boolean;
  // YYYY-MM-DD; null = desde siempre
  since: string | null;
}

export const BLOOD_TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;
export type BloodType = (typeof BLOOD_TYPES)[number];
export const BLOOD_TYPE_OPTIONS: { value: BloodType; label: string }[] = BLOOD_TYPES.map((value) => ({ value, label: value }));

export const ANNIVERSARY_LETTER_STATUSES = ["pending", "delivered"] as const;
export type AnniversaryLetterStatus = (typeof ANNIVERSARY_LETTER_STATUSES)[number];
export const ANNIVERSARY_LETTER_OPTIONS: { value: AnniversaryLetterStatus; label: string }[] = [
  { value: "pending", label: "Pendiente" },
  { value: "delivered", label: "Entregada" },
];

/** Domicilio particular: se puede capturar por partes. */
export interface IEmployeeAddress {
  street: string | null;
  exteriorNumber: string | null;
  interiorNumber: string | null;
  neighborhood: string | null;
  zipCode: string | null;
  // Municipio
  city: string | null;
  state: string | null;
  country: string | null;
}

/** Datos complementarios de la ficha. Ninguno es obligatorio: null = sin dato. */
export interface IEmployeeProfile {
  homePhone: IPhone | null;
  address: IEmployeeAddress | null;
  nationality: string | null;
  // null = desconocido
  bloodType: BloodType | null;
  healthStatus: string | null;
  education: string | null;
  skills: string | null;
  // 0 es un dato; null = sin dato
  sons: number | null;
  daughters: number | null;
  comments: string | null;
  companyPhone: IPhone | null;
  companyPhoneExtension: string | null;
  // Aquí llegan los correos de incidencias; sin él, al personal o al de su usuario ligado
  companyEmail: string | null;
  // La clave de CONTPAQi es payrollKey
  aspelNoiKey: string | null;
  anniversaryLetter: AnniversaryLetterStatus | null;
  // Tarjeta de vales de despensa
  voucherUid: string | null;
  voucherCardNumber: string | null;
}

/**
 * Empleado como lo ve RH. Un campo oculto por permisos llega en null (las listas, vacías). Los datos complementarios
 * son opcionales por si el back aún no los manda.
 */
export interface IEmployee extends Partial<IEmployeeProfile> {
  id: string;
  /** Foto de perfil: URL firmada de 1 hora, no guardarla. Las respuestas de crear y editar no la traen. */
  photoUrl?: string | null;
  employeeNumber: number;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string | null;
  phone: IPhone | null;
  birthDate: string | null;
  gender: EmployeeGender | null;
  curp: string | null;
  rfc: string | null;
  nss: string | null;
  departmentId: string | null;
  department: { id: string; name: string } | null;
  positionId: string | null;
  position: { id: string; name: string } | null;
  // Su cargo en SU departamento (líder, gerente o subgerente). Opcional por si el back aún no lo manda
  departmentRole?: DepartmentRole | null;
  // Líder de su departamento, solo lectura. null si no hay o si es él mismo
  leader?: IEmployeeRef | null;
  branchId: string | null;
  // Turno del horario vigente hoy (null si es personalizado o no tiene)
  shiftId: string | null;
  // Horario vigente hoy; null = sin horario (o el campo Horario oculto por permiso)
  schedule?: IEmployeeSchedule | null;
  // Historial completo, incluidos los cambios programados (from mayor que hoy)
  schedules?: IEmployeeSchedule[];
  hireDate: string;
  status: EmployeeStatus;
  termination: ITermination | null;
  history: IEmploymentHistory[];
  dailyWage: number | null;
  payrollKey: string | null;
  emergencyContacts: IEmergencyContact[];
  reportsParticipation: IReportsParticipation | null;
  userId: string | null;
  // Ya eligió su contraseña (si no, entra con su NIP)
  hasPassword: boolean;
  // false = se dio de alta por carga masiva: no puede entrar al sistema hasta que RH le genere el NIP.
  // Opcional por si el back aún no lo manda: sin el dato se toma como que sí tiene
  hasNip?: boolean;
  // true = checa solo con su contraseña de checador; false = checa con su NIP. No viene si el campo está oculto.
  // El valor nunca llega aquí: se consulta aparte (revealCheckerPassword)
  hasCheckerPassword?: boolean;
  // Bloqueado por intentos fallidos hasta esta hora
  lockedUntil: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Tramo del horario de un empleado desde `from` (YYYY-MM-DD): sigue un turno o es personalizado. */
export interface IEmployeeSchedule {
  from: string;
  shiftId: string | null;
  shift: { id: string; name: string } | null;
  // true = horario personalizado (solo suyo)
  custom: boolean;
  days: IShiftDayInput[];
}

/** PUT /employees/{id}/schedule: de hoy en adelante; exactamente uno de shiftId o days (el otro en null). */
export interface EmployeeScheduleInput {
  from: string;
  shiftId: string | null;
  days: IShiftDayInput[] | null;
}

/** Body del alta; el PATCH manda solo lo que cambió. Sin employeeNumber toma el siguiente. */
export interface EmployeeInput extends IEmployeeProfile {
  employeeNumber?: number;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: IPhone | null;
  birthDate: string | null;
  gender: EmployeeGender | null;
  curp: string | null;
  rfc: string | null;
  nss: string | null;
  departmentId: string | null;
  positionId: string | null;
  branchId: string | null;
  // Horario del alta: un turno (shiftId) o uno personalizado (customDays), exactamente uno. En la edición no van:
  // el horario se cambia con PUT /employees/{id}/schedule
  shiftId: string | null;
  customDays?: IShiftDayInput[] | null;
  hireDate: string;
  dailyWage: number | null;
  payrollKey: string | null;
  emergencyContacts: IEmergencyContact[];
  reportsParticipation: IReportsParticipation;
  userId: string | null;
  // Contraseña de checador: texto de 4 a 8 dígitos (como número perdería los ceros). undefined = no cambia; null = la quita
  checkerPassword?: string | null;
  // undefined = no cambia; null = se lo quita. Se guarda en el departamento (el de este mismo body si cambia)
  departmentRole?: DepartmentRole | null;
  // true = confirma quitarle el cargo a quien lo tenía (después de un 409)
  replaceDepartmentRole?: boolean;
}

/** GET /employees/form-options: solo los activos. branches vacío sin el módulo Sucursales. */
export interface IEmployeeFormOptions {
  departments: { id: string; name: string }[];
  positions: { id: string; name: string; departmentId: string }[];
  shifts: { id: string; name: string }[];
  branches: { id: string; name: string; code: string }[];
}

/** Usuario del ERP para ligar a un empleado (GET /tenant/users/options). */
export interface IUserOption {
  id: string;
  name: string;
  email: string;
}

/** Filtro de rol de la lista: leader = tiene cargo en un departamento activo; approver = está en alguna regla de aprobadores. */
export type EmployeeListRole = "leader" | "approver";

export const EMPLOYEE_LIST_ROLE_OPTIONS: { value: EmployeeListRole; label: string }[] = [
  { value: "leader", label: "Con cargo en un departamento" },
  { value: "approver", label: "Aprobadores" },
];

// ---- Organigrama (GET /employees/org-chart) ----

export type OrgNodeType = "company" | "department" | "director" | "leader" | "manager" | "subManager" | "employee";

/** Nodo plano { id, parentId }. Sin datos personales. Una persona puede salir varias veces (una por departamento que dirige). */
export interface IOrgNode {
  id: string;
  parentId: string | null;
  type: OrgNodeType;
  name: string;
  departmentId?: string | null;
  departmentName?: string | null;
  employeeId?: string;
  employeeNumber?: number;
  position?: string | null;
  /** Solo quien tiene cargo: su nombre en la jerarquía de la empresa ("Director" en el líder de Dirección). */
  roleName?: string;
  /** Solo personas. URL firmada que caduca en 1 hora: no se guarda. */
  photoUrl?: string | null;
  /** En departamentos: personas que aparecen dentro. */
  total?: number;
}
