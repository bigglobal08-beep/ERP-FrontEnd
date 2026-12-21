// Visitantes y pase de lista de emergencia (Administración de empleados). Misma forma que el back (IVisitor, IRollCall).
import { formatDateTimeIn, formatTimeIn, todayIn } from "./attendance";

export const VISITOR_STATUSES = ["inside", "left"] as const;
export type VisitorStatus = (typeof VISITOR_STATUSES)[number];

export interface IVisitorSignature {
  // URL firmada (1 h); null si no se pudo firmar
  url: string | null;
  signedAt: string;
  by: { id: string | null; name: string };
}

export interface IVisitor {
  id: string;
  name: string;
  company: string;
  reason: string;
  host: { id: string; employeeNumber: number; name: string } | null;
  status: VisitorStatus;
  entryAt: string;
  exitAt: string | null;
  entrySignature: IVisitorSignature;
  exitSignature: IVisitorSignature | null;
  createdAt: string;
  updatedAt: string;
}

export interface IVisitorSuggestion {
  name: string | null;
  company: string;
  lastVisitAt: string;
}

export interface VisitorInput {
  name: string;
  company: string;
  reason: string;
  hostEmployeeId: string | null;
  // data:image/png;base64,...
  signature: string;
}

export const VISITOR_NAME_MAX = 120;
export const VISITOR_REASON_MAX = 300;

/** Pestañas de la lista (Todas = sin status). */
export const VISITOR_TABS: { value: VisitorStatus | null; label: string }[] = [
  { value: "inside", label: "Dentro" },
  { value: "left", label: "Salieron" },
  { value: null, label: "Todas" },
];

/** Hora si fue hoy (zona de la empresa); si no, fecha y hora. */
export function visitTimeText(value: string | null, timeZone: string) {
  if (!value) return "—";
  return todayIn(timeZone) === todayIn(timeZone, new Date(value))
    ? formatTimeIn(value, timeZone)
    : formatDateTimeIn(value, timeZone);
}

// ---- Pase de lista de emergencia ----

export const ROLL_CALL_TYPES = ["drill", "emergency"] as const;
export type RollCallType = (typeof ROLL_CALL_TYPES)[number];
export const ROLL_CALL_TYPE_LABELS: Record<RollCallType, string> = { drill: "Simulacro", emergency: "Emergencia real" };

export type RollCallStatus = "open" | "closed";
export const ROLL_CALL_STATUS: Record<RollCallStatus, { label: string; badge: string }> = {
  open: { label: "En curso", badge: "badge-error" },
  closed: { label: "Cerrado", badge: "badge-neutral" },
};

export type RollCallPersonKind = "employee" | "visitor" | "other";

export interface IRollCallPerson {
  // personId para marcar
  id: string;
  kind: RollCallPersonKind;
  refId: string | null;
  employeeNumber: number | null;
  name: string;
  department: { id: string; name: string } | null;
  position: string | null;
  branch: string | null;
  // Visitante: su empresa; other: la nota
  company: string | null;
  // Visitante: a quién visita
  host: string | null;
  // Dentro desde (última checada o entrada del visitante)
  since: string | null;
  addedLater: boolean;
  checked: boolean;
  checkedAt: string | null;
  checkedBy: string | null;
}

export interface IRollCallSummary {
  total: number;
  checked: number;
  missing: number;
  employees: number;
  visitors: number;
  others: number;
}

export interface IRollCall {
  id: string;
  type: RollCallType;
  status: RollCallStatus;
  notes: string;
  startedAt: string;
  startedBy: { id: string | null; name: string };
  closedAt: string | null;
  closedBy: { id: string | null; name: string } | null;
  summary: IRollCallSummary;
  // Vacío en la lista del historial
  people: IRollCallPerson[];
  updatedAt: string;
}

/** Un empleado o una persona con nombre libre (ej. contratista), opcionalmente ya palomeada. */
export type RollCallPersonInput = ({ employeeId: string } | { name: string; note?: string }) & { checked: boolean };

export const ROLL_CALL_NOTES_MAX = 1000;

export interface IRollCallGroup {
  key: string;
  title: string;
  people: IRollCallPerson[];
  checked: number;
}

const byName = (a: string, b: string) => a.localeCompare(b, "es", { sensitivity: "base" });

/**
 * Grupos de la pantalla y del PDF: departamentos en orden alfabético ("Sin departamento" al final), luego
 * Visitantes y Otros. Empleados por número; el resto por nombre.
 */
export function groupRollCallPeople(people: IRollCallPerson[]): IRollCallGroup[] {
  const departments = new Map<string, IRollCallGroup>();
  const noDepartment: IRollCallPerson[] = [];
  const visitors: IRollCallPerson[] = [];
  const others: IRollCallPerson[] = [];
  for (const person of people) {
    if (person.kind === "visitor") visitors.push(person);
    else if (person.kind === "other") others.push(person);
    else if (!person.department) noDepartment.push(person);
    else {
      const group = departments.get(person.department.id) ?? {
        key: `dep-${person.department.id}`,
        title: person.department.name,
        people: [],
        checked: 0,
      };
      group.people.push(person);
      departments.set(person.department.id, group);
    }
  }
  const byNumber = (a: IRollCallPerson, b: IRollCallPerson) =>
    (a.employeeNumber ?? Number.MAX_SAFE_INTEGER) - (b.employeeNumber ?? Number.MAX_SAFE_INTEGER) || byName(a.name, b.name);
  const groups = [...departments.values()].sort((a, b) => byName(a.title, b.title));
  for (const group of groups) group.people.sort(byNumber);
  const extra: IRollCallGroup[] = [
    { key: "no-department", title: "Sin departamento", people: noDepartment.sort(byNumber), checked: 0 },
    { key: "visitors", title: "Visitantes", people: visitors.sort((a, b) => byName(a.name, b.name)), checked: 0 },
    { key: "others", title: "Otros", people: others.sort((a, b) => byName(a.name, b.name)), checked: 0 },
  ];
  return [...groups, ...extra]
    .filter((group) => group.people.length)
    .map((group) => ({ ...group, checked: group.people.filter((person) => person.checked).length }));
}

/** Resumen calculado en el front (con las marcas que aún no llegan al back). */
export function rollCallCounts(people: IRollCallPerson[]) {
  const checked = people.filter((person) => person.checked).length;
  return { total: people.length, checked, missing: people.length - checked };
}
