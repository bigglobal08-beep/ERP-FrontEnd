// Logística: visitas para entregar o recoger. Las de envíos y traspasos aparecen solas y siguen a su documento.
export type VisitStatus = "pending" | "scheduled" | "on_route" | "done" | "not_done" | "cancelled";
export type VisitChannel = "delivery" | "pickup";
export type VisitType = "shipment" | "transfer" | "purchase" | "return" | "parcel" | "errand";
export type VisitPriority = "normal" | "high" | "urgent";

export interface IVisit {
  id: string;
  folio: string;
  channel: VisitChannel;
  type: VisitType;
  /** En return, el documento es el envío entregado del que regresa la mercancía. */
  source: { kind: "shipment" | "transfer" | "purchase" | "return"; id: string; folio: string; reference: string | null; status: string } | null;
  /** Viaje de Flota en el que ya va la carga. */
  trip: { id: string; folio: string; plannedDate: string; driver: string | null; vehicle: string | null } | null;
  branchId: string;
  branchName: string | null;
  destination: { name: string; contact: string | null; phone: string | null; address: string | null };
  items: { description: string; quantity: number }[];
  description: string | null;
  dueDate: string | null;
  priority: VisitPriority;
  status: VisitStatus;
  scheduledDate: string | null;
  timeFrom: string | null;
  timeTo: string | null;
  overdue: boolean;
  /** id = su usuario del ERP; fleetId = el chofer de Flota. */
  driver: { id: string | null; fleetId: string | null; name: string } | null;
  vehicle: { id: string | null; label: string } | null;
  notes: string | null;
  attempts: number;
  rescheduleCount: number;
  receivedByName: string | null;
  doneNotes: string | null;
  notDoneReason: string | null;
  cancelReason: string | null;
  /** Por qué todavía no puede salir o cerrarse desde aquí. */
  blocker: string | null;
  requestedBy: string | null;
  onRouteAt: string | null;
  /** Recolecciones: ya la traen; falta que llegue al almacén. */
  collectedAt: string | null;
  photoCount: number;
  signedAt: string | null;
  doneAt: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface IVisitPoint {
  latitude: number;
  longitude: number;
  accuracy: number | null;
}
export interface IVisitPhoto {
  id: string;
  /** URL firmada de una hora; null = sin almacenamiento. */
  url: string | null;
  at: string;
  by: string | null;
}
export interface IVisitDetail extends IVisit {
  photos: IVisitPhoto[];
  signatureUrl: string | null;
  locations: (IVisitPoint & { step: "start" | "finish" | "fail"; at: string; by: string | null })[];
  /** Avisos por correo al cliente. */
  emails: { at: string; to: string[]; ok: boolean; error: string | null }[];
  reschedules: { at: string; by: string | null; reason: string | null; from: { scheduledDate: string | null; timeFrom: string | null; timeTo: string | null; driver: string | null } }[];
  history: { status: VisitStatus; at: string; by: string | null; note: string | null }[];
}

export interface ILogisticsIndicators {
  from: string;
  to: string;
  done: number;
  failed: number;
  /** Porcentajes; null = no hubo de dónde calcular. */
  onTimeRate: number | null;
  firstAttemptRate: number | null;
  rescheduled: number;
  routeMinutes: number | null;
  types: { name: VisitType; total: number }[];
  reasons: { name: string; total: number }[];
  drivers: { name: string; done: number; failed: number; onTimeRate: number | null }[];
  days: { date: string; done: number; failed: number }[];
}

/** Documento desde el que se ve el recorrido. */
export type TrailKind = "order" | "shipment" | "purchase";

export interface IMileage {
  vehicle: { id: string | null; label: string } | null;
  startKm: number | null;
  endKm: number | null;
}
export interface MileageInput {
  vehicleId: string | null;
  vehicle: string | null;
  startKm: number | null;
  endKm: number | null;
}
/** Bitácora: un chofer en un día. */
export interface IDriverDay {
  date: string;
  driver: string;
  deliveries: number;
  pickups: number;
  errands: number;
  total: number;
  done: number;
  failed: number;
  firstOutAt: string | null;
  lastDoneAt: string | null;
  /** null = falta capturar el odómetro. */
  km: number | null;
  mileage: IMileage[];
  outings: {
    visitId: string;
    folio: string;
    reference: string | null;
    type: VisitType;
    channel: VisitChannel;
    destination: string;
    outAt: string | null;
    closedAt: string | null;
    result: "done" | "not_done" | "on_route";
    reason: string | null;
  }[];
}

export type VisitColumn = "pending" | "scheduled" | "on_route" | "done";
export interface IVisitBoard {
  date: string;
  columns: { key: VisitColumn; total: number; visits: IVisit[] }[];
}
export interface ILogisticsOptions {
  /** Con Flota, sus choferes activos; hasUser false = no ve sus visitas en Mis entregas. Sin Flota, los usuarios. */
  drivers: { id: string; name: string; detail: string | null; hasUser: boolean }[];
  /** driverId = su chofer habitual. */
  vehicles: { id: string; label: string; driverId: string | null }[];
  /** false = sin Flota: el vehículo se escribe. */
  fleet: boolean;
}

export interface VisitInput {
  channel: VisitChannel;
  type: "parcel" | "errand";
  branchId: string;
  destination: { name: string; contact: string; phone: string; address: string };
  description: string;
  dueDate: string;
  priority: VisitPriority;
  notes: string;
}
export type VisitAction = "schedule" | "start" | "finish" | "fail" | "cancel";
export type VisitOperations = Record<VisitAction | "create" | "edit", boolean>;

export const VISIT_STATUS_LABELS: Record<VisitStatus, string> = {
  pending: "Por programar",
  scheduled: "Programada",
  on_route: "En ruta",
  done: "Realizada",
  not_done: "No realizada",
  cancelled: "Cancelada",
};
export const VISIT_STATUS_BADGE: Record<VisitStatus, string> = {
  pending: "badge-ghost",
  scheduled: "badge-info",
  on_route: "badge-warning",
  done: "badge-success",
  not_done: "badge-error",
  cancelled: "badge-neutral",
};
export const VISIT_CHANNEL_LABELS: Record<VisitChannel, string> = { delivery: "Envíos", pickup: "Recolecciones" };
export const VISIT_TYPE_LABELS: Record<VisitType, string> = { shipment: "Pedido", transfer: "Traspaso", purchase: "Orden de compra", return: "Devolución de cliente", parcel: "Paquetería interna", errand: "Mandadito" };
export const VISIT_PRIORITY_LABELS: Record<VisitPriority, string> = { normal: "Normal", high: "Alta", urgent: "Urgente" };

/** Qué se lleva o recoge, en un renglón. */
export const visitContent = ({ items, description }: Pick<IVisit, "items" | "description">) =>
  description ?? items.map((item) => `${item.quantity} ${item.description}`).join(", ");
/** Horario: "9:00 a 12:00", "desde 9:00" o vacío. */
export const visitTime = ({ timeFrom, timeTo }: Pick<IVisit, "timeFrom" | "timeTo">) =>
  timeFrom && timeTo ? `${timeFrom} a ${timeTo}` : timeFrom ? `desde ${timeFrom}` : timeTo ? `hasta ${timeTo}` : "";

const OPEN: VisitStatus[] = ["pending", "scheduled", "not_done"];
/** Lo que se puede hacer con la visita en su estado, según los permisos (el back vuelve a revisarlo). */
export function visitActions(visit: Pick<IVisit, "status" | "source" | "blocker">, can: VisitOperations) {
  const open = OPEN.includes(visit.status);
  return {
    schedule: open && can.schedule,
    start: visit.status === "scheduled" && !visit.blocker && can.start,
    finish: visit.status === "on_route" && !visit.blocker && can.finish,
    fail: visit.status === "on_route" && !visit.blocker && can.fail,
    cancel: open && (!visit.source || visit.source.kind === "return") && can.cancel,
    edit: open && !visit.source && can.edit,
  };
}
