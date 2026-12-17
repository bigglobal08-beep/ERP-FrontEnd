// Permisos (incidencia con firmas). Misma forma que IPermit e IIncidence del back.
// El patrón de firmas (casillas, estados, historial) se reutiliza en vacaciones, horas extras y las demás incidencias.

export type IncidenceStatus = "pending" | "authorized" | "approved" | "rejected";
// management = Dirección (solo en horas extras, si la empresa la pide)
export type SignatureSlot = "employee" | "leader" | "management" | "doh";
export type SlotStatus = "waiting" | "pending" | "signed" | "rejected";
export type IncidenceAction = "created" | "signed" | "rejected" | "deleted";
export type PermitMode = "days" | "hours";

export interface IIncidencePerson {
  id: string;
  employeeNumber: number;
  name: string;
}

export interface ISignatureSlot {
  slot: SignatureSlot;
  // "Empleado", "Jefe inmediato" o "Aprobador de líderes", "Dirección", "Recursos Humanos"
  label: string;
  status: SlotStatus;
  signedBy: { employeeId: string | null; name: string } | null;
  // Imagen de la firma (URL de 1 hora)
  signatureUrl: string | null;
  at: string | null;
  // Motivo del rechazo
  reason: string | null;
  // Quién puede firmar ahora (solo en la casilla pendiente)
  signers: IIncidencePerson[];
}

export interface IIncidenceHistoryEntry {
  action: IncidenceAction;
  slot: SignatureSlot | null;
  name: string;
  reason: string | null;
  at: string;
}

export interface IPermit {
  id: string;
  employee: IIncidencePerson;
  department: { id: string; name: string } | null;
  type: { id: string; name: string; withPay: boolean };
  mode: PermitMode;
  // YYYY-MM-DD (por horas, el mismo día)
  startDate: string;
  endDate: string;
  // HH:mm, solo por horas
  startTime: string | null;
  endTime: string | null;
  days: number | null;
  minutes: number | null;
  returnDate: string;
  reason: string;
  status: IncidenceStatus;
  requesterIsLeader: boolean;
  signatures: ISignatureSlot[];
  history: IIncidenceHistoryEntry[];
  // Lo que puede hacer quien consulta (en la vista de RH vienen en false/null)
  canSign: "leader" | "doh" | null;
  canReject: boolean;
  canDelete: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Body de POST /tenant/me/permits (secret = NIP o contraseña). */
export interface PermitRequestInput {
  typeId: string;
  mode: PermitMode;
  startDate: string;
  endDate?: string;
  startTime?: string;
  endTime?: string;
  returnDate: string;
  reason: string;
  secret: string;
}

export const INCIDENCE_STATUS: Record<IncidenceStatus, { label: string; badge: string }> = {
  pending: { label: "Por autorizar", badge: "badge-warning" },
  authorized: { label: "Autorizado", badge: "badge-info" },
  approved: { label: "Aprobado", badge: "badge-success" },
  rejected: { label: "Rechazado", badge: "badge-error" },
};

export const INCIDENCE_STATUS_OPTIONS = (Object.keys(INCIDENCE_STATUS) as IncidenceStatus[]).map((value) => ({
  value,
  label: INCIDENCE_STATUS[value].label,
}));

export const PERMIT_MODE_OPTIONS: { value: PermitMode; label: string }[] = [
  { value: "days", label: "Por días" },
  { value: "hours", label: "Por horas" },
];

export const INCIDENCE_ACTION_LABELS: Record<IncidenceAction, string> = {
  created: "Pidió y firmó",
  signed: "Firmó",
  rejected: "Rechazó",
  deleted: "Eliminó",
};

// Topes del back (helpers/permits.ts)
export const PERMIT_MAX_DAYS = 31;
export const PERMIT_PAST_DAYS = 62;
export const PERMIT_FUTURE_DAYS = 365;

export const SECRET_INFO = "Tu NIP de 6 dígitos, la contraseña que pusiste como empleado o la de tu usuario.";
export const RETURN_DATE_INFO = "Día en que te presentas a trabajar.";
export const SIGNATURE_INFO = "Tu firma sale en los formatos de tus incidencias. Las que ya firmaste conservan la firma con la que las firmaste.";
// Mensaje del 409 del back cuando la persona no tiene firma guardada (helpers/person-signature.ts)
export const NO_SIGNATURE_MESSAGE = "Primero guarda tu firma";
export const DELETE_AUTHORIZED_TEXT = "Si ya estaba autorizado, sus días ya pasados vuelven a llevar falta.";

/** El 409 de "no tienes firma" (para ofrecer ir a Mi firma). */
export const isMissingSignature = (response: { status: number; message: string }) =>
  response.status === 409 && response.message.startsWith(NO_SIGNATURE_MESSAGE);

const dayMonth = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;
const fullDate = (date: string) => `${dayMonth(date)}/${date.slice(0, 4)}`;

/** "15/12/2026", "15/12 al 16/12/2026" o "15/12/2026 de 09:00 a 11:30". */
export function permitWhen(permit: Pick<IPermit, "mode" | "startDate" | "endDate" | "startTime" | "endTime">): string {
  if (permit.mode === "hours") return `${fullDate(permit.startDate)} de ${permit.startTime ?? "?"} a ${permit.endTime ?? "?"}`;
  if (permit.startDate === permit.endDate) return fullDate(permit.startDate);
  // Mismo año: el año solo al final
  const start = permit.startDate.slice(0, 4) === permit.endDate.slice(0, 4) ? dayMonth(permit.startDate) : fullDate(permit.startDate);
  return `${start} al ${fullDate(permit.endDate)}`;
}

/** "2 h 30 min", "45 min", "3 h". */
export function minutesText(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

/** "1 día", "3 días" o las horas del permiso. */
export function permitDuration(permit: Pick<IPermit, "mode" | "days" | "minutes">): string {
  if (permit.mode === "hours") return permit.minutes != null ? minutesText(permit.minutes) : "—";
  if (permit.days == null) return "—";
  return `${permit.days} ${permit.days === 1 ? "día" : "días"}`;
}

/** Casilla que falta firmar (null si ya no hay). */
export const pendingSlot = (signatures: ISignatureSlot[]) => signatures.find((slot) => slot.status === "pending") ?? null;

/** "Ana Pérez, Luis Gómez" de quienes pueden firmar la casilla. */
export const signersText = (slot: ISignatureSlot) => slot.signers.map((signer) => signer.name).join(", ");
