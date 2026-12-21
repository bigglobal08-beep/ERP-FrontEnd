// Constancias (sección admin-employees-certificates). Misma forma que ICertificate del back
import type { SignatureSlotView } from "./absenceActs";
import type { IEmployeeRef } from "./interface";
import { formatShortDate } from "./interface";

export const CERTIFICATE_SANCTIONS = ["none", "discount", "days"] as const;
export type CertificateSanction = (typeof CERTIFICATE_SANCTIONS)[number];

export type CertificateDiscountSource = "bonus" | "salary";

export const CERTIFICATE_STATUSES = ["pendingSignatures", "completed", "cancelled"] as const;
export type CertificateStatus = (typeof CERTIFICATE_STATUSES)[number];

export type CertificateAction = "created" | "signed" | "refused" | "refusalUndone" | "completed" | "cancelled";

type Actor = { userId: string | null; name: string };

export type CertificateSlot = SignatureSlotView & { role: "employee" | "witness" | "leader" | "doh" };

export interface ICertificateSanction {
  type: CertificateSanction;
  // discount
  amount: number | null;
  discountFrom: CertificateDiscountSource | null;
  // days: días de suspensión y si son con goce
  days: string[];
  paid: boolean | null;
}

export interface ICertificate {
  id: string;
  employee: IEmployeeRef;
  department: { id: string; name: string } | null;
  employeeName: string;
  employeePosition: string | null;
  // Fecha (YYYY-MM-DD) y hora (HH:mm) de los hechos
  eventDate: string;
  eventTime: string;
  place: string;
  facts: string;
  article: string | null;
  involved: IEmployeeRef[];
  // Constancias anteriores del mismo empleado
  background: { id: string; eventDate: string; article: string | null; status: CertificateStatus }[];
  sanction: ICertificateSanction;
  // Día que define el periodo de prenómina del descuento (el día en que se creó)
  payrollDate: string;
  notes: string | null;
  // Se tomó de la configuración al crearla: sin firmas nace completa y no tiene casillas
  requireSignatures: boolean;
  signatures: CertificateSlot[];
  status: CertificateStatus;
  completedAt: string | null;
  hasDocument: boolean;
  // La prenómina de algún día de suspensión o de payrollDate ya se cerró: ya no se cancela
  periodClosed: boolean;
  cancellation: (Actor & { reason: string; at: string }) | null;
  history: (Actor & { action: CertificateAction; detail: string | null; at: string })[];
  createdBy: Actor;
  createdAt: string;
  updatedAt: string;
}

/** La constancia vista desde el portal de un firmante. */
export interface ICertificateForPerson extends ICertificate {
  canSign: { slotId: string; label: string } | null;
}

export interface CertificateInput {
  employeeId: string;
  eventDate: string;
  eventTime: string;
  place: string;
  facts: string;
  article: string | null;
  involvedIds: string[];
  backgroundIds: string[];
  witnessIds?: string[];
  sanction: { type: CertificateSanction; amount?: number; discountFrom?: CertificateDiscountSource; days?: string[]; paid?: boolean };
  notes: string | null;
}

/** Badge del estado. Completa dice "Firmada" si llevó firmas y "Registrada" si no. */
export function certificateStatusView(status: CertificateStatus, requireSignatures: boolean): { label: string; badge: string } {
  if (status === "pendingSignatures") return { label: "Pendiente de firmas", badge: "badge-warning" };
  if (status === "completed") return { label: requireSignatures ? "Firmada" : "Registrada", badge: "badge-success" };
  return { label: "Cancelada", badge: "badge-neutral" };
}

// Filtro de estado: "Firmada o registrada" junta las dos completas
export const CERTIFICATE_STATUS_FILTERS: { value: CertificateStatus; label: string }[] = [
  { value: "pendingSignatures", label: "Pendiente de firmas" },
  { value: "completed", label: "Firmada o registrada" },
  { value: "cancelled", label: "Cancelada" },
];

export const CERTIFICATE_SANCTION_LABELS: Record<CertificateSanction, string> = {
  none: "Sin sanción",
  discount: "Descuento",
  days: "Suspensión",
};

export const DISCOUNT_SOURCE_LABELS: Record<CertificateDiscountSource, string> = {
  bonus: "Bono",
  salary: "Sueldo",
};

export const CERTIFICATE_ACTION_LABELS: Record<CertificateAction, string> = {
  created: "Constancia creada",
  signed: "Firma",
  refused: "Se negó a firmar",
  refusalUndone: "Negativa quitada",
  completed: "Completa",
  cancelled: "Cancelada",
};

export const CANCEL_CERTIFICATE_TEXT = "Los días de suspensión vuelven a ser normales, el descuento ya no aplica y el PDF sale del expediente";
export const SUSPENSION_DAYS_INFO =
  "Días que el empleado trabaja según su turno, de hoy en adelante, no festivos, con la prenómina abierta y sin falta, permiso, vacaciones, incapacidad ni día de castigo";
export const NO_ARTICLES_TEXT = "Agrega los artículos en Configuración → Constancias";

const money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "Sin sanción", "Descuento de $500.00 del bono", "Suspensión sin goce de sueldo: 14/12/2026". */
export function sanctionText(sanction: ICertificateSanction): string {
  if (sanction.type === "discount") {
    const from = sanction.discountFrom === "salary" ? "del sueldo" : "del bono";
    return `Descuento de ${money.format(sanction.amount ?? 0)} ${from}`;
  }
  if (sanction.type === "days") {
    return `Suspensión ${sanction.paid ? "con" : "sin"} goce de sueldo: ${sanction.days.map(formatShortDate).join(", ")}`;
  }
  return "Sin sanción";
}

/** "2 de 4" o "Sin firmas". */
export const certificateSignaturesText = (certificate: Pick<ICertificate, "requireSignatures" | "signatures">) =>
  certificate.requireSignatures
    ? `${certificate.signatures.filter((slot) => slot.done).length} de ${certificate.signatures.length}`
    : "Sin firmas";
